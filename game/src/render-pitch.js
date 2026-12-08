// render-pitch.js — the stadium itself: striped mown grass with every
// marking, goals with nets, advertising boards, floodlights, and a crowd
// of thousands of little supporters who bounce when it matters.

import { VIEW, PITCH, GOAL, MARKINGS, makeSeededRandom, clamp } from './config.js';

let pitchLayer = null;
let crowdDots = null;

// Deliberately muted and dark: the crowd is a backdrop, and at thumbnail
// size bright dots compete with the players and the ball.
const CROWD_COLORS = [
  '#8e3a44', '#b3ac9c', '#b9832f', '#5e1a24', '#9c666e',
  '#2c6e78', '#aec4c7', '#15555e', '#678e94', '#1a2c3e',
  '#454e5c', '#8f8978', '#5c6572', '#2e3642',
];

function buildCrowdDots() {
  const random = makeSeededRandom(20261208);
  const dots = [];
  const bands = [
    { x0: 6, x1: VIEW.width - 6, y0: 60, y1: 96 }, // top stand
    { x0: 6, x1: VIEW.width - 6, y0: 662, y1: 692 }, // bottom stand
    { x0: 8, x1: 74, y0: 116, y1: 640 }, // behind the Ember goal
    { x0: VIEW.width - 74, x1: VIEW.width - 8, y0: 116, y1: 640 }, // behind the Tide goal
  ];
  for (const band of bands) {
    for (let y = band.y0; y < band.y1; y += 9) {
      for (let x = band.x0; x < band.x1; x += 9) {
        if (random() < 0.18) continue; // the odd empty seat
        // Home colours mass behind the left goal, away colours behind the right.
        let color;
        const roll = random();
        if (band.x1 <= 74 && roll < 0.55) color = CROWD_COLORS[Math.floor(random() * 5)];
        else if (band.x0 >= VIEW.width - 74 && roll < 0.55) color = CROWD_COLORS[5 + Math.floor(random() * 5)];
        else color = CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)];
        dots.push({
          x: x + random() * 5,
          y: y + random() * 5,
          r: 1.7 + random() * 1.0,
          color,
          phase: random() * Math.PI * 2,
        });
      }
    }
  }
  return dots;
}

export function drawStands(ctx, state) {
  // Stand concrete behind the crowd.
  const gradient = ctx.createLinearGradient(0, 54, 0, VIEW.height);
  gradient.addColorStop(0, '#232b3a');
  gradient.addColorStop(0.5, '#1a2130');
  gradient.addColorStop(1, '#141a26');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 54, VIEW.width, VIEW.height - 54);

  if (!crowdDots) crowdDots = buildCrowdDots();
  const excitement = state.crowdExcitement;
  const bounce = excitement * excitement * 3.4;
  for (const dot of crowdDots) {
    const lift = Math.abs(Math.sin(state.time * (3 + excitement * 5) + dot.phase)) * bounce;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - lift, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier shading: a dark wash plus row lines, so the dots read as seated
  // stands in shadow rather than scattered confetti. The pitch layer is
  // painted over the middle of this afterwards.
  ctx.fillStyle = 'rgba(6,10,18,0.30)';
  ctx.fillRect(0, 54, VIEW.width, VIEW.height - 54);
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (let y = 72; y < VIEW.height; y += 18) ctx.fillRect(0, y, VIEW.width, 2);

  drawStandBanners(ctx);
  drawFloodlightGlow(ctx);
}

function drawStandBanners(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home and away banners flank the centre, leaving room for the
  // match-message pill between them.
  banner(ctx, 138, 62, 292, 30, '#7e1220', '#f2b33d', 'EMBER CITY');
  banner(ctx, VIEW.width - 430, 62, 292, 30, '#08525a', '#e8f6f7', 'TIDEWATER');
  banner(ctx, VIEW.width / 2 - 180, 660, 360, 30, '#1c2434', '#e8e3d8', 'DERBY DAY');
  ctx.restore();
}

function banner(ctx, x, y, w, h, bg, fg, text) {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + 2, y + 2, w - 4, h / 2 - 2);
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.fillRect(x + 2, y + h - 6, w - 4, 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '900 20px Arial, Helvetica, sans-serif';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
}

const BOARD_TEXTS = ['EMBER COLA', 'TIDE BANK', 'KICKOFF FM', 'NORTH STAND', 'DERBY DAY', 'HARBOUR AIR'];

// Drawn after the pitch layer, whose grass apron would otherwise paint
// over the boards along the touchlines.
export function drawAdvertisingBoards(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 11px Arial, Helvetica, sans-serif';
  const boardW = 174;
  for (let i = 0; i < 6; i += 1) {
    const x = PITCH.left + i * boardW;
    board(ctx, x, PITCH.top - 14, boardW - 4, 13, i);
    board(ctx, x, PITCH.bottom + 1, boardW - 4, 13, i + 3);
  }
  ctx.restore();
}

function board(ctx, x, y, w, h, index) {
  const colors = ['#e8a81f', '#0d7280', '#e8e3d8', '#a81628', '#12263a', '#e8f6f7'];
  const texts = ['#1c1c22', '#ffffff', '#1c1c22', '#ffffff', '#f2b33d', '#08525a'];
  ctx.fillStyle = colors[index % colors.length];
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillStyle = texts[index % texts.length];
  ctx.fillText(BOARD_TEXTS[index % BOARD_TEXTS.length], x + w / 2, y + h / 2 + 0.5);
}

function drawFloodlightGlow(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of [[70, 70], [VIEW.width - 70, 70], [70, 680], [VIEW.width - 70, 680]]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 210);
    glow.addColorStop(0, 'rgba(255,246,214,0.15)');
    glow.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 210, y - 210, 420, 420);
    // The lamp bank itself.
    ctx.fillStyle = 'rgba(255,246,214,0.85)';
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        ctx.beginPath();
        ctx.arc(x - 12 + c * 8, y - 4 + r * 8, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

// The grass and markings never change, so they are painted once onto an
// off-screen canvas and blitted each frame.
export function drawPitch(ctx) {
  if (!pitchLayer) pitchLayer = paintPitchLayer();
  ctx.drawImage(pitchLayer, 0, 0);
}

function paintPitchLayer() {
  const layer = document.createElement('canvas');
  layer.width = VIEW.width;
  layer.height = VIEW.height;
  const ctx = layer.getContext('2d');
  const random = makeSeededRandom(112358);

  // Apron of darker grass between the lines and the boards: a dark frame
  // that sets the bright playing surface off from the stands.
  ctx.fillStyle = '#245a2c';
  ctx.fillRect(PITCH.left - 40, PITCH.top - 14, PITCH.width + 80, PITCH.height + 28);

  // Mow stripes running across the pitch.
  const stripes = 12;
  const stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#449c4d' : '#33803d';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }

  // Cross bands over the stripes give the classic chequered mow, and the
  // light/dark rhythm makes player movement easy to read.
  const bandH = PITCH.height / 6;
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,220,0.045)' : 'rgba(0,40,0,0.075)';
    ctx.fillRect(PITCH.left, PITCH.top + i * bandH, PITCH.width, bandH + 1);
  }

  // A soft sheen down the middle, as if under lights.
  const sheen = ctx.createRadialGradient(
    PITCH.centerX, PITCH.centerY, 80, PITCH.centerX, PITCH.centerY, 720,
  );
  sheen.addColorStop(0, 'rgba(255,255,230,0.13)');
  sheen.addColorStop(0.62, 'rgba(255,255,230,0)');
  sheen.addColorStop(1, 'rgba(0,30,0,0.24)');
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

  // Grass speckle so the surface is not flat colour.
  for (let i = 0; i < 3400; i += 1) {
    const x = PITCH.left + random() * PITCH.width;
    const y = PITCH.top + random() * PITCH.height;
    ctx.fillStyle = random() < 0.5 ? 'rgba(0,60,10,0.09)' : 'rgba(190,255,170,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Worn patches in the goalmouths and centre.
  for (const [x, y, r] of [
    [PITCH.left + 40, PITCH.centerY, 74],
    [PITCH.right - 40, PITCH.centerY, 74],
    [PITCH.centerX, PITCH.centerY, 60],
  ]) {
    const worn = ctx.createRadialGradient(x, y, 4, x, y, r);
    worn.addColorStop(0, 'rgba(150,130,80,0.20)');
    worn.addColorStop(1, 'rgba(150,130,80,0)');
    ctx.fillStyle = worn;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMarkings(ctx);
  return layer;
}

function drawMarkings(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.96)';
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 2;
  ctx.shadowOffsetY = 1;

  // Boundary and halfway line.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  line(ctx, PITCH.centerX, PITCH.top, PITCH.centerX, PITCH.bottom);

  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, MARKINGS.centerCircle, 0, Math.PI * 2);
  ctx.stroke();
  spot(ctx, PITCH.centerX, PITCH.centerY, 4);

  for (const side of [-1, 1]) {
    const goalLineX = side < 0 ? PITCH.left : PITCH.right;
    const inward = -side;
    // Penalty box and six-yard box.
    ctx.strokeRect(
      Math.min(goalLineX, goalLineX + inward * MARKINGS.boxDepth),
      PITCH.centerY - MARKINGS.boxHalfHeight,
      MARKINGS.boxDepth,
      MARKINGS.boxHalfHeight * 2,
    );
    ctx.strokeRect(
      Math.min(goalLineX, goalLineX + inward * MARKINGS.sixDepth),
      PITCH.centerY - MARKINGS.sixHalfHeight,
      MARKINGS.sixDepth,
      MARKINGS.sixHalfHeight * 2,
    );
    spot(ctx, goalLineX + inward * MARKINGS.penaltySpot, PITCH.centerY, 4);
    // The arc outside the box.
    ctx.beginPath();
    const arcCenterX = goalLineX + inward * MARKINGS.penaltySpot;
    const start = side < 0 ? -0.92 : Math.PI - 0.92;
    const end = side < 0 ? 0.92 : Math.PI + 0.92;
    ctx.arc(arcCenterX, PITCH.centerY, 76, start, end, side > 0);
    ctx.stroke();
  }

  // Corner arcs.
  for (const [cx, cy, start] of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, MARKINGS.cornerArc, start, start + Math.PI / 2);
    ctx.stroke();
  }
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function spot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Goal frames and nets. The net box is drawn before the players so a ball
// in the net sits inside it; the white posts are redrawn afterwards.
export function drawGoalNets(ctx) {
  for (const side of [-1, 1]) {
    const lineX = side < 0 ? PITCH.left : PITCH.right;
    const backX = lineX + side * GOAL.depth;
    const inset = 12;
    ctx.save();
    // Net shadow on the grass.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(lineX, GOAL.topY);
    ctx.lineTo(backX, GOAL.topY + inset);
    ctx.lineTo(backX, GOAL.bottomY - inset);
    ctx.lineTo(lineX, GOAL.bottomY);
    ctx.closePath();
    ctx.fill();
    // Net mesh: two families of diagonal threads, clipped to the box.
    ctx.clip();
    ctx.fillStyle = 'rgba(240,248,255,0.17)';
    ctx.fillRect(Math.min(lineX, backX), GOAL.topY, GOAL.depth, GOAL.halfMouth * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 1;
    const minX = Math.min(lineX, backX);
    for (let d = -GOAL.halfMouth * 2; d < GOAL.depth + GOAL.halfMouth * 2; d += 9) {
      line(ctx, minX + d, GOAL.topY, minX + d + GOAL.halfMouth, GOAL.bottomY);
      line(ctx, minX + d, GOAL.bottomY, minX + d + GOAL.halfMouth, GOAL.topY);
    }
    ctx.restore();
    // Back frame.
    ctx.save();
    ctx.strokeStyle = 'rgba(230,238,245,0.85)';
    ctx.lineWidth = 3;
    line(ctx, backX, GOAL.topY + inset, backX, GOAL.bottomY - inset);
    line(ctx, lineX, GOAL.topY, backX, GOAL.topY + inset);
    line(ctx, lineX, GOAL.bottomY, backX, GOAL.bottomY - inset);
    ctx.restore();
  }
}

export function drawGoalPosts(ctx) {
  ctx.save();
  for (const side of [-1, 1]) {
    const lineX = side < 0 ? PITCH.left : PITCH.right;
    // Crossbar shadow line across the mouth, then the posts themselves.
    ctx.strokeStyle = 'rgba(255,255,255,0.97)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    line(ctx, lineX, GOAL.topY, lineX, GOAL.bottomY);
    for (const postY of [GOAL.topY, GOAL.bottomY]) {
      const post = ctx.createRadialGradient(lineX - 2, postY - 2, 1, lineX, postY, 7);
      post.addColorStop(0, '#ffffff');
      post.addColorStop(1, '#b9c4ce');
      ctx.fillStyle = post;
      ctx.beginPath();
      ctx.arc(lineX, postY, GOAL.postRadius + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,30,40,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = clamp(r, 0, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
