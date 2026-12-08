// render-players.js — the men and the ball: kit-coloured sprites with shirt
// numbers, running legs and diving keepers, a ball that grows as it rises
// with its shadow left behind on the grass, and the confetti.

import { PITCH, BALL, clamp } from './config.js';
import { TEAMS } from './teams.js';
import { roundRect } from './render-pitch.js';

function depthScale(y) {
  // Sized to stay readable in a small contact-sheet thumbnail: big enough
  // for kit colours and shirt numbers, small enough for passing lanes.
  return 1.13 + ((y - PITCH.top) / PITCH.height) * 0.25;
}

export function drawPlayers(ctx, state) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, state, player);
}

function drawPlayer(ctx, state, player) {
  const team = TEAMS[player.team];
  const scale = depthScale(player.y);
  const speed = Math.hypot(player.vx, player.vy);
  const running = speed > 30;
  const swing = running ? Math.sin(player.runPhase) : 0;
  const bob = running ? Math.abs(Math.cos(player.runPhase)) * 2.2 : Math.sin(state.time * 2 + player.runPhase) * 0.5;
  const facingSide = Math.cos(player.facing) >= 0 ? 1 : -1;
  const lean = clamp(player.vy / 900, -0.14, 0.14);

  ctx.save();
  ctx.translate(player.x, player.y);

  // Ground shadow first, unrotated.
  ctx.fillStyle = 'rgba(0,35,8,0.40)';
  ctx.beginPath();
  ctx.ellipse(4, 6, 17 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player === state.activePlayer && player.team === 0 && state.phase === 'play') {
    drawActiveRing(ctx, state, scale);
  }

  ctx.scale(scale * facingSide, scale);
  ctx.rotate(lean * facingSide);
  if (player.diveT > 0) {
    // A keeper at full stretch: body thrown sideways toward the ball.
    ctx.rotate(player.diveDirY * 1.15 * facingSide);
    ctx.translate(0, -6);
  }
  if (player.stumble > 0.3) ctx.rotate(0.35 * facingSide);

  const shirt = player.isKeeper ? team.keeperShirt : team.shirt;
  const shirtDark = player.isKeeper ? shade(team.keeperShirt) : team.shirtDark;
  const shorts = player.isKeeper ? team.keeperShorts : team.shorts;
  const hipY = -13 - bob;
  const shoulderY = -30 - bob;

  drawLegs(ctx, player, team, hipY, swing, running);
  drawArms(ctx, player, shirt, shoulderY, swing);

  // Shorts.
  ctx.fillStyle = shorts;
  roundRect(ctx, -8.5, hipY - 3, 17, 10, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Torso: shoulders wider than waist, darker at the sides.
  const torso = ctx.createLinearGradient(-11, 0, 11, 0);
  torso.addColorStop(0, shirtDark);
  torso.addColorStop(0.5, shirt);
  torso.addColorStop(1, shirtDark);
  ctx.fillStyle = torso;
  ctx.beginPath();
  ctx.moveTo(-11, shoulderY);
  ctx.lineTo(11, shoulderY);
  ctx.lineTo(8.5, hipY + 1);
  ctx.lineTo(-8.5, hipY + 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,10,14,0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Trim across the chest, and Tidewater's white sash.
  ctx.fillStyle = team.trim;
  ctx.fillRect(-10.4, shoulderY + 3.2, 20.8, 3.2);
  if (team.sash && !player.isKeeper) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-11, shoulderY);
    ctx.lineTo(11, shoulderY);
    ctx.lineTo(8.5, hipY + 1);
    ctx.lineTo(-8.5, hipY + 1);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = team.sash;
    ctx.beginPath();
    ctx.moveTo(-13, shoulderY + 12);
    ctx.lineTo(13, shoulderY - 2);
    ctx.lineTo(13, shoulderY + 4);
    ctx.lineTo(-13, shoulderY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Shirt number, always readable whichever way he faces.
  ctx.save();
  ctx.scale(facingSide, 1);
  ctx.fillStyle = player.isKeeper ? '#1c1c22' : '#ffffff';
  ctx.font = '900 14.5px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = player.isKeeper ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeText(String(player.number), 0, (shoulderY + hipY) / 2 + 2.5);
  ctx.fillText(String(player.number), 0, (shoulderY + hipY) / 2 + 2.5);
  ctx.restore();

  drawHead(ctx, player, shoulderY - 7.5);
  ctx.restore();
}

function drawLegs(ctx, player, team, hipY, swing, running) {
  const stride = running ? 8.5 : 3.4;
  for (const side of [-1, 1]) {
    const phase = side < 0 ? swing : -swing;
    const footX = side * 4.6 + phase * stride;
    const footY = running ? -Math.max(0, phase) * 4.5 : 0;
    const kneeX = side * 4.2 + phase * stride * 0.45;
    const kneeY = hipY + 8;
    // Thigh in skin, shin in sock colour, black boot.
    ctx.strokeStyle = player.skin;
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 4.4, hipY + 4);
    ctx.lineTo(kneeX, kneeY);
    ctx.stroke();
    ctx.strokeStyle = player.isKeeper ? '#1c1c22' : team.socks;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(kneeX, kneeY);
    ctx.lineTo(footX, footY - 1.5);
    ctx.stroke();
    ctx.fillStyle = '#17171c';
    ctx.beginPath();
    ctx.ellipse(footX + 2.2, footY - 0.8, 4.9, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawArms(ctx, player, shirt, shoulderY, swing) {
  const celebrating = player.celebrate > 0;
  const diving = player.diveT > 0;
  for (const side of [-1, 1]) {
    let handX;
    let handY;
    if (celebrating) {
      handX = side * 13;
      handY = shoulderY - 15;
    } else if (diving) {
      handX = side * 7;
      handY = shoulderY - 19;
    } else {
      const phase = side < 0 ? -swing : swing;
      handX = side * 12.5 + phase * 4;
      handY = shoulderY + 13;
    }
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 10, shoulderY + 2);
    ctx.lineTo((side * 10 + handX) / 2, (shoulderY + 2 + handY) / 2);
    ctx.stroke();
    ctx.strokeStyle = player.skin;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo((side * 10 + handX) / 2, (shoulderY + 2 + handY) / 2);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    if (player.isKeeper) {
      ctx.fillStyle = '#f5f1e6';
      ctx.beginPath();
      ctx.arc(handX, handY, 4.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHead(ctx, player, headY) {
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(0, headY, 7.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Hair over the crown.
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(0, headY - 1.7, 7.2, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(0, headY - 3.8, -7, headY - 2);
  ctx.closePath();
  ctx.fill();
}

function drawActiveRing(ctx, state, scale) {
  const pulse = 1 + Math.sin(state.time * 6) * 0.07;
  ctx.save();
  ctx.fillStyle = 'rgba(255,210,62,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 20 * scale * pulse, 8.5 * scale * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = 'rgba(255,210,62,0.85)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.ellipse(0, 4, 20 * scale * pulse, 8.5 * scale * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Chevron above his head so he is findable in a crowd of bodies.
  ctx.fillStyle = '#ffd23e';
  const bobY = Math.sin(state.time * 6) * 2;
  ctx.beginPath();
  ctx.moveTo(-7, -54 * scale + bobY);
  ctx.lineTo(7, -54 * scale + bobY);
  ctx.lineTo(0, -44 * scale + bobY);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(60,40,0,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 46);
  const g = Math.max(0, ((n >> 8) & 255) - 46);
  const b = Math.max(0, (n & 255) - 46);
  return `rgb(${r},${g},${b})`;
}

// The dotted lane to the team-mate a pass would find, with a ring on him;
// a through-ball lane ends in open grass with an arrowhead.
export function drawPassLane(ctx, state) {
  const hint = state.passHint;
  if (!hint || state.phase !== 'play') return;
  const ball = state.ball;
  ctx.save();
  ctx.strokeStyle = hint.through ? 'rgba(255,210,62,0.95)' : 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 4;
  ctx.setLineDash([0.1, 12]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(hint.x, hint.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = hint.through ? 'rgba(255,210,62,0.18)' : 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.ellipse(hint.x, hint.y + 4, 19, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hint.through ? '#ffd23e' : '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(hint.x, hint.y + 4, 19, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (hint.through) {
    const angle = Math.atan2(hint.y - ball.y, hint.x - ball.x);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(hint.x + Math.cos(angle) * 16, hint.y + Math.sin(angle) * 16);
    ctx.lineTo(hint.x + Math.cos(angle + 2.5) * 11, hint.y + Math.sin(angle + 2.5) * 11);
    ctx.lineTo(hint.x + Math.cos(angle - 2.5) * 11, hint.y + Math.sin(angle - 2.5) * 11);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawBallTrail(ctx, state) {
  ctx.save();
  for (const point of state.ball.trail) {
    const alpha = clamp(point.life / 0.32, 0, 1) * 0.5;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, BALL.radius * (0.72 + point.z * 0.014), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBall(ctx, state) {
  const ball = state.ball;
  const lift = ball.z;
  const drawY = ball.y - lift * 0.55;
  // Drawn a touch larger than its physics radius so it never gets lost
  // against the grass in a small screenshot.
  const radius = BALL.radius * 1.22 + lift * 0.07;

  ctx.save();
  // Shadow stays on the grass and shrinks as the ball climbs.
  const shadowScale = clamp(1 - lift / 260, 0.45, 1);
  ctx.fillStyle = `rgba(0,40,10,${(0.34 * shadowScale).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + lift * 0.22, ball.y + 6, radius * shadowScale, radius * 0.42 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // A struck ball carries a soft halo, so a shot reads as power, not a dot.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (ballSpeed > 260) {
    const halo = ctx.createRadialGradient(ball.x, drawY, radius * 0.4, ball.x, drawY, radius * 2.4);
    halo.addColorStop(0, 'rgba(255,255,240,0.38)');
    halo.addColorStop(1, 'rgba(255,255,240,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, radius * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const body = ctx.createRadialGradient(ball.x - radius * 0.35, drawY - radius * 0.4, radius * 0.2, ball.x, drawY, radius);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.75, '#eef1f4');
  body.addColorStop(1, '#c3ccd4');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,28,36,0.65)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Pentagon patches rolling with the ball's spin.
  ctx.save();
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#1c222b';
  pentagon(ctx, ball.x, drawY, radius * 0.42, ball.spin);
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i / 5) * Math.PI * 2;
    pentagon(
      ctx,
      ball.x + Math.cos(angle) * radius * 0.92,
      drawY + Math.sin(angle) * radius * 0.92,
      radius * 0.34,
      angle,
    );
  }
  ctx.restore();
  ctx.restore();
}

function pentagon(ctx, x, y, r, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = rotation + (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function spawnConfetti(state, x, y, teamIndex, count) {
  const colors = teamIndex === 0
    ? ['#b91c2e', '#f2b33d', '#ffffff', '#e8e3d8']
    : ['#0e7c86', '#e8f6f7', '#ffffff', '#9fd4da'];
  for (let i = 0; i < count; i += 1) {
    state.confetti.push({
      x: x + (Math.random() - 0.5) * 260,
      y: y - 60 - Math.random() * 130,
      vx: (Math.random() - 0.5) * 90,
      vy: 40 + Math.random() * 90,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      w: 6 + Math.random() * 5,
      h: 3.5 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 2.6 + Math.random() * 1.2,
    });
  }
}

export function updateConfetti(state, dt) {
  for (let i = state.confetti.length - 1; i >= 0; i -= 1) {
    const piece = state.confetti[i];
    piece.life -= dt;
    piece.x += (piece.vx + Math.sin(state.time * 5 + piece.rot * 4) * 26) * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.vr * dt;
    if (piece.life <= 0 || piece.y > PITCH.bottom + 30) state.confetti.splice(i, 1);
  }
}

export function drawConfetti(ctx, state) {
  ctx.save();
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.globalAlpha = clamp(piece.life / 1.2, 0, 1);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    ctx.restore();
  }
  ctx.restore();
}
