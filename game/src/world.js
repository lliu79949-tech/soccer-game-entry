// world.js — the match state and everything that resets it: building the
// two squads, kickoff positions, the score, the clock and the statistics
// the full-time panel reports.

import { PITCH, MATCH, DIFFICULTIES } from './config.js';
import { FORMATION, TIDE_NAMES, SKIN_TONES, HAIR_COLORS, attackDirection } from './teams.js';

export function formationSpot(teamIndex, slot) {
  const dir = attackDirection(teamIndex);
  const ownGoal = dir > 0 ? PITCH.left : PITCH.right;
  return {
    x: ownGoal + dir * slot.fx * PITCH.width,
    y: PITCH.top + slot.fy * PITCH.height,
  };
}

function buildPlayer(teamIndex, slot, index) {
  const home = formationSpot(teamIndex, slot);
  return {
    team: teamIndex,
    role: slot.role,
    number: slot.number,
    name: teamIndex === 0 ? slot.name : TIDE_NAMES[index],
    isKeeper: slot.role === 'GK',
    homeX: home.x,
    homeY: home.y,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    facing: attackDirection(teamIndex) > 0 ? 0 : Math.PI,
    runPhase: index * 1.7,
    skin: SKIN_TONES[(index + teamIndex * 3) % SKIN_TONES.length],
    hair: HAIR_COLORS[(index * 2 + teamIndex) % HAIR_COLORS.length],
    speedScale: 0.94 + ((index * 37) % 13) / 100,
    tackleCooldown: 0,
    stumble: 0,
    diveT: 0,
    diveDirY: 0,
    celebrate: 0,
    aiThink: Math.random() * 0.2,
    targetX: home.x,
    targetY: home.y,
    wantsBall: false,
  };
}

export function createMatch(options) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    FORMATION.forEach((slot, index) => players.push(buildPlayer(team, slot, index)));
  }
  const state = {
    phase: 'menu', // menu | play | goal | setpiece | fulltime | paused
    phaseBeforePause: 'play',
    players,
    ball: {
      x: PITCH.centerX,
      y: PITCH.centerY,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      owner: null,
      receiver: null,
      lastTouchTeam: 0,
      lastKicker: null,
      spin: 0,
      trail: [],
      looseSeconds: 0,
    },
    score: [0, 0],
    elapsed: 0,
    matchLength: options.matchLength,
    difficulty: DIFFICULTIES[options.difficultyIndex],
    difficultyIndex: options.difficultyIndex,
    activePlayer: null,
    stamina: 100,
    staminaIdle: 0,
    charge: { active: false, power: 0, source: null },
    banner: null,
    confetti: [],
    crowdExcitement: 0.25,
    stats: {
      shots: [0, 0],
      onTarget: [0, 0],
      passes: [0, 0],
      tackles: [0, 0],
      possessionSeconds: [0, 0],
    },
    setPiece: null,
    phaseTimer: 0,
    lastScorer: null,
    kickoffTeam: 0,
    message: '',
    messageUntil: 0,
    time: 0,
    muted: false,
    shotMode: null,
  };
  resetForKickoff(state, 0);
  return state;
}

// Everyone back to formation, ball on the centre spot, the named team's
// striker standing over it ready to roll it to his partner.
export function resetForKickoff(state, kickoffTeam) {
  state.kickoffTeam = kickoffTeam;
  for (const player of state.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.facing = attackDirection(player.team) > 0 ? 0 : Math.PI;
    player.tackleCooldown = 0;
    player.stumble = 0;
    player.diveT = 0;
    player.celebrate = 0;
    player.targetX = player.homeX;
    player.targetY = player.homeY;
  }
  const ball = state.ball;
  ball.x = PITCH.centerX;
  ball.y = PITCH.centerY;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.receiver = null;
  ball.trail.length = 0;
  ball.looseSeconds = 0;

  const strikers = state.players.filter((p) => p.team === kickoffTeam && (p.role === 'LS' || p.role === 'RS'));
  const taker = strikers[0];
  taker.x = PITCH.centerX - attackDirection(kickoffTeam) * 16;
  taker.y = PITCH.centerY;
  ball.owner = taker;
  ball.lastTouchTeam = kickoffTeam;
  ball.lastKicker = taker;
  if (kickoffTeam === 0) state.activePlayer = taker;
}

export function clockText(state) {
  const fraction = Math.min(1, state.elapsed / state.matchLength);
  const totalSeconds = Math.floor(fraction * MATCH.displayMinutes * 60);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function clockMinute(state) {
  const fraction = Math.min(1, state.elapsed / state.matchLength);
  return Math.max(1, Math.ceil(fraction * MATCH.displayMinutes));
}

export function possessionPercent(state, teamIndex) {
  const total = state.stats.possessionSeconds[0] + state.stats.possessionSeconds[1];
  if (total <= 0) return 50;
  return Math.round((state.stats.possessionSeconds[teamIndex] / total) * 100);
}

export function showBanner(state, title, subtitle, teamIndex, seconds) {
  state.banner = { title, subtitle, team: teamIndex, until: state.time + seconds, startedAt: state.time };
}

export function showMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

export function teamPlayers(state, teamIndex) {
  return state.players.filter((p) => p.team === teamIndex);
}

export function nearestPlayer(state, teamIndex, x, y, excludeKeeper) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of state.players) {
    if (player.team !== teamIndex) continue;
    if (excludeKeeper && player.isKeeper) continue;
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}
