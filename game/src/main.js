// main.js — Derby Day's match director: the game loop, the human's control
// of Ember City, goals and set pieces, the clock running down to full time,
// and painting each frame from the stadium up to the scoreboard.

import { PITCH, GOAL, PLAYER, STAMINA, MATCH, DIFFICULTIES, clamp } from './config.js';
import { TEAMS, attackDirection } from './teams.js';
import { createMatch, resetForKickoff, showBanner, showMessage, clockMinute, nearestPlayer } from './world.js';
import { stepLooseBall, stickBallToCarrier, fadeBallTrail, separatePlayers, runWithVelocity } from './physics.js';
import { bestPassTarget, executePass, executeShot, attemptTackle, tryCollectLooseBall, keeperSaveCheck, blockCheck, strikeBallToward } from './actions.js';
import { updateAiPlayers } from './ai.js';
import {
  createInput, clearFrameInput, moveVector, sprintHeld, passPressed, throughPressed,
  shootHeld, switchPressed, pausePressed, confirmPressed, mutePressed,
} from './input.js';
import { startAudio, setMuted, setCrowdExcitement, playWhistle, playGoalRoar, playPostClang, playUiClick, playKick } from './audio.js';
import { drawStands, drawPitch, drawAdvertisingBoards, drawGoalNets, drawGoalPosts } from './render-pitch.js';
import { drawPlayers, drawBall, drawBallTrail, drawPassLane, spawnConfetti, updateConfetti, drawConfetti } from './render-players.js';
import { drawHud, drawMenu, drawFullTime, drawPaused } from './hud.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

let state = createMatch({ matchLength: MATCH.defaultLengthSeconds, difficultyIndex: 1 });
let lengthChoiceIndex = MATCH.lengthChoicesSeconds.indexOf(MATCH.defaultLengthSeconds);

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  applyShotScene(state, shotName);
  state.shotMode = shotName;
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!state.shotMode) {
    update(state, dt);
    clearFrameInput(input);
  }
  render(state);
  if (state.shotMode) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(state, dt) {
  state.time += dt;
  if (input.anyGesture) startAudio();
  if (mutePressed(input)) {
    state.muted = !state.muted;
    setMuted(state.muted);
  }

  switch (state.phase) {
    case 'menu':
      updateMenu(state);
      break;
    case 'play':
      updatePlay(state, dt);
      break;
    case 'goal':
      updateGoalCelebration(state, dt);
      break;
    case 'setpiece':
      updateSetPiece(state, dt);
      break;
    case 'fulltime':
      if (confirmPressed(input) || input.mouseReleasedAfterHold) startMatch(state);
      break;
    case 'paused':
      if (pausePressed(input)) state.phase = state.phaseBeforePause;
      break;
    default:
      break;
  }

  updateConfetti(state, dt);
  fadeBallTrail(state, dt);
  state.crowdExcitement += (crowdTarget(state) - state.crowdExcitement) * Math.min(1, dt * 1.6);
  setCrowdExcitement(state.crowdExcitement);
}

function crowdTarget(state) {
  if (state.phase === 'goal') return 1;
  if (state.phase === 'menu' || state.phase === 'fulltime') return 0.45;
  const ball = state.ball;
  const nearGoal = Math.min(Math.abs(ball.x - PITCH.left), Math.abs(ball.x - PITCH.right));
  const danger = clamp(1 - nearGoal / 380, 0, 1);
  const speed = Math.hypot(ball.vx, ball.vy);
  return 0.22 + danger * 0.45 + (speed > 520 ? 0.25 : 0);
}

function updateMenu(state) {
  for (let i = 0; i < DIFFICULTIES.length; i += 1) {
    if (input.pressedThisFrame.has(`Digit${i + 1}`)) {
      state.difficultyIndex = i;
      state.difficulty = DIFFICULTIES[i];
      playUiClick();
    }
  }
  if (input.pressedThisFrame.has('KeyT')) {
    lengthChoiceIndex = (lengthChoiceIndex + 1) % MATCH.lengthChoicesSeconds.length;
    state.matchLength = MATCH.lengthChoicesSeconds[lengthChoiceIndex];
    playUiClick();
  }
  if (confirmPressed(input) || input.mouseReleasedAfterHold) startMatch(state);
}

function startMatch(state) {
  state.score = [0, 0];
  state.elapsed = 0;
  state.stats = {
    shots: [0, 0],
    onTarget: [0, 0],
    passes: [0, 0],
    tackles: [0, 0],
    possessionSeconds: [0, 0],
  };
  state.stamina = STAMINA.max;
  state.confetti.length = 0;
  resetForKickoff(state, 0);
  state.phase = 'play';
  showMessage(state, 'Kick off — Ember City in crimson, attacking right', 2.6);
  playWhistle(1);
}

function updatePlay(state, dt) {
  if (pausePressed(input)) {
    state.phaseBeforePause = 'play';
    state.phase = 'paused';
    return;
  }
  state.elapsed += dt;
  if (state.ball.owner) state.stats.possessionSeconds[state.ball.owner.team] += dt;

  chooseActivePlayer(state);
  updateHumanControl(state, dt);
  updateAiPlayers(state, dt);
  separatePlayers(state);

  if (state.ball.owner) {
    stickBallToCarrier(state, dt);
  } else {
    const event = stepLooseBall(state, dt);
    if (event) handleBallEvent(state, event);
    if (state.phase === 'play') {
      keeperSaveCheck(state);
      blockCheck(state);
      const collector = tryCollectLooseBall(state);
      if (collector && collector.team === 0) state.activePlayer = collector;
    }
  }

  if (state.elapsed >= state.matchLength && state.phase === 'play') endMatch(state);
}

// The human steers the carrier, the man receiving a pass, or otherwise the
// Ember player nearest the ball — with enough stickiness that control does
// not flicker between two defenders.
function chooseActivePlayer(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 0) {
    state.activePlayer = ball.owner;
    return;
  }
  if (ball.receiver && ball.receiver.team === 0) {
    state.activePlayer = ball.receiver;
    return;
  }
  const nearest = nearestPlayer(state, 0, ball.x, ball.y, true);
  const current = state.activePlayer;
  if (!current || current.team !== 0 || current.isKeeper) {
    state.activePlayer = nearest;
    return;
  }
  const currentDist = Math.hypot(current.x - ball.x, current.y - ball.y);
  const nearestDist = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
  if (nearest !== current && nearestDist < currentDist - 56) state.activePlayer = nearest;
}

function aimAngleFor(state, player) {
  const move = moveVector(input);
  if (move.moving) return Math.atan2(move.y, move.x);
  return Math.atan2(input.mouseY - player.y, input.mouseX - player.x);
}

function updateHumanControl(state, dt) {
  const player = state.activePlayer;
  if (!player) return;
  const ball = state.ball;
  const isCarrier = ball.owner === player;
  const move = moveVector(input);

  if (switchPressed(input) && !isCarrier) cycleActivePlayer(state);

  // Movement and stamina.
  const wantSprint = sprintHeld(input) && move.moving;
  const canSprint = state.stamina > 1;
  let speed = PLAYER.walkSpeed * player.speedScale;
  if (wantSprint && canSprint) {
    speed = PLAYER.sprintSpeed * player.speedScale;
    if (state.stamina <= 0) speed *= STAMINA.tiredSpeedFactor;
    state.stamina = Math.max(0, state.stamina - STAMINA.sprintDrainPerSecond * dt);
    state.staminaIdle = 0;
  } else {
    state.staminaIdle += dt;
    if (state.staminaIdle > STAMINA.regenDelaySeconds) {
      state.stamina = Math.min(STAMINA.max, state.stamina + STAMINA.regenPerSecond * dt);
    }
  }
  if (isCarrier) speed *= PLAYER.carrierSpeedFactor;
  if (state.charge.active) speed *= 0.45;
  runWithVelocity(player, move.x * speed, move.y * speed, dt);

  // The passing lane on show is the pass J would play right now.
  state.passHint = null;
  if (isCarrier) {
    const target = bestPassTarget(state, player, aimAngleFor(state, player), false);
    if (target) state.passHint = { x: target.x, y: target.y + 2, through: false, target };
  }

  const quickClick = input.mouseReleasedAfterHold && input.mouseHoldSeconds < 0.18;
  if (isCarrier) {
    if (passPressed(input) || quickClick) {
      const target = bestPassTarget(state, player, aimAngleFor(state, player), false);
      if (target) executePass(state, player, target, false, 0);
    } else if (throughPressed(input)) {
      const target = bestPassTarget(state, player, aimAngleFor(state, player), true);
      if (target) executePass(state, player, target, true, 0);
    }
    updateShotCharge(state, player, dt);
  } else {
    state.charge.active = false;
    state.charge.power = 0;
    if (passPressed(input) || quickClick) attemptTackle(state, player);
  }
}

// Hold to charge, release to strike. A mouse hold counts too: a quick
// click passes, a held click winds up the shot.
function updateShotCharge(state, player, dt) {
  const mouseCharging = input.mouseHeld && performance.now() - input.mouseDownAt > 180;
  const charging = shootHeld(input) || mouseCharging;
  if (charging && !player.isKeeper) {
    if (!state.charge.active) {
      state.charge.active = true;
      state.charge.power = 0.12;
    }
    state.charge.power = Math.min(1, state.charge.power + dt / 0.85);
    return;
  }
  if (state.charge.active) {
    const power = state.charge.power;
    state.charge.active = false;
    state.charge.power = 0;
    if (state.ball.owner === player) {
      const move = moveVector(input);
      let aimY;
      if (Math.abs(input.mouseX - PITCH.right) < 420 && !move.moving) {
        aimY = clamp(input.mouseY, GOAL.topY - 26, GOAL.bottomY + 26);
      } else {
        aimY = PITCH.centerY + move.y * (GOAL.halfMouth - 12);
      }
      executeShot(state, player, power, aimY, 0);
    }
  }
  if (player.isKeeper && shootHeld(input)) {
    // The keeper punts long toward the strikers.
    const target = state.players.find((p) => p.team === 0 && p.role === 'LS');
    if (target) {
      strikeBallToward(state, player, target.x + 60, target.y, 640, 260);
      state.ball.receiver = target;
      playKick(1);
    }
  }
}

function cycleActivePlayer(state) {
  const ball = state.ball;
  const candidates = state.players
    .filter((p) => p.team === 0 && !p.isKeeper)
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const index = candidates.indexOf(state.activePlayer);
  state.activePlayer = candidates[(index + 1) % candidates.length];
}

function handleBallEvent(state, event) {
  if (event === 'post') {
    playPostClang();
    showMessage(state, 'Off the post!', 1.6);
    return;
  }
  if (event === 'goal-left-team') return onGoal(state, 0);
  if (event === 'goal-right-team') return onGoal(state, 1);
  onBallOut(state, event);
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  const scorer = state.ball.shotBy || state.ball.lastKicker;
  state.lastScorer = scorer;
  state.phase = 'goal';
  state.phaseTimer = MATCH.goalCelebrationSeconds;
  state.charge.active = false;
  const goalX = scoringTeam === 0 ? PITCH.right : PITCH.left;
  spawnConfetti(state, goalX, PITCH.centerY, scoringTeam, 150);
  spawnConfetti(state, PITCH.centerX, PITCH.top + 60, scoringTeam, 70);
  const scorerLine = scorer ? `${scorer.name}  ·  ${clockMinute(state)}'` : `${clockMinute(state)}'`;
  showBanner(state, 'GOAL!', `${TEAMS[scoringTeam].name}  ·  ${scorerLine}`, scoringTeam, MATCH.goalCelebrationSeconds);
  for (const player of state.players) {
    if (player.team === scoringTeam) player.celebrate = MATCH.goalCelebrationSeconds;
  }
  playGoalRoar();
}

function updateGoalCelebration(state, dt) {
  state.phaseTimer -= dt;
  // The ball settles in the net while the scorers wheel away.
  const ball = state.ball;
  ball.vx *= Math.pow(0.02, dt);
  ball.vy *= Math.pow(0.02, dt);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z = Math.max(0, ball.z - 160 * dt);
  for (const player of state.players) {
    if (player.celebrate > 0) {
      const home = player.team === 0 ? 1 : -1;
      runWithVelocity(player, -home * 40, Math.sin(state.time * 3 + player.runPhase) * 30, dt);
    }
  }
  if (state.phaseTimer <= 0) {
    if (state.elapsed >= state.matchLength) {
      endMatch(state);
    } else {
      const conceded = state.lastScorer ? 1 - state.lastScorer.team : 1;
      resetForKickoff(state, conceded);
      state.phase = 'play';
      playWhistle(1);
    }
  }
}

function onBallOut(state, event) {
  const ball = state.ball;
  const lastTouch = ball.lastTouchTeam;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.receiver = null;
  ball.shotBy = null;

  if (event === 'out-top' || event === 'out-bottom') {
    const throwTeam = 1 - lastTouch;
    const y = event === 'out-top' ? PITCH.top + 6 : PITCH.bottom - 6;
    startSetPiece(state, 'throw', throwTeam, clamp(ball.x, PITCH.left + 30, PITCH.right - 30), y);
    showMessage(state, `Throw-in to ${TEAMS[throwTeam].name}`, 1.8);
    return;
  }
  const defendingTeam = event === 'out-right' ? 1 : 0;
  if (lastTouch === defendingTeam) {
    const cornerTeam = 1 - defendingTeam;
    const x = event === 'out-right' ? PITCH.right - 8 : PITCH.left + 8;
    const y = ball.y < PITCH.centerY ? PITCH.top + 8 : PITCH.bottom - 8;
    startSetPiece(state, 'corner', cornerTeam, x, y);
    showMessage(state, `Corner to ${TEAMS[cornerTeam].name}!`, 2);
  } else {
    const keeper = state.players.find((p) => p.team === defendingTeam && p.isKeeper);
    ball.x = keeper.x + attackDirection(defendingTeam) * 30;
    ball.y = PITCH.centerY;
    ball.owner = keeper;
    ball.lastTouchTeam = defendingTeam;
    keeper.aiThink = 1.1;
    if (defendingTeam === 0) state.activePlayer = keeper;
    showMessage(state, `Goal kick — ${TEAMS[defendingTeam].name}`, 1.8);
    playWhistle(1);
  }
}

function startSetPiece(state, kind, teamIndex, x, y) {
  const ball = state.ball;
  ball.x = x;
  ball.y = y;
  ball.owner = null;
  const taker = nearestPlayer(state, teamIndex, x, y, true);
  taker.x = x - attackDirection(teamIndex) * 14;
  taker.y = y + (y < PITCH.centerY ? -12 : 12);
  taker.vx = 0;
  taker.vy = 0;
  taker.facing = Math.atan2(PITCH.centerY - y, attackDirection(teamIndex) * 200);
  state.setPiece = { kind, team: teamIndex, taker, x, y };
  state.phase = 'setpiece';
  state.phaseTimer = MATCH.setPieceSeconds;
  if (teamIndex === 0) state.activePlayer = taker;
  playWhistle(1);
}

function updateSetPiece(state, dt) {
  state.phaseTimer -= dt;
  updateAiPlayers(state, dt);
  const piece = state.setPiece;
  if (!piece) {
    state.phase = 'play';
    return;
  }
  const humanToTake = piece.team === 0 && (passPressed(input) || input.mouseReleasedAfterHold);
  if (state.phaseTimer <= 0 || humanToTake) {
    takeSetPiece(state, piece);
    state.setPiece = null;
    state.phase = 'play';
  }
}

function takeSetPiece(state, piece) {
  const ball = state.ball;
  if (piece.kind === 'corner') {
    const dir = attackDirection(piece.team);
    const targetX = (dir > 0 ? PITCH.right : PITCH.left) - dir * 104;
    const targetY = PITCH.centerY + (Math.random() - 0.5) * 70;
    strikeBallToward(state, piece.taker, targetX, targetY, 470, 235);
    ball.receiver = null;
    showMessage(state, 'The corner swings in…', 1.4);
    return;
  }
  // Throw-in: find a team-mate infield and put it at his feet.
  const mate = bestPassTarget(state, piece.taker, Math.atan2(PITCH.centerY - piece.y, attackDirection(piece.team) * 160), false)
    || nearestPlayer(state, piece.team, piece.x, PITCH.centerY, true);
  ball.owner = piece.taker;
  if (mate && mate !== piece.taker) executePass(state, piece.taker, mate, false, piece.team === 1 ? state.difficulty.passError : 0);
}

function endMatch(state) {
  state.phase = 'fulltime';
  state.charge.active = false;
  state.passHint = null;
  showBanner(state, 'FULL TIME', `${TEAMS[0].name} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].name}`, null, 0.01);
  state.banner = null;
  spawnConfetti(state, PITCH.centerX, PITCH.centerY, state.score[0] >= state.score[1] ? 0 : 1, 130);
  playWhistle(3);
}

function render(state) {
  drawStands(ctx, state);
  drawPitch(ctx);
  drawAdvertisingBoards(ctx);
  drawGoalNets(ctx);
  drawPassLane(ctx, state);
  drawBallTrail(ctx, state);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawGoalPosts(ctx);
  drawConfetti(ctx, state);
  drawHud(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx, state);
}
