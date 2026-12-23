// Pick-ups: floating item boxes, chevron boost pads and dropped bananas.
// Three items keep the HUD readable: TURBO (speed), SHIELD (protection)
// and BANANA (a slippery trap for whoever is behind you).
import { pointAt, sampleAt } from './track.js';

export const ITEM_DEFS = {
  turbo:  { label: 'TURBO',  icon: '»', color: '#ff8500', blurb: 'Rocket boost!' },
  shield: { label: 'SHIELD', icon: '◎', color: '#4cc9f0', blurb: 'Bubble guard!' },
  banana: { label: 'BANANA', icon: '☾', color: '#ffd60a', blurb: 'Slippery trap!' },
};
export const ITEM_KEYS = Object.keys(ITEM_DEFS);

// Two rows of boxes: one on the run to the hairpin, one before the
// final bend, so every lap offers a decision.
const BOX_ROWS = [
  { index: 150, lanes: [-42, 0, 42] },
  { index: 398, lanes: [-42, 0, 42] },
  { index: 548, lanes: [-30, 30] },
];

export function createItemBoxes() {
  const boxes = [];
  for (const row of BOX_ROWS) {
    for (const lane of row.lanes) {
      const p = pointAt(row.index, lane);
      boxes.push({ x: p.x, y: p.y, index: row.index, lane, active: true, respawn: 0, phase: boxes.length * 0.9 });
    }
  }
  return boxes;
}

// Boost pads sit on corner exits where a brave line pays off.
const PAD_SPOTS = [
  { index: 118, lane: 26 },
  { index: 318, lane: -30 },
  { index: 500, lane: 24 },
];

export function createBoostPads() {
  return PAD_SPOTS.map(spot => {
    const p = pointAt(spot.index, spot.lane);
    const s = sampleAt(spot.index);
    return { x: p.x, y: p.y, angle: Math.atan2(s.ty, s.tx), index: spot.index, lane: spot.lane, glow: 0 };
  });
}

export function rollItem(rng, rank) {
  // Leaders mostly get bananas; the back of the pack gets turbos.
  const r = rng();
  if (rank <= 2) return r < 0.55 ? 'banana' : (r < 0.85 ? 'shield' : 'turbo');
  if (rank >= 6) return r < 0.55 ? 'turbo' : (r < 0.8 ? 'shield' : 'banana');
  return ITEM_KEYS[Math.floor(r * 3) % 3];
}

// Returns a list of pickup events { kart, item } for sound/HUD feedback.
export function updateItems(state, dt, rng) {
  const events = [];
  for (const box of state.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.finished || kart.item || kart.itemRoll > 0) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 30) {
        box.active = false;
        box.respawn = 6;
        kart.itemRoll = 0.85;               // roulette spin before reveal
        kart.pendingItem = rollItem(rng, kart.rank);
        events.push({ type: 'pickup', kart });
        break;
      }
    }
  }
  for (const kart of state.karts) {
    if (kart.itemRoll > 0) {
      kart.itemRoll -= dt;
      if (kart.itemRoll <= 0 && kart.pendingItem) {
        kart.item = kart.pendingItem;
        kart.pendingItem = null;
        events.push({ type: 'itemReady', kart, item: kart.item });
      }
    }
  }
  for (const pad of state.pads) {
    pad.glow = Math.max(0, pad.glow - dt * 2);
    for (const kart of state.karts) {
      if (kart.finished) continue;
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 34 && kart.boostTime < 0.55) {
        kart.boostTime = Math.max(kart.boostTime, 0.85);
        pad.glow = 1;
        events.push({ type: 'pad', kart });
      }
    }
  }
  // Bananas: spin whoever touches one, unless their shield eats it.
  for (const peel of state.bananas) {
    peel.age += dt;
    if (peel.dead || peel.age < 0.7) continue;
    for (const kart of state.karts) {
      if (kart.finished || kart.spinTime > 0) continue;
      if (Math.hypot(kart.x - peel.x, kart.y - peel.y) < 24) {
        peel.dead = true;
        if (kart.shieldTime > 0) {
          kart.shieldTime = 0;
          events.push({ type: 'shieldBlock', kart });
        } else {
          kart.spinTime = 1.15;
          kart.spinDir = kart.id % 2 === 0 ? 1 : -1;
          kart.item = null;
          events.push({ type: 'spin', kart });
        }
        break;
      }
    }
  }
  state.bananas = state.bananas.filter(b => !b.dead);
  return events;
}

// Fire the held item. Returns an event describing what happened.
export function useItem(state, kart) {
  if (!kart.item || kart.spinTime > 0) return null;
  const item = kart.item;
  kart.item = null;
  if (item === 'turbo') {
    kart.boostTime = Math.max(kart.boostTime, 1.7);
  } else if (item === 'shield') {
    kart.shieldTime = 9;
  } else if (item === 'banana') {
    const back = kart.angle + Math.PI;
    state.bananas.push({
      x: kart.x + Math.cos(back) * 34,
      y: kart.y + Math.sin(back) * 34,
      age: 0, dead: false, owner: kart.id,
    });
  }
  return { type: 'use', kart, item };
}
