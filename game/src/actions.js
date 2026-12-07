// actions.js — what a player can do with the ball: pass it to feet, slide
// it through into space, strike it at goal, or take it off an opponent.
// Also gathering a loose ball and a keeper keeping one out.

import { PITCH, GOAL, BALL, PLAYER, clamp, angleDifference } from './config.js';
import { attackDirection, targetGoalX } from './teams.js';
import { ballSpeed } from './physics.js';
import { playKick, playTackle, playSave } from './audio.js';

// Pick the team-mate a pass should find: the one best aligned with the
// aim direction, at a sensible distance, standing in the most space.
export function bestPassTarget(state, passer, aimAngle, throughBall) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer || mate.isKeeper) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 46) continue;
    const angleOff = Math.abs(angleDifference(aimAngle, Math.atan2(dy, dx)));
    if (angleOff > 1.25) continue;
    let nearestOpponent = Infinity;
    for (const opp of state.players) {
      if (opp.team === passer.team) continue;
      nearestOpponent = Math.min(nearestOpponent, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    const forwardBonus = (dx * attackDirection(passer.team)) / PITCH.width;
    const score =
      -angleOff * 2.4 -
      Math.abs(dist - 230) / 420 +
      Math.min(nearestOpponent, 130) / 160 +
      forwardBonus * (throughBall ? 1.5 : 0.55);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function executePass(state, passer, receiver, throughBall, errorPixels) {
  const ball = state.ball;
  const dir = attackDirection(passer.team);
  // A through ball is played into the grass ahead of the runner; a normal
  // pass is led just enough that he meets it in stride.
  const lead = throughBall ? 118 : 34;
  let targetX = receiver.x + receiver.vx * 0.32 + dir * lead;
  let targetY = receiver.y + receiver.vy * 0.32;
  if (throughBall) {
    targetX = clamp(targetX, PITCH.left + 24, PITCH.right - 24);
    targetY = clamp(targetY, PITCH.top + 24, PITCH.bottom - 24);
  }
  if (errorPixels > 0) {
    targetX += (Math.random() * 2 - 1) * errorPixels;
    targetY += (Math.random() * 2 - 1) * errorPixels;
  }
  strikeBallToward(state, passer, targetX, targetY, passSpeedFor(ball, targetX, targetY));
  ball.receiver = receiver;
  receiver.wantsBall = true;
  state.stats.passes[passer.team] += 1;
  playKick(0.5);
}

function passSpeedFor(ball, targetX, targetY) {
  const dist = Math.hypot(targetX - ball.x, targetY - ball.y);
  return clamp(300 + dist * 1.05, BALL.passSpeedMin, BALL.passSpeedMax);
}

// The shared moment boot meets ball: set it loose toward a point.
export function strikeBallToward(state, kicker, targetX, targetY, speed, lift) {
  const ball = state.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift || 0;
  ball.z = Math.max(ball.z, lift ? 2 : 0);
  ball.owner = null;
  ball.receiver = null;
  ball.lastTouchTeam = kicker.team;
  ball.lastKicker = kicker;
  ball.looseSeconds = 0;
  ball.trail.length = 0;
}

// A charged shot: power sets the pace and how much the ball rises, the aim
// point picks a corner. Overcharging lifts it toward the stands.
export function executeShot(state, shooter, power, aimY, errorPixels) {
  const ball = state.ball;
  const goalX = targetGoalX(shooter.team, PITCH);
  let targetY = aimY;
  if (errorPixels > 0) targetY += (Math.random() * 2 - 1) * errorPixels;
  const speed = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * power;
  const lift = power < 0.45 ? power * 90 : 40 + (power - 0.45) * 330;
  strikeBallToward(state, shooter, goalX, targetY, speed, lift);
  ball.shotBy = shooter;
  state.stats.shots[shooter.team] += 1;
  if (targetY > GOAL.topY - 6 && targetY < GOAL.bottomY + 6 && power < 0.94) {
    state.stats.onTarget[shooter.team] += 1;
  }
  playKick(0.65 + power * 0.6);
}

// A lunge at the carrier. Clean timing wins the ball; a swing at air leaves
// the tackler on the turf and out of the play for a beat.
export function attemptTackle(state, tackler) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === tackler.team || tackler.tackleCooldown > 0) return 'none';
  const dist = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
  const angle = Math.atan2(carrier.y - tackler.y, carrier.x - tackler.x);
  tackler.facing = angle;
  tackler.vx = Math.cos(angle) * PLAYER.tackleLungeSpeed;
  tackler.vy = Math.sin(angle) * PLAYER.tackleLungeSpeed;
  tackler.tackleCooldown = PLAYER.tackleRecoverSeconds;

  const sprintingCarrier = Math.hypot(carrier.vx, carrier.vy) > PLAYER.sprintSpeed * 0.8;
  const reach = sprintingCarrier ? PLAYER.tackleRange + 12 : PLAYER.tackleRange;
  if (dist <= reach) {
    // Poke it loose in front of the tackler, who can then gather it.
    ball.owner = null;
    ball.receiver = tackler;
    ball.vx = Math.cos(angle) * 190 + tackler.vx * 0.25;
    ball.vy = Math.sin(angle) * 190 + tackler.vy * 0.25;
    ball.lastTouchTeam = tackler.team;
    ball.lastKicker = tackler;
    carrier.stumble = 0.45;
    state.stats.tackles[tackler.team] += 1;
    playTackle();
    return 'won';
  }
  tackler.stumble = 0.6;
  playTackle();
  return 'missed';
}

// Who gathers a loose ball this step, if anyone: the intended receiver
// first, then anyone close enough to a slow enough ball. A fast shot can
// only be blocked or saved, never simply collected by a defender.
export function tryCollectLooseBall(state) {
  const ball = state.ball;
  if (ball.owner || ball.z > 30) return null;
  const speed = ballSpeed(ball);
  if (ball.looseSeconds < 0.09) return null; // let it leave the boot first

  let best = null;
  let bestScore = Infinity;
  for (const player of state.players) {
    if (player.stumble > 0.25) continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    const isReceiver = ball.receiver === player;
    const reach = isReceiver ? PLAYER.collectRadius + 8 : PLAYER.collectRadius;
    if (dist > reach) continue;
    if (player.isKeeper) continue; // keepers are handled by keeperSaveCheck
    if (speed > 540 && !isReceiver) continue;
    if (speed > 660) continue;
    const score = dist - (isReceiver ? 26 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = player;
    }
  }
  if (best) {
    ball.owner = best;
    ball.receiver = null;
    ball.lastTouchTeam = best.team;
    ball.shotBy = null;
    best.wantsBall = false;
    best.facing = Math.atan2(ball.vy, ball.vx) || best.facing;
    return best;
  }
  return null;
}

// A keeper facing a shot: dive toward the ball's line, catch what is slow,
// parry what is fierce away from goal. Returns 'catch', 'parry' or null.
export function keeperSaveCheck(state) {
  const ball = state.ball;
  if (ball.owner || ball.z > 58) return null;
  const speed = ballSpeed(ball);
  for (const keeper of state.players) {
    if (!keeper.isKeeper) continue;
    const goalX = keeper.team === 0 ? PITCH.left : PITCH.right;
    const headingToGoal = keeper.team === 0 ? ball.vx < -60 : ball.vx > 60;
    if (!headingToGoal) continue;
    const distToBall = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
    const reach = keeper.team === 1 ? state.difficulty.keeperReach : 58;
    if (distToBall < reach + 30 && speed > 240 && keeper.diveT <= 0) {
      keeper.diveT = 0.55;
      keeper.diveDirY = Math.sign(ball.y - keeper.y) || 1;
    }
    if (distToBall <= reach && Math.abs(ball.x - goalX) < 190) {
      if (speed < 430) {
        ball.owner = keeper;
        ball.receiver = null;
        ball.vx = 0;
        ball.vy = 0;
        ball.z = 0;
        ball.vz = 0;
        ball.lastTouchTeam = keeper.team;
        playSave();
        return 'catch';
      }
      // Parry: strong hands turn it wide and away from the rebound zone.
      const away = keeper.team === 0 ? 1 : -1;
      const side = ball.y < PITCH.centerY ? -1 : 1;
      ball.vx = away * (210 + Math.random() * 90);
      ball.vy = side * (260 + Math.random() * 120);
      ball.vz = 130;
      ball.z = Math.max(ball.z, 8);
      ball.receiver = null;
      ball.lastTouchTeam = keeper.team;
      ball.lastKicker = keeper;
      keeper.diveT = 0.6;
      keeper.diveDirY = side;
      playSave();
      return 'parry';
    }
  }
  return null;
}

// A defender's body in the way of a fierce shot deflects it, usually for a
// corner. Returns true when a block happened.
export function blockCheck(state) {
  const ball = state.ball;
  if (ball.owner || ball.z > 34 || ballSpeed(ball) < 500) return false;
  for (const player of state.players) {
    if (player.isKeeper || player.team === ball.lastTouchTeam) continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < PLAYER.radius + 4) {
      const side = ball.y < player.y ? -1 : 1;
      ball.vx *= -0.18;
      ball.vy = side * (190 + Math.random() * 110);
      ball.vz = 150;
      ball.z = Math.max(ball.z, 10);
      ball.lastTouchTeam = player.team;
      ball.lastKicker = player;
      ball.receiver = null;
      playTackle();
      return true;
    }
  }
  return false;
}
