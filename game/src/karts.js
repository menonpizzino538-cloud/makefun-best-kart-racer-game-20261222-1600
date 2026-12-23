// Karts: roster, arcade physics and the AI drivers.
import {
  SAMPLE_COUNT, START_INDEX, TRACK_HALF,
  sampleAt, pointAt, nearestIndex, indexDelta,
} from './track.js';

export const RACERS = [
  { name: 'YOU',   driver: 'Pip',    body: '#ff3355', trim: '#ffd166', helmet: '#ffffff', isPlayer: true },
  { name: 'Mango', driver: 'Mango',  body: '#ffb703', trim: '#7f4f24', helmet: '#fb8500' },
  { name: 'Bubbles', driver: 'Bubbles', body: '#4cc9f0', trim: '#023047', helmet: '#caf0f8' },
  { name: 'Clover', driver: 'Clover', body: '#38b000', trim: '#ccff33', helmet: '#fefae0' },
  { name: 'Violet', driver: 'Violet', body: '#9d4edd', trim: '#ffea00', helmet: '#e0aaff' },
  { name: 'Peach', driver: 'Peach',  body: '#ff8fab', trim: '#ffffff', helmet: '#fff0f3' },
  { name: 'Bolt',  driver: 'Bolt',   body: '#4361ee', trim: '#f72585', helmet: '#b8f7ff' },
  { name: 'Cocoa', driver: 'Cocoa',  body: '#9c6644', trim: '#ffe6a7', helmet: '#ede0d4' },
];

let kartSeq = 0;

export function createKart(spec, gridSlot) {
  // Two columns on the bottom straight, player starting 4th so the first
  // corner is already a fight.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const idx = START_INDEX - 14 - row * 13;
  const lateral = col === 0 ? -34 : 34;
  const p = pointAt(idx, lateral);
  return {
    id: kartSeq++,
    name: spec.name, driver: spec.driver,
    body: spec.body, trim: spec.trim, helmet: spec.helmet,
    isPlayer: !!spec.isPlayer,
    x: p.x, y: p.y, angle: p.angle,
    speed: 0, steerVis: 0,
    sample: ((idx % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT,
    progress: idx - START_INDEX,   // samples past the start line (negative on grid)
    lap: 1, finished: false, finishTime: 0, rank: gridSlot + 1,
    item: null, itemRoll: 0,
    boostTime: 0, shieldTime: 0, spinTime: 0, spinDir: 1,
    offTrack: false, drift: 0,
    aiSkill: spec.isPlayer ? 1.0 : 0.9 + ((gridSlot * 37) % 10) / 55, // 0.90..1.06
    aiLine: [-38, 30, -18, 42, -46, 14, -28, 36][gridSlot % 8],
    aiWobble: gridSlot * 1.7,
    skid: [], particles: [],
    bestLap: 0, lapStart: 0, lastLap: 0,
  };
}

export function resetGrid(karts) {
  const order = [1, 2, 3, 0, 4, 5, 6, 7]; // player in slot 3 (4th on grid)
  karts.length = 0;
  kartSeq = 0;
  order.forEach((specIdx, slot) => karts.push(createKart(RACERS[specIdx], slot)));
  return karts;
}

const MAX_SPEED = 252;       // px/s on asphalt (~13s laps on this loop)
const BOOST_SPEED = 364;
const GRASS_SPEED = 118;
const ACCEL = 215;
const BRAKE = 300;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// One physics step. `input` = { throttle:-1..1, steer:-1..1 }.
export function stepKart(kart, input, dt, raceTime) {
  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += kart.spinDir * 11 * dt;
    kart.speed = Math.max(0, kart.speed - 420 * dt);
    input = { throttle: 0, steer: 0 };
  }
  const boosting = kart.boostTime > 0;
  if (boosting) kart.boostTime -= dt;
  if (kart.shieldTime > 0) kart.shieldTime -= dt;

  const near = nearestIndex(kart.x, kart.y, kart.sample);
  const delta = indexDelta(kart.sample, near.index);
  kart.sample = near.index;
  if (!kart.finished) kart.progress += delta;
  kart.offTrack = near.dist > TRACK_HALF - 6;

  let cap = kart.offTrack ? GRASS_SPEED : MAX_SPEED;
  if (boosting) cap = BOOST_SPEED;
  if (kart.isPlayer) cap *= 1.02;

  if (input.throttle > 0) {
    kart.speed += ACCEL * input.throttle * dt * (kart.speed < cap ? 1 : 0.15);
  } else if (input.throttle < 0) {
    kart.speed -= (kart.speed > 8 ? BRAKE : 130) * dt;
  }
  // Drag toward the surface cap; reverse is capped gently.
  if (kart.speed > cap) kart.speed = Math.max(cap, kart.speed - 300 * dt);
  kart.speed -= kart.speed * (kart.offTrack ? 0.55 : 0.16) * dt;
  kart.speed = Math.max(-95, Math.min(BOOST_SPEED + 30, kart.speed));

  const steerPower = 2.65 * Math.min(1, Math.abs(kart.speed) / 130 + 0.12);
  const dir = kart.speed < 0 ? -1 : 1;
  kart.angle += input.steer * steerPower * dir * dt;
  kart.steerVis += (input.steer - kart.steerVis) * Math.min(1, dt * 10);
  kart.drift = Math.abs(input.steer) > 0.7 && Math.abs(kart.speed) > 210 && !kart.offTrack
    ? Math.min(1, kart.drift + dt * 3) : Math.max(0, kart.drift - dt * 4);

  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  kart.x = Math.max(24, Math.min(1256, kart.x));
  kart.y = Math.max(24, Math.min(776, kart.y));

  // Skid marks while drifting or spinning.
  if ((kart.drift > 0.4 || kart.spinTime > 0) && Math.abs(kart.speed) > 60) {
    kart.skid.push({ x: kart.x, y: kart.y, a: kart.angle, life: 2.6 });
    if (kart.skid.length > 90) kart.skid.shift();
  }
  for (const s of kart.skid) s.life -= dt;
  kart.skid = kart.skid.filter(s => s.life > 0);

  // Exhaust / boost particles.
  if (boosting || (input.throttle > 0 && kart.speed > 40)) {
    const back = kart.angle + Math.PI;
    kart.particles.push({
      x: kart.x + Math.cos(back) * 20, y: kart.y + Math.sin(back) * 20,
      vx: Math.cos(back) * (boosting ? 190 : 55) + (Math.random() - 0.5) * 40,
      vy: Math.sin(back) * (boosting ? 190 : 55) + (Math.random() - 0.5) * 40,
      life: boosting ? 0.42 : 0.3, max: 0.42,
      color: boosting ? (Math.random() < 0.5 ? '#ff8500' : '#ffd166') : '#ffffff',
      size: boosting ? 7 + Math.random() * 6 : 3 + Math.random() * 3,
    });
  }
  for (const p of kart.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  kart.particles = kart.particles.filter(p => p.life > 0);
  void raceTime;
}

// AI: chase a point ahead on its own racing line, brake for curvature,
// and use held items when the moment looks right.
export function aiInput(kart, karts, raceTime, rng) {
  const lookAhead = 26 + Math.abs(kart.speed) * 0.11;
  const wobble = Math.sin(raceTime * 0.7 + kart.aiWobble) * 10;
  const target = pointAt(kart.sample + lookAhead, kart.aiLine + wobble);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(want - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  const curveAhead = sampleAt(kart.sample + 30).curve;
  let targetSpeed = (MAX_SPEED - curveAhead * 172) * kart.aiSkill;
  // Gentle rubber-banding keeps the pack in one screenshot-worthy bunch.
  const player = karts.find(k => k.isPlayer);
  if (player && !kart.finished) {
    const gap = (player.progress - kart.progress) / SAMPLE_COUNT;
    targetSpeed *= 1 + Math.max(-0.07, Math.min(0.09, gap * 0.22));
  }
  if (kart.boostTime > 0) targetSpeed = BOOST_SPEED;
  const throttle = kart.speed < targetSpeed ? 1 : (kart.speed > targetSpeed + 55 ? -0.7 : 0.25);

  // Item use: turbo on straights, shield when close behind someone,
  // banana dropped when a rival is right on the tail.
  let useItem = false;
  if (kart.item && kart.spinTime <= 0) {
    if (kart.item === 'turbo' && curveAhead < 0.35 && rng() < 0.03) useItem = true;
    if (kart.item === 'shield' && rng() < 0.012) useItem = true;
    if (kart.item === 'banana') {
      const tail = karts.some(o => o !== kart &&
        Math.hypot(o.x - kart.x, o.y - kart.y) < 95 && o.progress < kart.progress);
      if (tail && rng() < 0.06) useItem = true;
    }
  }
  return { throttle, steer, useItem };
}

// Soft kart-to-kart bumps: push apart, scrub a little speed.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 34;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const scrub = 0.985;
        a.speed *= scrub; b.speed *= scrub;
      }
    }
  }
}

export function standings(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function refreshRanks(karts) {
  standings(karts).forEach((k, i) => { k.rank = i + 1; });
}
