// shots.js — composed match moments for screenshots, reached with
// ?shot=cover, ?shot=buildup, ?shot=goal or ?shot=fulltime. Each scene
// places the real players, ball, score and clock exactly as a live match
// would, then the normal renderer paints it: no compositing, no editing.

import { PITCH, MATCH, makeSeededRandom } from './config.js';
import { showBanner, showMessage } from './world.js';

function place(state, team, role, x, y, facing, options) {
  const player = state.players.find((p) => p.team === team && p.role === role);
  player.x = x;
  player.y = y;
  player.facing = facing;
  const opts = options || {};
  const speed = opts.speed || 0;
  player.vx = Math.cos(facing) * speed;
  player.vy = Math.sin(facing) * speed;
  player.runPhase = opts.runPhase || player.number * 1.31;
  player.diveT = opts.dive ? 0.45 : 0;
  player.diveDirY = opts.diveDirY || 0;
  player.celebrate = opts.celebrate ? 2.5 : 0;
  player.stumble = opts.stumble ? 0.5 : 0;
  return player;
}

function setClock(state, minutes, seconds) {
  const fraction = (minutes * 60 + seconds) / (MATCH.displayMinutes * 60);
  state.elapsed = fraction * state.matchLength;
}

function setBall(state, x, y, options) {
  const opts = options || {};
  const ball = state.ball;
  ball.x = x;
  ball.y = y;
  ball.z = opts.z || 0;
  ball.vx = opts.vx || 0;
  ball.vy = opts.vy || 0;
  ball.vz = 0;
  ball.owner = opts.owner || null;
  ball.receiver = null;
  ball.spin = opts.spin || 1.2;
  ball.trail.length = 0;
  if (opts.trailFrom) {
    const steps = 14;
    for (let i = steps; i >= 1; i -= 1) {
      const t = i / steps;
      ball.trail.push({
        x: x + (opts.trailFrom.x - x) * t,
        y: y + (opts.trailFrom.y - y) * t,
        z: ball.z * (1 - t * 0.75),
        life: 0.32 * (1 - t) + 0.05,
      });
    }
  }
}

function seedConfetti(state, cx, cy, team, count, seed) {
  const random = makeSeededRandom(seed);
  const colors = team === 0
    ? ['#b91c2e', '#f2b33d', '#ffffff', '#e8e3d8']
    : ['#0e7c86', '#e8f6f7', '#ffffff', '#9fd4da'];
  for (let i = 0; i < count; i += 1) {
    state.confetti.push({
      x: cx + (random() - 0.5) * 520,
      y: cy - 190 + random() * 330,
      vx: 0,
      vy: 60,
      rot: random() * Math.PI,
      vr: 0,
      w: 6 + random() * 5,
      h: 3.5 + random() * 4,
      color: colors[Math.floor(random() * colors.length)],
      life: 1.4 + random() * 1.6,
    });
  }
}

function baseScene(state) {
  state.phase = 'play';
  state.time = 41.7;
  state.banner = null;
  state.message = '';
  state.confetti.length = 0;
  state.charge = { active: false, power: 0, source: null };
  state.passHint = null;
  state.crowdExcitement = 0.55;
  state.stats = {
    shots: [8, 6],
    onTarget: [4, 3],
    passes: [96, 81],
    tackles: [7, 9],
    possessionSeconds: [62, 42],
  };
}

// Cover: the 79th minute, Ember leading 2-1, Marco Venn's shot rising
// toward the top corner with the Tidewater keeper at full stretch.
function coverScene(state) {
  baseScene(state);
  state.score = [2, 1];
  setClock(state, 78, 12);
  state.stamina = 64;
  state.crowdExcitement = 0.92;

  const shooter = place(state, 0, 'LS', 918, 340, -0.12, { speed: 150, runPhase: 2.2 });
  place(state, 0, 'RS', 864, 486, 0.1, { speed: 210 });
  place(state, 0, 'RM', 976, 596, -0.25, { speed: 235 });
  place(state, 0, 'LM', 694, 170, 0.15, { speed: 190 });
  place(state, 0, 'CM', 648, 404, 0.05, { speed: 150 });
  place(state, 0, 'LCB', 302, 298, 0.1, { speed: 60 });
  place(state, 0, 'RCB', 326, 472, -0.08, { speed: 55 });
  place(state, 0, 'GK', 152, 378, 0, { speed: 0 });

  place(state, 1, 'GK', 1120, 350, Math.PI, { dive: true, diveDirY: -1 });
  place(state, 1, 'LCB', 958, 392, 2.7, { speed: 90, stumble: true });
  place(state, 1, 'RCB', 1016, 462, 2.9, { speed: 170 });
  place(state, 1, 'LM', 816, 196, 0.5, { speed: 225 });
  place(state, 1, 'CM', 756, 428, 0.35, { speed: 205 });
  place(state, 1, 'RM', 852, 566, -0.4, { speed: 215 });
  place(state, 1, 'LS', 436, 302, 0.2, { speed: 130 });
  place(state, 1, 'RS', 478, 474, -0.15, { speed: 125 });

  setBall(state, 1066, 318, { z: 34, vx: 760, vy: -60, trailFrom: { x: 936, y: 334 }, spin: 2.4 });
  state.ball.lastTouchTeam = 0;
  state.ball.shotBy = shooter;
  state.activePlayer = shooter;
  showMessage(state, 'Marco Venn lets fly!', 99);
}

// Build-up: 1-1 in the 35th minute, Elias Rook shaping to shoot while the
// passing lane to the overlapping winger is on show.
function buildupScene(state) {
  baseScene(state);
  state.score = [1, 1];
  setClock(state, 34, 10);
  state.stamina = 47;
  state.crowdExcitement = 0.68;
  state.stats.possessionSeconds = [40, 36];

  const carrier = place(state, 0, 'RS', 892, 462, -0.35, { speed: 95, runPhase: 4.1 });
  const winger = place(state, 0, 'RM', 990, 574, -0.15, { speed: 240 });
  place(state, 0, 'LS', 956, 296, 0.05, { speed: 215 });
  place(state, 0, 'LM', 612, 174, 0.2, { speed: 180 });
  place(state, 0, 'CM', 716, 372, 0.1, { speed: 165 });
  place(state, 0, 'LCB', 340, 282, 0.05, { speed: 70 });
  place(state, 0, 'RCB', 364, 486, -0.05, { speed: 65 });
  place(state, 0, 'GK', 154, 374, 0, { speed: 0 });

  place(state, 1, 'GK', 1128, 380, Math.PI, { speed: 0 });
  place(state, 1, 'LCB', 1006, 330, 2.85, { speed: 60 });
  place(state, 1, 'RCB', 992, 436, 3.0, { speed: 150 });
  place(state, 1, 'LM', 700, 210, 0.65, { speed: 200 });
  place(state, 1, 'CM', 806, 356, 0.8, { speed: 215 });
  place(state, 1, 'RM', 872, 540, -2.6, { speed: 190 });
  place(state, 1, 'LS', 512, 322, 0.1, { speed: 90 });
  place(state, 1, 'RS', 548, 452, -0.1, { speed: 85 });

  setBall(state, 916, 454, { owner: carrier, spin: 0.8 });
  state.ball.lastTouchTeam = 0;
  state.activePlayer = carrier;
  state.charge = { active: true, power: 0.68, source: 'shot' };
  state.passHint = { x: winger.x, y: winger.y + 2, through: false, target: winger };
  showMessage(state, 'Elias Rook shapes to shoot…', 99);
}

// Goal: seconds later the net bulges, the banner is up, confetti falls and
// the scorers wheel away with their arms in the air.
function goalScene(state) {
  baseScene(state);
  state.phase = 'goal';
  state.score = [3, 1];
  setClock(state, 78, 14);
  state.stamina = 58;
  state.crowdExcitement = 1;
  state.stats.shots = [9, 6];
  state.stats.onTarget = [5, 3];

  const scorer = place(state, 0, 'LS', 1064, 556, 2.6, { speed: 150, celebrate: true });
  place(state, 0, 'RS', 918, 492, 0.5, { speed: 190, celebrate: true });
  place(state, 0, 'RM', 996, 596, 2.9, { speed: 170, celebrate: true });
  place(state, 0, 'LM', 700, 182, 0.3, { speed: 120, celebrate: true });
  place(state, 0, 'CM', 664, 412, 0.2, { speed: 110, celebrate: true });
  place(state, 0, 'LCB', 330, 306, 0.1, { speed: 40, celebrate: true });
  place(state, 0, 'RCB', 352, 478, -0.1, { speed: 40, celebrate: true });
  place(state, 0, 'GK', 168, 378, 0, { speed: 0, celebrate: true });

  place(state, 1, 'GK', 1134, 352, Math.PI, { dive: true, diveDirY: -1 });
  place(state, 1, 'LCB', 976, 398, 2.8, { speed: 30 });
  place(state, 1, 'RCB', 1022, 468, 3.0, { speed: 35 });
  place(state, 1, 'LM', 824, 214, 0.6, { speed: 60 });
  place(state, 1, 'CM', 768, 440, 0.4, { speed: 55 });
  place(state, 1, 'RM', 862, 572, -0.5, { speed: 50 });
  place(state, 1, 'LS', 452, 318, 0.2, { speed: 40 });
  place(state, 1, 'RS', 492, 486, -0.2, { speed: 40 });

  setBall(state, PITCH.right + 24, 344, { z: 7, spin: 3.1 });
  state.ball.lastTouchTeam = 0;
  state.ball.shotBy = scorer;
  state.activePlayer = scorer;
  showBanner(state, 'GOAL!', "Ember City  ·  Marco Venn  ·  79'", 0, 99);
  state.banner.startedAt = state.time - 0.6;
  seedConfetti(state, PITCH.right - 90, PITCH.centerY, 0, 170, 777);
  seedConfetti(state, PITCH.centerX, PITCH.top + 90, 0, 70, 778);
}

// Full time: the report panel over the pitch, Ember 3-1 Tidewater.
function fulltimeScene(state) {
  baseScene(state);
  state.phase = 'fulltime';
  state.score = [3, 1];
  setClock(state, 90, 0);
  state.stamina = 38;
  state.crowdExcitement = 0.8;
  state.stats = {
    shots: [11, 8],
    onTarget: [6, 3],
    passes: [142, 118],
    tackles: [9, 11],
    possessionSeconds: [68, 52],
  };

  // Winners celebrate down the left touchline, losers trudge down the
  // right, so both teams stay visible beside the report panel.
  place(state, 0, 'LS', 232, 300, 2.8, { speed: 70, celebrate: true });
  place(state, 0, 'RS', 286, 470, 3.0, { speed: 65, celebrate: true });
  place(state, 0, 'RM', 210, 560, 2.9, { speed: 60, celebrate: true });
  place(state, 0, 'LM', 292, 196, 0.4, { speed: 55, celebrate: true });
  place(state, 0, 'CM', 580, 390, 0.2, { speed: 50, celebrate: true });
  place(state, 0, 'LCB', 360, 300, 0.1, { speed: 35 });
  place(state, 0, 'RCB', 380, 480, -0.1, { speed: 35 });
  place(state, 0, 'GK', 190, 378, 0, { speed: 0, celebrate: true });

  place(state, 1, 'GK', 1090, 386, Math.PI, { speed: 30 });
  place(state, 1, 'LCB', 1010, 300, 2.9, { speed: 40 });
  place(state, 1, 'RCB', 1024, 470, 3.0, { speed: 40 });
  place(state, 1, 'LM', 980, 196, 0.7, { speed: 45 });
  place(state, 1, 'CM', 720, 420, 0.5, { speed: 45 });
  place(state, 1, 'RM', 1060, 566, -0.6, { speed: 45 });
  place(state, 1, 'LS', 470, 330, 0.2, { speed: 35 });
  place(state, 1, 'RS', 500, 470, -0.2, { speed: 35 });

  setBall(state, 262, 522, { spin: 0.4 });
  seedConfetti(state, PITCH.centerX, PITCH.centerY - 40, 0, 90, 999);
  seedConfetti(state, 220, 300, 0, 40, 1000);
  seedConfetti(state, 1060, 300, 0, 40, 1001);
}

const SCENES = {
  cover: coverScene,
  buildup: buildupScene,
  goal: goalScene,
  fulltime: fulltimeScene,
};

export function applyShotScene(state, name) {
  const scene = SCENES[name] || coverScene;
  scene(state);
}
