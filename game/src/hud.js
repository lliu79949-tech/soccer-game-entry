// hud.js — everything written over the match: the scoreboard and clock,
// stamina and shot-power meters, goal banners, the kick-off menu, the
// full-time report with its statistics, and the controls reminder.

import { VIEW, PITCH, DIFFICULTIES, clamp } from './config.js';
import { TEAMS } from './teams.js';
import { clockText, possessionPercent } from './world.js';
import { roundRect } from './render-pitch.js';

const INK = '#f4f1e8';
const GOLD = '#ffd23e';

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawControlsHint(ctx, state);
  if (state.phase === 'play' || state.phase === 'goal' || state.phase === 'setpiece') {
    drawStaminaBar(ctx, state);
    if (state.charge.active) drawShotPowerMeter(ctx, state);
    drawPossessionStrip(ctx, state);
  }
  if (state.message && state.time < state.messageUntil) drawMessagePill(ctx, state);
  if (state.banner && state.time < state.banner.until) drawBanner(ctx, state);
}

function drawTopBar(ctx, state) {
  const bar = ctx.createLinearGradient(0, 0, 0, 54);
  bar.addColorStop(0, '#1d2739');
  bar.addColorStop(1, '#111827');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, VIEW.width, 54);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 54, VIEW.width, 2.5);

  ctx.save();
  ctx.textBaseline = 'middle';

  // Title block, left.
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 23px Arial, Helvetica, sans-serif';
  ctx.fillText('DERBY DAY', 22, 20);
  ctx.fillStyle = 'rgba(244,241,232,0.82)';
  ctx.font = '700 12px Arial, Helvetica, sans-serif';
  ctx.fillText('Ember City  v  Tidewater', 23, 40);

  drawScoreboard(ctx, state);

  // Difficulty and sound, right.
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = '800 14px Arial, Helvetica, sans-serif';
  ctx.fillText(state.difficulty.label.toUpperCase(), VIEW.width - 24, 20);
  ctx.fillStyle = 'rgba(244,241,232,0.66)';
  ctx.font = '700 11.5px Arial, Helvetica, sans-serif';
  const lengthLabel = state.matchLength >= 60 ? `${state.matchLength / 60} MIN MATCH` : 'MATCH';
  ctx.fillText(`${lengthLabel}   ·   M ${state.muted ? 'UNMUTE' : 'MUTE'}`, VIEW.width - 24, 40);
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textBaseline = 'middle';

  // The board itself.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, cx - 238, 6, 476, 42, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  teamChip(ctx, cx - 226, 12, TEAMS[0]);
  teamChip(ctx, cx + 226 - 64, 12, TEAMS[1]);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px Arial, Helvetica, sans-serif';
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, cx - 44, 28);

  // Clock pill.
  ctx.fillStyle = '#0b101c';
  roundRect(ctx, cx + 34, 12, 96, 30, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.55)';
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = '900 23px Arial, Helvetica, sans-serif';
  const clock = state.phase === 'fulltime' ? 'FT' : clockText(state);
  ctx.fillText(clock, cx + 82, 28);
  ctx.restore();
}

function teamChip(ctx, x, y, team) {
  ctx.save();
  ctx.fillStyle = team.shirt;
  roundRect(ctx, x, y, 64, 30, 7);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(x, y + 23.5, 64, 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 2;
  ctx.fillText(team.short, x + 32, y + 14);
  ctx.restore();
}

function drawStaminaBar(ctx, state) {
  const x = PITCH.left + 2;
  const y = PITCH.bottom - 30;
  const w = 190;
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,26,0.78)';
  roundRect(ctx, x - 6, y - 17, w + 12, 42, 8);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '800 11.5px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA  ·  SHIFT TO SPRINT', x, y - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, 12, 6);
  ctx.fill();
  const fraction = clamp(state.stamina / 100, 0, 1);
  const fill = ctx.createLinearGradient(x, 0, x + w, 0);
  fill.addColorStop(0, fraction < 0.25 ? '#e0483e' : '#f2b33d');
  fill.addColorStop(1, fraction < 0.25 ? '#e0483e' : '#7ed957');
  ctx.fillStyle = fill;
  if (fraction > 0.01) {
    roundRect(ctx, x, y, Math.max(12, w * fraction), 12, 6);
    ctx.fill();
  }
  ctx.restore();
}

function drawPossessionStrip(ctx, state) {
  const w = 190;
  const x = PITCH.right - w - 2;
  const y = PITCH.bottom - 30;
  const emberShare = possessionPercent(state, 0) / 100;
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,26,0.78)';
  roundRect(ctx, x - 6, y - 17, w + 12, 42, 8);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '800 11.5px Arial, Helvetica, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`POSSESSION  EMB ${Math.round(emberShare * 100)}%`, x, y - 8);
  ctx.textAlign = 'right';
  ctx.fillText(`TID ${100 - Math.round(emberShare * 100)}%`, x + w, y - 8);
  ctx.fillStyle = TEAMS[1].shirt;
  roundRect(ctx, x, y, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = TEAMS[0].shirt;
  if (emberShare > 0.01) {
    roundRect(ctx, x, y, Math.max(12, w * emberShare), 12, 6);
    ctx.fill();
  }
  ctx.restore();
}

function drawShotPowerMeter(ctx, state) {
  const power = clamp(state.charge.power, 0, 1);
  const w = 340;
  const x = VIEW.width / 2 - w / 2;
  const y = PITCH.bottom - 52;
  ctx.save();
  ctx.fillStyle = 'rgba(10,16,26,0.78)';
  roundRect(ctx, x - 12, y - 24, w + 24, 56, 10);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '900 14px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT POWER', VIEW.width / 2, y - 12);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, w, 16, 8);
  ctx.fill();
  const fill = ctx.createLinearGradient(x, 0, x + w, 0);
  fill.addColorStop(0, '#7ed957');
  fill.addColorStop(0.62, '#ffd23e');
  fill.addColorStop(0.86, '#f2762e');
  fill.addColorStop(1, '#e0483e');
  ctx.fillStyle = fill;
  if (power > 0.01) {
    roundRect(ctx, x, y, Math.max(16, w * power), 16, 8);
    ctx.fill();
  }
  // The sweet spot: hard enough to beat the keeper, low enough to stay down.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * 0.86 - 1.5, y - 4, 3, 24);
  ctx.restore();

  // A matching arc over the shooter's head.
  const shooter = state.activePlayer;
  if (shooter) {
    ctx.save();
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(10,16,26,0.55)';
    ctx.beginPath();
    ctx.arc(shooter.x, shooter.y - 44, 27, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();
    ctx.strokeStyle = power > 0.86 ? '#e0483e' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(shooter.x, shooter.y - 44, 27, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * power));
    ctx.stroke();
    ctx.restore();
  }
}

function drawMessagePill(ctx, state) {
  ctx.save();
  ctx.font = '800 17px Arial, Helvetica, sans-serif';
  const w = ctx.measureText(state.message).width + 48;
  const x = VIEW.width / 2 - w / 2;
  ctx.fillStyle = 'rgba(10,16,26,0.85)';
  roundRect(ctx, x, 61, w, 34, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, VIEW.width / 2, 78.5);
  ctx.restore();
}

// The big centre announcement: GOAL, FULL TIME, kick-off.
function drawBanner(ctx, state) {
  const banner = state.banner;
  const age = state.time - banner.startedAt;
  const scale = age < 0.28 ? 0.6 + (age / 0.28) * 0.48 : 1.08 - Math.min(0.08, (age - 0.28) * 0.1);
  const team = banner.team === null ? null : TEAMS[banner.team];
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 92px Arial, Helvetica, sans-serif';
  const titleW = ctx.measureText(banner.title).width;
  const bandW = Math.max(titleW + 90, 460);
  ctx.fillStyle = team ? team.shirtDark : '#141c2c';
  ctx.globalAlpha = 0.94;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, -bandW / 2, -66, bandW, 138, 18);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = team ? team.trim : GOLD;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.fillText(banner.title, 0, -14);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  if (banner.subtitle) {
    ctx.fillStyle = team ? team.trim : GOLD;
    ctx.font = '800 25px Arial, Helvetica, sans-serif';
    ctx.fillText(banner.subtitle, 0, 42);
  }
  ctx.restore();
}

function drawControlsHint(ctx, state) {
  ctx.save();
  ctx.fillStyle = '#0d1320';
  ctx.fillRect(0, VIEW.height - 26, VIEW.width, 26);
  ctx.fillStyle = 'rgba(244,241,232,0.9)';
  ctx.font = '700 13px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hint =
    state.phase === 'menu'
      ? 'ENTER kick off   ·   1 / 2 / 3 difficulty   ·   T match length'
      : 'WASD move   ·   SHIFT sprint   ·   J pass   ·   K through ball   ·   hold L shoot   ·   Q switch man   ·   click pass, hold click shoot   ·   P pause';
  ctx.fillText(hint, VIEW.width / 2, VIEW.height - 12.5);
  ctx.restore();
}

export function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,19,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const w = 640;
  const h = 470;
  const x = VIEW.width / 2 - w / 2;
  const y = 118;
  panel(ctx, x, y, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = GOLD;
  ctx.font = '900 64px Arial, Helvetica, sans-serif';
  ctx.fillText('DERBY DAY', VIEW.width / 2, y + 58);
  ctx.fillStyle = INK;
  ctx.font = '800 22px Arial, Helvetica, sans-serif';
  ctx.fillText('Ember City  v  Tidewater', VIEW.width / 2, y + 102);
  ctx.fillStyle = 'rgba(244,241,232,0.75)';
  ctx.font = '600 15px Arial, Helvetica, sans-serif';
  ctx.fillText('Eight a side. One pitch. Shape a move, beat the press, pick your corner.', VIEW.width / 2, y + 132);

  // Difficulty choices.
  DIFFICULTIES.forEach((difficulty, i) => {
    const bx = VIEW.width / 2 - 264 + i * 180;
    const selected = state.difficultyIndex === i;
    ctx.fillStyle = selected ? TEAMS[0].shirt : 'rgba(255,255,255,0.08)';
    roundRect(ctx, bx, y + 158, 168, 46, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2.5 : 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 18px Arial, Helvetica, sans-serif';
    ctx.fillText(`${i + 1}  ${difficulty.label.toUpperCase()}`, bx + 84, y + 182);
  });

  ctx.fillStyle = INK;
  ctx.font = '800 16px Arial, Helvetica, sans-serif';
  const minutes = state.matchLength / 60;
  ctx.fillText(`Match length: ${minutes} minute${minutes > 1 ? 's' : ''}   (press T to change)`, VIEW.width / 2, y + 232);

  const controls = [
    ['WASD / arrows', 'move'],
    ['SHIFT', 'sprint — watch your stamina'],
    ['J  or  click', 'pass to the ringed team-mate'],
    ['K  or  right-click', 'through ball into space'],
    ['hold L  or  hold click', 'charge a shot, release to strike'],
    ['J near the carrier', 'tackle'],
    ['Q', 'switch man'],
  ];
  ctx.font = '700 15px Arial, Helvetica, sans-serif';
  controls.forEach(([key, action], i) => {
    const rowY = y + 266 + i * 24;
    ctx.textAlign = 'right';
    ctx.fillStyle = GOLD;
    ctx.fillText(key, VIEW.width / 2 - 16, rowY);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(244,241,232,0.9)';
    ctx.fillText(action, VIEW.width / 2 + 4, rowY);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '900 21px Arial, Helvetica, sans-serif';
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW.width / 2, y + h - 30);
  ctx.restore();
}

export function drawFullTime(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,19,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const w = 620;
  const h = 486;
  const x = VIEW.width / 2 - w / 2;
  const y = 104;
  panel(ctx, x, y, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = GOLD;
  ctx.font = '900 32px Arial, Helvetica, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, y + 42);

  teamChip(ctx, VIEW.width / 2 - 196, y + 66, TEAMS[0]);
  teamChip(ctx, VIEW.width / 2 + 132, y + 66, TEAMS[1]);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px Arial, Helvetica, sans-serif';
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, VIEW.width / 2, y + 84);
  ctx.fillStyle = 'rgba(244,241,232,0.85)';
  ctx.font = '700 16px Arial, Helvetica, sans-serif';
  ctx.fillText('Ember City', VIEW.width / 2 - 164, y + 118);
  ctx.fillText('Tidewater', VIEW.width / 2 + 164, y + 118);

  const verdict =
    state.score[0] > state.score[1]
      ? 'Ember City take the derby!'
      : state.score[0] < state.score[1]
        ? 'Tidewater take the derby.'
        : 'Honours even in the derby.';
  ctx.fillStyle = INK;
  ctx.font = '800 20px Arial, Helvetica, sans-serif';
  ctx.fillText(verdict, VIEW.width / 2, y + 152);

  const rows = [
    ['Shots', state.stats.shots[0], state.stats.shots[1]],
    ['On target', state.stats.onTarget[0], state.stats.onTarget[1]],
    ['Possession', possessionPercent(state, 0), possessionPercent(state, 1), '%'],
    ['Passes', state.stats.passes[0], state.stats.passes[1]],
    ['Tackles won', state.stats.tackles[0], state.stats.tackles[1]],
  ];
  rows.forEach(([label, home, away, suffix], i) => {
    const rowY = y + 196 + i * 44;
    statRow(ctx, rowY, label, home, away, suffix || '');
  });

  ctx.fillStyle = GOLD;
  ctx.font = '900 19px Arial, Helvetica, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK FOR A REMATCH', VIEW.width / 2, y + h - 32);
  ctx.restore();
}

function statRow(ctx, y, label, home, away, suffix) {
  const cx = VIEW.width / 2;
  const barW = 168;
  const total = Math.max(1, home + away);
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = '900 19px Arial, Helvetica, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${home}${suffix}`, cx - barW - 66, y);
  ctx.textAlign = 'left';
  ctx.fillText(`${away}${suffix}`, cx + barW + 66, y);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244,241,232,0.85)';
  ctx.font = '800 14px Arial, Helvetica, sans-serif';
  ctx.fillText(label.toUpperCase(), cx, y - 15);

  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, cx - barW - 52, y - 6, barW, 12, 6);
  ctx.fill();
  roundRect(ctx, cx + 52, y - 6, barW, 12, 6);
  ctx.fill();
  ctx.fillStyle = TEAMS[0].shirt;
  const homeW = Math.max(8, barW * (home / total));
  roundRect(ctx, cx - 52 - homeW, y - 6, homeW, 12, 6);
  ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt;
  const awayW = Math.max(8, barW * (away / total));
  roundRect(ctx, cx + 52, y - 6, awayW, 12, 6);
  ctx.fill();
  ctx.restore();
}

export function drawPaused(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,19,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px Arial, Helvetica, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 24);
  ctx.fillStyle = GOLD;
  ctx.font = '800 18px Arial, Helvetica, sans-serif';
  ctx.fillText('Press P to play on', VIEW.width / 2, VIEW.height / 2 + 26);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  const gradient = ctx.createLinearGradient(0, y, 0, y + h);
  gradient.addColorStop(0, 'rgba(24,34,52,0.96)');
  gradient.addColorStop(1, 'rgba(13,19,31,0.96)');
  ctx.fillStyle = gradient;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}
