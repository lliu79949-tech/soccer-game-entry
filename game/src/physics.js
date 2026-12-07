// physics.js — how things move: the ball rolling, rising and bouncing off
// the posts, runners accelerating toward where they mean to go, and bodies
// keeping a little daylight between each other.

import { PITCH, GOAL, BALL, PLAYER, clamp, angleDifference } from './config.js';

// Advance the loose ball one step. Returns an event string when something
// the match must react to happens: a goal, a post, or the ball leaving play.
export function stepLooseBall(state, dt) {
  const ball = state.ball;
  ball.looseSeconds += dt;

  const friction = ball.z > 1 ? BALL.airFriction : BALL.groundFriction;
  const keep = Math.pow(friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * BALL.bounceKeep : 0;
    }
  }

  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.045;
  pushTrailPoint(ball);

  const postHit = bounceOffPosts(ball);
  if (postHit) return 'post';

  if (ball.x < PITCH.left - BALL.radius * 0.4) {
    if (insideGoalMouth(ball)) return 'goal-right-team'; // Tidewater scores
    return 'out-left';
  }
  if (ball.x > PITCH.right + BALL.radius * 0.4) {
    if (insideGoalMouth(ball)) return 'goal-left-team'; // Ember City scores
    return 'out-right';
  }
  if (ball.y < PITCH.top - BALL.radius * 0.4) return 'out-top';
  if (ball.y > PITCH.bottom + BALL.radius * 0.4) return 'out-bottom';
  return null;
}

function insideGoalMouth(ball) {
  return ball.y > GOAL.topY + 3 && ball.y < GOAL.bottomY - 3 && ball.z < GOAL.barHeight;
}

const POSTS = [
  { x: PITCH.left, y: GOAL.topY },
  { x: PITCH.left, y: GOAL.bottomY },
  { x: PITCH.right, y: GOAL.topY },
  { x: PITCH.right, y: GOAL.bottomY },
];

function bounceOffPosts(ball) {
  if (ball.z > GOAL.barHeight + 6) return false;
  for (const post of POSTS) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const minDist = BALL.radius + GOAL.postRadius;
    if (dist > 0.001 && dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = post.x + nx * minDist;
      ball.y = post.y + ny * minDist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * BALL.postBounceKeep;
        ball.vy = (ball.vy - 2 * dot * ny) * BALL.postBounceKeep;
        return true;
      }
    }
  }
  return false;
}

function pushTrailPoint(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, life: 0.32 });
    if (ball.trail.length > 22) ball.trail.shift();
  }
}

export function fadeBallTrail(state, dt) {
  const trail = state.ball.trail;
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    trail[i].life -= dt;
    if (trail[i].life <= 0) trail.splice(i, 1);
  }
}

// A dribbler's ball rides just ahead of his boots; sprinting knocks it
// further in front, which is quicker but easier to steal.
export function stickBallToCarrier(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier) return;
  const speed = Math.hypot(carrier.vx, carrier.vy);
  const knockAhead = speed > PLAYER.sprintSpeed * 0.82 ? 30 : 19;
  const touchBobble = Math.sin(state.time * 9 + carrier.runPhase) * (speed > 40 ? 2.2 : 0);
  const targetX = carrier.x + Math.cos(carrier.facing) * (knockAhead + touchBobble);
  const targetY = carrier.y + Math.sin(carrier.facing) * (knockAhead + touchBobble);
  const blend = Math.min(1, dt * 16);
  ball.x += (targetX - ball.x) * blend;
  ball.y += (targetY - ball.y) * blend;
  ball.vx = carrier.vx;
  ball.vy = carrier.vy;
  ball.z = 0;
  ball.vz = 0;
  ball.spin += speed * dt * 0.05;
  ball.looseSeconds = 0;
}

// Move a runner toward a point at up to maxSpeed, easing off as he arrives
// so players settle into position instead of jittering around it.
export function runToward(player, targetX, targetY, maxSpeed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) {
    player.vx *= Math.pow(0.001, dt);
    player.vy *= Math.pow(0.001, dt);
    integratePlayer(player, dt);
    return dist;
  }
  const arriveFactor = clamp(dist / 46, 0.25, 1);
  const desiredVx = (dx / dist) * maxSpeed * arriveFactor;
  const desiredVy = (dy / dist) * maxSpeed * arriveFactor;
  steerVelocity(player, desiredVx, desiredVy, dt);
  integratePlayer(player, dt);
  return dist;
}

// Direct velocity control, used for the human-controlled runner.
export function runWithVelocity(player, desiredVx, desiredVy, dt) {
  steerVelocity(player, desiredVx, desiredVy, dt);
  integratePlayer(player, dt);
}

function steerVelocity(player, desiredVx, desiredVy, dt) {
  const responsiveness = player.stumble > 0 ? 2.2 : 9;
  const blend = Math.min(1, dt * responsiveness);
  player.vx += (desiredVx - player.vx) * blend;
  player.vy += (desiredVy - player.vy) * blend;

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 24) {
    const wanted = Math.atan2(player.vy, player.vx);
    const turn = clamp(angleDifference(player.facing, wanted), -PLAYER.turnRate * dt, PLAYER.turnRate * dt);
    player.facing += turn;
    player.runPhase += dt * (6 + speed * 0.045);
  }
}

function integratePlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Keep everyone on the grass, with a small margin behind the goals so a
  // keeper can stand on his line and a winger can hug the touchline.
  player.x = clamp(player.x, PITCH.left - 26, PITCH.right + 26);
  player.y = clamp(player.y, PITCH.top - 8, PITCH.bottom + 8);
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  if (player.stumble > 0) player.stumble -= dt;
  if (player.diveT > 0) player.diveT -= dt;
  if (player.celebrate > 0) player.celebrate -= dt;
}

// Soft body separation so markers do not stand inside each other.
export function separatePlayers(state) {
  const players = state.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = PLAYER.radius * 1.55;
      if (dist > 0.01 && dist < minDist) {
        const push = ((minDist - dist) / dist) * 0.32;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
