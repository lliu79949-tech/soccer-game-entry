// ai.js — the brains of the fifteen men the human is not steering:
// team-mates holding shape and making runs, opponents pressing and marking,
// the computer carrier deciding whether to dribble, pass or shoot, and
// both keepers guarding their angles.

import { PITCH, GOAL, PLAYER, clamp } from './config.js';
import { attackDirection, ownGoalX, targetGoalX } from './teams.js';
import { runToward } from './physics.js';
import { bestPassTarget, executePass, executeShot, attemptTackle } from './actions.js';
import { nearestPlayer } from './world.js';

export function updateAiPlayers(state, dt) {
  for (const player of state.players) {
    if (player === state.activePlayer && player.team === 0) continue;
    if (state.ball.owner === player && player.team === 1) {
      updateComputerCarrier(state, player, dt);
      continue;
    }
    if (state.ball.owner === player && player.isKeeper) {
      updateKeeperDistribution(state, player, dt);
      continue;
    }
    player.aiThink -= dt;
    if (player.aiThink <= 0) {
      player.aiThink = 0.12 + Math.random() * 0.13;
      chooseTarget(state, player);
    }
    const speed = desiredSpeed(state, player);
    runToward(player, player.targetX, player.targetY, speed, dt);
    maybeAiTackle(state, player);
  }
}

function desiredSpeed(state, player) {
  const ball = state.ball;
  const teamFactor = player.team === 1 ? state.difficulty.aiSpeed : 0.99;
  const base = PLAYER.walkSpeed * player.speedScale * teamFactor;
  const chasing =
    ball.receiver === player ||
    (ball.owner && ball.owner.team !== player.team && isPressing(state, player)) ||
    (!ball.owner && nearestPlayer(state, player.team, ball.x, ball.y, true) === player);
  const makingRun = ball.owner && ball.owner.team === player.team && player.role !== 'GK' && wantsForwardRun(state, player);
  if (chasing || makingRun) return PLAYER.sprintSpeed * 0.94 * player.speedScale * teamFactor;
  return base;
}

function isPressing(state, player) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === player.team || player.isKeeper) return false;
  const pressers = pressersFor(state, player.team);
  return pressers.includes(player);
}

// The closest one or two defenders hunt the carrier; the rest hold shape.
function pressersFor(state, teamIndex) {
  const carrier = state.ball.owner;
  if (!carrier) return [];
  const count = teamIndex === 1 ? state.difficulty.pressCount : 1;
  return state.players
    .filter((p) => p.team === teamIndex && !p.isKeeper && p !== state.activePlayer)
    .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y))
    .slice(0, count);
}

function wantsForwardRun(state, player) {
  const dir = attackDirection(player.team);
  const ballAhead = (state.ball.x - player.x) * dir > -60;
  return ballAhead && (player.role === 'LS' || player.role === 'RS' || player.role === 'LM' || player.role === 'RM');
}

// Where a player without the ball should be: his formation spot slid toward
// the ball, bent by whether his team has it, plus role-specific jobs.
function chooseTarget(state, player) {
  const ball = state.ball;
  const dir = attackDirection(player.team);
  const weHaveBall = ball.owner && ball.owner.team === player.team;
  const theyHaveBall = ball.owner && ball.owner.team !== player.team;

  if (player.isKeeper) {
    chooseKeeperTarget(state, player);
    return;
  }

  if (ball.receiver === player) {
    // Meet the pass where it will be, not where it is.
    player.targetX = ball.x + ball.vx * 0.22;
    player.targetY = ball.y + ball.vy * 0.22;
    return;
  }

  if (!ball.owner) {
    const chaser = nearestPlayer(state, player.team, ball.x, ball.y, true);
    if (chaser === player && player !== state.activePlayer) {
      player.targetX = ball.x + ball.vx * 0.18;
      player.targetY = ball.y + ball.vy * 0.18;
      return;
    }
  }

  if (theyHaveBall && isPressing(state, player)) {
    // Hunt the carrier, aiming a step goal-side so he cannot simply roll away.
    const carrier = ball.owner;
    player.targetX = carrier.x - dir * 6;
    player.targetY = carrier.y;
    return;
  }

  // The block slides toward the ball; attacking pushes it up the pitch,
  // defending drops it toward our goal.
  const slideX = ((ball.x - PITCH.centerX) / PITCH.width) * 210;
  const slideY = (ball.y - PITCH.centerY) * 0.14;
  let targetX = player.homeX + slideX;
  let targetY = player.homeY + slideY;

  if (weHaveBall) {
    targetX += dir * 54;
    if (player.role === 'LS' || player.role === 'RS') {
      targetX += dir * 120;
      targetY += player.role === 'LS' ? -34 : 34;
    }
    if (player.role === 'LM') targetY = PITCH.top + 52;
    if (player.role === 'RM') targetY = PITCH.bottom - 52;
    if (player.role === 'CM') {
      // Offer the carrier a safe angle behind the ball.
      targetX = ball.x - dir * 130;
      targetY = ball.y + (player.homeY < PITCH.centerY ? -70 : 70);
    }
  } else if (theyHaveBall) {
    targetX -= dir * 34;
    // Stay goal-side of the nearest opponent in your zone.
    const mark = nearestOpponentTo(state, player);
    if (mark && Math.hypot(mark.x - player.homeX, mark.y - player.homeY) < 240) {
      const goalX = ownGoalX(player.team, PITCH);
      targetX = (mark.x + goalX) / 2 + dir * 26;
      targetY = mark.y + (PITCH.centerY - mark.y) * 0.18;
    }
  }

  player.targetX = clamp(targetX, PITCH.left + 14, PITCH.right - 14);
  player.targetY = clamp(targetY, PITCH.top + 16, PITCH.bottom - 16);
}

function nearestOpponentTo(state, player) {
  let best = null;
  let bestDist = Infinity;
  for (const opp of state.players) {
    if (opp.team === player.team || opp.isKeeper) continue;
    const d = Math.hypot(opp.x - player.x, opp.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = opp;
    }
  }
  return best;
}

// A keeper lives on the line between ball and goal centre, stepping out as
// the ball comes closer, and smothers a slow loose ball at his feet.
function chooseKeeperTarget(state, keeper) {
  const ball = state.ball;
  const dir = attackDirection(keeper.team);
  const goalX = ownGoalX(keeper.team, PITCH);
  const ballDist = Math.abs(ball.x - goalX);
  const stepOut = clamp(120 - ballDist * 0.16, 20, 74);
  keeper.targetX = goalX + dir * stepOut;
  const angleY = PITCH.centerY + (ball.y - PITCH.centerY) * clamp(1 - ballDist / 760, 0.25, 0.92);
  keeper.targetY = clamp(angleY, GOAL.topY - 26, GOAL.bottomY + 26);

  if (!ball.owner && Math.hypot(ball.x - keeper.x, ball.y - keeper.y) < 130 && Math.hypot(ball.vx, ball.vy) < 300) {
    keeper.targetX = ball.x;
    keeper.targetY = ball.y;
  }
}

function maybeAiTackle(state, player) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === player.team || player.isKeeper) return;
  if (player.tackleCooldown > 0 || player.stumble > 0) return;
  const dist = Math.hypot(carrier.x - player.x, carrier.y - player.y);
  const chance = player.team === 1 ? state.difficulty.tackleChance : 0.34;
  const range = player.team === 1 ? PLAYER.tackleRange + 4 : PLAYER.tackleRange - 6;
  if (dist < range && Math.random() < chance * 0.16) {
    attemptTackle(state, player);
  }
}

// The computer carrier: dribble at goal, veer away from the nearest
// defender, pass when the press closes in, shoot when the angle opens.
function updateComputerCarrier(state, carrier, dt) {
  const goalX = targetGoalX(carrier.team, PITCH);
  const distToGoal = Math.hypot(goalX - carrier.x, PITCH.centerY - carrier.y);
  const nearestDefender = nearestPlayer(state, 0, carrier.x, carrier.y, true);
  const defenderDist = nearestDefender ? Math.hypot(nearestDefender.x - carrier.x, nearestDefender.y - carrier.y) : 999;

  carrier.aiThink -= dt;
  if (carrier.aiThink <= 0) {
    carrier.aiThink = 0.16 + Math.random() * 0.14;
    const shootingRange = 320;
    if (distToGoal < shootingRange && Math.random() < 0.72) {
      const corner = Math.random() < 0.5 ? GOAL.topY + 16 : GOAL.bottomY - 16;
      const power = clamp(0.45 + (shootingRange - distToGoal) / 520, 0.45, 0.88);
      executeShot(state, carrier, power, corner, state.difficulty.shotError);
      return;
    }
    if (defenderDist < 86 || Math.random() < 0.1) {
      const aim = Math.atan2(PITCH.centerY - carrier.y, goalX - carrier.x);
      const mate = bestPassTarget(state, carrier, aim, Math.random() < 0.3);
      if (mate) {
        executePass(state, carrier, mate, Math.random() < 0.3, state.difficulty.passError);
        return;
      }
    }
  }

  // Dribble: toward goal, bending away from pressure and the touchlines.
  let targetX = goalX;
  let targetY = PITCH.centerY + (carrier.homeY - PITCH.centerY) * 0.35;
  if (nearestDefender && defenderDist < 130) {
    targetY += carrier.y < nearestDefender.y ? -120 : 120;
    targetX = carrier.x + attackDirection(carrier.team) * 190;
  }
  targetY = clamp(targetY, PITCH.top + 44, PITCH.bottom - 44);
  const spaceAhead = defenderDist > 120;
  const speed = (spaceAhead ? PLAYER.sprintSpeed * 0.92 : PLAYER.walkSpeed) *
    carrier.speedScale * state.difficulty.aiSpeed * 0.92;
  runToward(carrier, targetX, targetY, speed, dt);
}

// A keeper with the ball in his hands looks for a wide team-mate and rolls
// or throws it out; the human's keeper waits for the pass key instead,
// with a slow auto-release so the game never stalls.
function updateKeeperDistribution(state, keeper, dt) {
  keeper.aiThink -= dt;
  runToward(keeper, keeper.x, PITCH.centerY, PLAYER.walkSpeed * 0.5, dt);
  if (keeper.team === 0) {
    if (keeper.aiThink < -4.5) distribute(state, keeper);
    return;
  }
  if (keeper.aiThink <= 0) {
    keeper.aiThink = 0.9;
    distribute(state, keeper);
  }
}

function distribute(state, keeper) {
  const wide = state.players.filter(
    (p) => p.team === keeper.team && (p.role === 'LM' || p.role === 'RM' || p.role === 'LCB' || p.role === 'RCB'),
  );
  const target = wide[Math.floor(Math.random() * wide.length)];
  if (target) executePass(state, keeper, target, false, keeper.team === 1 ? state.difficulty.passError : 0);
}
