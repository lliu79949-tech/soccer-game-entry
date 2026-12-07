// teams.js — the two invented clubs of the derby: Ember City in crimson and
// gold, Tidewater in teal and white. Kits, shirt numbers, player names and
// the 2-3-2 formation both sides line up in all live here.

export const TEAM_EMBER = 0;
export const TEAM_TIDE = 1;

export const TEAMS = [
  {
    id: 'ember',
    name: 'Ember City',
    short: 'EMB',
    shirt: '#b91c2e',
    shirtDark: '#7e1220',
    trim: '#f2b33d',
    shorts: '#f5f1e6',
    socks: '#b91c2e',
    keeperShirt: '#d9e021',
    keeperShorts: '#1c1c22',
    sash: null,
    attacksRight: true,
  },
  {
    id: 'tide',
    name: 'Tidewater',
    short: 'TID',
    shirt: '#0e7c86',
    shirtDark: '#08525a',
    trim: '#e8f6f7',
    shorts: '#12263a',
    socks: '#0e7c86',
    keeperShirt: '#f2762e',
    keeperShorts: '#1c1c22',
    sash: '#e8f6f7',
    attacksRight: false,
  },
];

// Formation spots as fractions of the pitch: fx runs from a team's own goal
// line (0) to the goal it attacks (1), fy from the top touchline (0) down.
// Two centre-backs, a three-man midfield with wide runners, two strikers.
export const FORMATION = [
  { role: 'GK', number: 1, name: 'Nils Hart', fx: 0.025, fy: 0.5 },
  { role: 'LCB', number: 4, name: 'Dario Flint', fx: 0.15, fy: 0.34 },
  { role: 'RCB', number: 5, name: 'Tomas Rhee', fx: 0.15, fy: 0.66 },
  { role: 'LM', number: 7, name: 'Jaylen Brooks', fx: 0.37, fy: 0.15 },
  { role: 'CM', number: 8, name: 'Milo Anders', fx: 0.33, fy: 0.5 },
  { role: 'RM', number: 11, name: 'Finn Okafor', fx: 0.37, fy: 0.85 },
  { role: 'LS', number: 9, name: 'Marco Venn', fx: 0.53, fy: 0.38 },
  { role: 'RS', number: 10, name: 'Elias Rook', fx: 0.53, fy: 0.62 },
];

export const TIDE_NAMES = [
  'Soren Pike',
  'Hugo Maris',
  'Anton Vale',
  'Remy Solace',
  'Ivan Corso',
  'Theo Lindt',
  'Casimir Holt',
  'Felix Marrow',
];

// Skin and hair tones cycle through the squad so the two teams never look
// like sixteen copies of one man.
export const SKIN_TONES = ['#f2c79b', '#e0a878', '#c68642', '#8d5524', '#f7d7b5', '#a9713f'];
export const HAIR_COLORS = ['#2b2118', '#4a3220', '#14100c', '#7a5a34', '#3a3a3a', '#96613a'];

export function teamAttacksRight(teamIndex) {
  return TEAMS[teamIndex].attacksRight;
}

// The x of the goal a team defends, and of the goal it attacks.
export function ownGoalX(teamIndex, pitch) {
  return teamAttacksRight(teamIndex) ? pitch.left : pitch.right;
}

export function targetGoalX(teamIndex, pitch) {
  return teamAttacksRight(teamIndex) ? pitch.right : pitch.left;
}

export function attackDirection(teamIndex) {
  return teamAttacksRight(teamIndex) ? 1 : -1;
}
