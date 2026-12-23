// Sunpetal Kart Carnival — circuit geometry.
// The whole race lives on one bright single-screen loop so a screenshot
// always shows the track, the pack and the HUD at the same time.

export const WORLD = { width: 1280, height: 800 };
export const TRACK_HALF = 74;          // half the asphalt width, in pixels
export const TOTAL_LAPS = 3;

// Control points for the Sunpetal loop: a long bottom straight for the
// start grid, a sweeping right-hander, a tight top hairpin, a left kink
// through the flower beds and a fast final bend back to the gantry.
const CONTROL = [
  [300, 640], [560, 668], [840, 660], [1060, 600],
  [1148, 470], [1085, 330], [920, 255], [760, 300],
  [640, 205], [470, 150], [300, 175], [175, 285],
  [150, 450], [195, 585],
];

// Small deterministic RNG so scenery and item rolls are stable per seed.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense samples along the centre line, each with tangent + normal.
export const SAMPLES = (() => {
  const pts = [];
  const n = CONTROL.length;
  const per = 46;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      pts.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0 });
    }
  }
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const a = pts[(i - 2 + m) % m], b = pts[(i + 2) % m];
    let dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    pts[i].tx = dx; pts[i].ty = dy;
    pts[i].nx = -dy; pts[i].ny = dx;
  }
  // Curvature estimate: how much the tangent turns over the next samples.
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 26) % m];
    const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.ty * b.ty));
    pts[i].curve = Math.acos(dot);
  }
  return pts;
})();

export const SAMPLE_COUNT = SAMPLES.length;
// The start/finish line sits mid-way along the bottom straight, so the
// whole two-column grid fits on the straight in front of the grandstand.
export const START_INDEX = 78;

export function sampleAt(index) {
  const m = SAMPLE_COUNT;
  return SAMPLES[((Math.round(index) % m) + m) % m];
}

export function pointAt(index, lateral = 0) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: Math.atan2(s.ty, s.tx) };
}

// Nearest centre-line sample near a hint index (karts move continuously,
// so a local window search is both fast and unambiguous at crossings).
export function nearestIndex(x, y, hint) {
  const m = SAMPLE_COUNT;
  let best = hint, bestD = Infinity;
  for (let off = -70; off <= 70; off++) {
    const i = (((hint + off) % m) + m) % m;
    const dx = SAMPLES[i].x - x, dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function globalNearest(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 2) {
    const dx = SAMPLES[i].x - x, dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return nearestIndex(x, y, best);
}

// Signed smallest difference between two sample indices on the loop.
export function indexDelta(from, to) {
  const m = SAMPLE_COUNT;
  let d = (to - from) % m;
  if (d > m / 2) d -= m;
  if (d < -m / 2) d += m;
  return d;
}

// ---- Scenery placement (seeded, kept clear of the asphalt) -------------
function scatter(rng, count, minClear, margin) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 60) {
    const x = margin + rng() * (WORLD.width - margin * 2);
    const y = margin + rng() * (WORLD.height - margin * 2);
    if (globalNearest(x, y).dist < TRACK_HALF + minClear) continue;
    if (out.some(p => Math.hypot(p.x - x, p.y - y) < 34)) continue;
    out.push({ x, y, r: 0.75 + rng() * 0.7, hue: rng() });
  }
  return out;
}

const sceneryRng = makeRng(20261223);
export const TREES = scatter(sceneryRng, 46, 26, 36);
export const FLOWERS = scatter(sceneryRng, 90, 8, 24);
export const ROCKS = scatter(sceneryRng, 16, 14, 40);

// Grandstand + festival tents sit outside the bottom straight.
export const GRANDSTAND = { x: 440, y: 734, w: 400, h: 50 };
export const TENTS = [
  { x: 120, y: 716, color: '#ff5d8f' },
  { x: 215, y: 730, color: '#ffb703' },
  { x: 980, y: 722, color: '#4cc9f0' },
  { x: 1085, y: 706, color: '#80ed99' },
  { x: 640, y: 420, color: '#ff8fab' },
  { x: 520, y: 470, color: '#ffd166' },
];
export const BALLOONS = [
  { x: 1120, y: 120, color: '#ef476f' },
  { x: 1180, y: 190, color: '#ffd166' },
  { x: 90, y: 110, color: '#06d6a0' },
  { x: 660, y: 90, color: '#118ab2' },
];
