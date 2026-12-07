// config.js — every fixed number the game is tuned by: canvas, pitch
// geometry, player and ball speeds, stamina, and the difficulty table.
// Nothing here changes while a match runs; other modules read these values.

export const VIEW = {
  width: 1280,
  height: 720,
};

// The whole pitch is always on screen, goals included, so a single glance
// shows both teams, the ball, and where the space is.
export const PITCH = {
  left: 118,
  right: 1162,
  top: 112,
  bottom: 644,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

// Goal mouths sit on the left and right lines, centred vertically. The net
// box sticks out behind each line into the stands.
export const GOAL = {
  halfMouth: 58,
  depth: 36,
  postRadius: 5,
  barHeight: 44, // ball height (z) above which a shot sails over the bar
};
GOAL.topY = PITCH.centerY - GOAL.halfMouth;
GOAL.bottomY = PITCH.centerY + GOAL.halfMouth;

export const MARKINGS = {
  boxDepth: 152,
  boxHalfHeight: 152,
  sixDepth: 58,
  sixHalfHeight: 86,
  penaltySpot: 106,
  centerCircle: 84,
  cornerArc: 15,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 188,
  sprintSpeed: 262,
  carrierSpeedFactor: 0.86, // dribbling is a touch slower than running free
  turnRate: 14, // radians per second a runner can swing his facing
  tackleRange: 34,
  tackleLungeSpeed: 340,
  tackleRecoverSeconds: 0.85,
  collectRadius: 20, // how close a loose ball must come to be gathered
};

export const BALL = {
  radius: 9,
  groundFriction: 0.62, // velocity kept per second while rolling
  airFriction: 0.9,
  gravity: 620, // z acceleration, pixels per second squared
  bounceKeep: 0.45, // z velocity kept after a bounce
  passSpeedMin: 330,
  passSpeedMax: 640,
  shotSpeedMin: 430,
  shotSpeedMax: 830,
  postBounceKeep: 0.72,
};

export const STAMINA = {
  max: 100,
  sprintDrainPerSecond: 26,
  regenPerSecond: 15,
  regenDelaySeconds: 0.7,
  tiredSpeedFactor: 0.78, // sprinting on empty is barely faster than jogging
};

export const MATCH = {
  lengthChoicesSeconds: [60, 120, 240],
  defaultLengthSeconds: 120,
  displayMinutes: 90, // the clock always runs 0 to 90, whatever the length
  goalCelebrationSeconds: 3.4,
  setPieceSeconds: 1.25,
};

// Difficulty bends the computer team only: how fast it runs, how quickly its
// keeper reacts, how hard it presses, and how true its shots fly.
export const DIFFICULTIES = [
  {
    id: 'amateur',
    label: 'Amateur',
    aiSpeed: 0.84,
    pressCount: 1,
    keeperReaction: 0.34,
    keeperReach: 46,
    shotError: 46,
    passError: 26,
    tackleChance: 0.42,
  },
  {
    id: 'pro',
    label: 'Pro',
    aiSpeed: 0.97,
    pressCount: 2,
    keeperReaction: 0.22,
    keeperReach: 56,
    shotError: 30,
    passError: 16,
    tackleChance: 0.58,
  },
  {
    id: 'legend',
    label: 'Legend',
    aiSpeed: 1.08,
    pressCount: 2,
    keeperReaction: 0.13,
    keeperReach: 66,
    shotError: 18,
    passError: 9,
    tackleChance: 0.72,
  },
];

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

export function angleDifference(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// A small seeded generator so screenshot scenes and crowd patterns are the
// same every time the page loads.
export function makeSeededRandom(seed) {
  let s = seed >>> 0;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
