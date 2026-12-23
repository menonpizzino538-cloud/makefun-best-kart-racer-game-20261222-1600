// Sunpetal Kart Carnival — main loop, input and race state machine.
// One screen, eight karts, three laps. First across the line wins.
import { WORLD, SAMPLE_COUNT, START_INDEX, TOTAL_LAPS, makeRng, pointAt, sampleAt } from './track.js';
import { resetGrid, stepKart, aiInput, collideKarts, refreshRanks } from './karts.js';
import { createItemBoxes, createBoostPads, updateItems, useItem, ITEM_DEFS } from './items.js';
import { drawScene, fmtTime } from './render.js';
import { unlockAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const rng = makeRng(987654321);

const state = {
  mode: 'title',           // title | countdown | race | results
  paused: false,
  time: 0,                 // wall-clock-ish animation time
  raceTime: 0,
  countdown: 3.6,
  karts: [],
  boxes: createItemBoxes(),
  pads: createBoostPads(),
  bananas: [],
  confetti: [],
  flash: null,
  wrongWay: false,
  goFlashUntil: 0,
};

resetGrid(state.karts);
refreshRanks(state.karts);

const player = () => state.karts.find(k => k.isPlayer);

function flash(text, color = '#ffd166', secs = 1.6) {
  state.flash = { text, color, until: state.time + secs };
}

function resetRace() {
  resetGrid(state.karts);
  state.boxes = createItemBoxes();
  state.pads = createBoostPads();
  state.bananas = [];
  state.confetti = [];
  state.raceTime = 0;
  state.countdown = 3.6;
  state.paused = false;
  state.wrongWay = false;
  refreshRanks(state.karts);
}

function startRace() {
  unlockAudio();
  resetRace();
  state.mode = 'countdown';
  sfx.click();
}

// ---- Input ---------------------------------------------------------------
const keys = new Set();
let mouse = { x: 0, y: 0, down: false };

function canvasPos(evt) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - r.left) * (WORLD.width / r.width),
    y: (evt.clientY - r.top) * (WORLD.height / r.height),
  };
}

canvas.addEventListener('mousemove', evt => { mouse = { ...mouse, ...canvasPos(evt) }; });
canvas.addEventListener('mousedown', evt => {
  unlockAudio();
  mouse.down = true;
  const p = canvasPos(evt);
  if (state.mode === 'title' && Math.abs(p.x - 640) < 180 && Math.abs(p.y - 452) < 46) startRace();
  else if (state.mode === 'results' && Math.abs(p.x - 640) < 180 && Math.abs(p.y - 632) < 44) startRace();
});
window.addEventListener('mouseup', () => { mouse.down = false; });

window.addEventListener('keydown', evt => {
  const code = evt.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) evt.preventDefault();
  unlockAudio();
  if (evt.repeat) return;
  keys.add(code);
  if (code === 'Enter') {
    if (state.mode === 'title' || state.mode === 'results') startRace();
  } else if (code === 'KeyR') {
    if (state.mode !== 'title') startRace();
  } else if (code === 'KeyP' || code === 'Escape') {
    if (state.mode === 'race' || state.mode === 'countdown') state.paused = !state.paused;
  } else if (code === 'KeyM') {
    flash(toggleMute() ? 'SOUND OFF' : 'SOUND ON', '#caf0f8', 1);
  } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    if (state.mode === 'race' && !state.paused) firePlayerItem();
  }
});
window.addEventListener('keyup', evt => keys.delete(evt.code));

function firePlayerItem() {
  const ev = useItem(state, player());
  if (ev) announceItem(ev);
}

function announceItem(ev) {
  if (!ev.kart.isPlayer) return;
  const def = ITEM_DEFS[ev.item];
  flash(def.label + '!', def.color, 1.1);
  if (ev.item === 'turbo') sfx.turbo();
  else if (ev.item === 'shield') sfx.shield();
  else sfx.banana();
}

function playerInput() {
  let throttle = 0, steer = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) throttle += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) throttle -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
  // Mouse steering assist: hold the button and the kart drives toward
  // the pointer — handy for trackpads and one-handed play.
  if (mouse.down && state.mode === 'race' && throttle === 0 && steer === 0) {
    const p = player();
    const want = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    let diff = want - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, diff * 2.2));
    throttle = Math.abs(diff) > 2.4 ? -0.6 : 1;
  }
  return { throttle, steer };
}

// ---- Race logic ----------------------------------------------------------
let lastCountdownBeep = 4;

function updateRace(dt) {
  state.raceTime += dt;
  for (const kart of state.karts) {
    if (kart.finished) {
      // Winners cruise a victory lap on autopilot.
      const input = aiInput(kart, state.karts, state.raceTime, rng);
      stepKart(kart, { throttle: Math.min(input.throttle, 0.45), steer: input.steer }, dt, state.raceTime);
      continue;
    }
    if (kart.isPlayer && !state.demo) {
      stepKart(kart, playerInput(), dt, state.raceTime);
    } else {
      const input = aiInput(kart, state.karts, state.raceTime, rng);
      if (input.useItem) {
        const ev = useItem(state, kart);
        if (ev) announceItem(ev);
      }
      stepKart(kart, input, dt, state.raceTime);
    }
  }
  collideKarts(state.karts);

  for (const ev of updateItems(state, dt, rng)) {
    if (ev.type === 'pickup' && ev.kart.isPlayer) sfx.pickup();
    if (ev.type === 'itemReady' && ev.kart.isPlayer) {
      sfx.itemReady();
      flash(ITEM_DEFS[ev.item].label + ' ready — SPACE!', ITEM_DEFS[ev.item].color, 1.2);
    }
    if (ev.type === 'pad' && ev.kart.isPlayer) { sfx.turbo(); flash('BOOST PAD!', '#ff8500', 0.8); }
    if (ev.type === 'spin') {
      if (ev.kart.isPlayer) { sfx.spin(); flash('SLIPPED ON A BANANA!', '#ffd60a', 1.4); }
    }
    if (ev.type === 'shieldBlock' && ev.kart.isPlayer) {
      sfx.shieldBlock(); flash('SHIELD SAVED YOU!', '#4cc9f0', 1.2);
    }
  }

  // Laps and finishes from unwrapped centre-line progress.
  for (const kart of state.karts) {
    const lapNow = Math.floor(kart.progress / SAMPLE_COUNT) + 1;
    if (!kart.finished && lapNow > kart.lap) {
      const lapTime = state.raceTime - kart.lapStart;
      kart.lastLap = lapTime;
      if (kart.lap >= 1 && lapTime > 5 && (!kart.bestLap || lapTime < kart.bestLap)) {
        kart.bestLap = lapTime;
      }
      kart.lapStart = state.raceTime;
      kart.lap = lapNow;
      if (kart.isPlayer && lapNow <= TOTAL_LAPS) {
        sfx.lap();
        flash(lapNow === TOTAL_LAPS ? 'FINAL LAP!' : 'LAP ' + lapNow + ' — ' + fmtTime(lapTime),
          lapNow === TOTAL_LAPS ? '#ff5d8f' : '#80ed99', 1.8);
      }
    }
    if (!kart.finished && kart.progress >= TOTAL_LAPS * SAMPLE_COUNT) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
      kart.lap = TOTAL_LAPS;
      if (kart.isPlayer) {
        sfx.finish();
        finishRace();
      } else if (player().finished) {
        // keep collecting times behind the player
      }
    }
  }
  refreshRanks(state.karts);

  // Wrong-way detection: heading against the centre-line tangent.
  const p = player();
  const tangent = sampleAt(p.sample);
  const alignment = Math.cos(p.angle) * tangent.tx + Math.sin(p.angle) * tangent.ty;
  state.wrongWay = p.speed > 70 && state.raceTime > 2 && alignment < -0.45 && !p.offTrack;

  // If every AI finished but the player hasn't, still show results
  // once the player crosses; also end if player is last and done.
  if (state.mode === 'race' && state.karts.every(k => k.finished)) finishRace();
}

function finishRace() {
  if (state.mode === 'results') return;
  state.mode = 'results';
  // Karts still running get a projected time from their remaining
  // distance, so the results table never shows a field of DNFs.
  for (const kart of state.karts) {
    if (!kart.finished) {
      const remainingPx = Math.max(0, TOTAL_LAPS * SAMPLE_COUNT - kart.progress) * 4.2;
      kart.finishTime = state.raceTime + remainingPx / Math.max(150, kart.speed);
      kart.finished = true;
      kart.lap = TOTAL_LAPS;
    }
  }
  refreshRanks(state.karts);
  const colors = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#ff8fab', '#ffffff'];
  state.confetti = [];
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x: rng() * WORLD.width, y: -rng() * 500,
      vy: 90 + rng() * 130, vx: (rng() - 0.5) * 50,
      rot: rng() * Math.PI, vr: (rng() - 0.5) * 7,
      color: colors[Math.floor(rng() * colors.length)],
    });
  }
}

function update(dt) {
  state.time += dt;
  if (state.paused) return;
  if (state.mode === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after >= 1 && after <= 3) sfx.countBeep();
    if (state.countdown <= 0) {
      state.mode = 'race';
      state.raceTime = 0;
      for (const k of state.karts) k.lapStart = 0;
      sfx.goBeep();
      flash('GO!', '#80ed99', 0.9);
    }
    // Karts rev on the grid (particles only).
    for (const kart of state.karts) stepKart(kart, { throttle: 0, steer: 0 }, dt * 0.25, 0);
  } else if (state.mode === 'race') {
    updateRace(dt);
  } else if (state.mode === 'results') {
    // Keep the world alive behind the results panel.
    for (const kart of state.karts) {
      const input = aiInput(kart, state.karts, state.time, rng);
      stepKart(kart, { throttle: Math.min(input.throttle, 0.5), steer: input.steer }, dt, state.time);
    }
    collideKarts(state.karts);
    for (const p of state.confetti) {
      p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vr * dt;
      if (p.y > WORLD.height + 20) { p.y = -20; p.x = rng() * WORLD.width; }
    }
  }
}

// ---- Screenshot staging (real states of the game's own code) -------------
function stageShot(name) {
  resetRace();
  state.demo = true;   // player kart autopilots while staging a scene
  state.time = 12.4;
  if (name === 'start') {
    state.mode = 'title';
    // Give karts a touch of life on the grid.
    for (const k of state.karts) k.steerVis = (k.id % 3 - 1) * 0.3;
  } else if (name === 'race') {
    state.mode = 'race';
    state.raceTime = 19.42;
    // Pack streaming down the start straight on lap 2, player 3rd
    // with a turbo in hand, grandstand and gantry in frame.
    const spots = [
      { idx: 138, lane: -24 }, { idx: 121, lane: 28 }, { idx: 104, lane: -6 },
      { idx: 88, lane: 36 }, { idx: 71, lane: -38 }, { idx: 54, lane: 10 },
      { idx: 38, lane: -18 }, { idx: 22, lane: 32 },
    ];
    const byName = Object.fromEntries(state.karts.map(k => [k.name, k]));
    const grid = ['Mango', 'Clover', 'YOU', 'Violet', 'Bubbles', 'Peach', 'Bolt', 'Cocoa'];
    grid.forEach((name2, i) => {
      const kart = byName[name2];
      const p = pointAt(spots[i].idx, spots[i].lane);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
      kart.sample = spots[i].idx;
      kart.progress = SAMPLE_COUNT + spots[i].idx - START_INDEX;
      kart.lap = 2; kart.speed = 238; kart.bestLap = 13.48;
    });
    byName['YOU'].item = 'turbo';
    byName['Violet'].shieldTime = 6;
    flash('LAP 2 — 0:13.48', '#80ed99', 99);
    state.flash.until = state.time + 99;
    refreshRanks(state.karts);
    for (let i = 0; i < 26; i++) updateRace(1 / 60);
    state.raceTime = 19.42;
    state.flash.until = state.time + 99;
  } else if (name === 'item') {
    state.mode = 'race';
    state.raceTime = 32.87;
    const byName = Object.fromEntries(state.karts.map(k => [k.name, k]));
    // Player boosting out of the top hairpin, rivals close behind.
    const spots = {
      YOU: { idx: 322, lane: -18 }, Mango: { idx: 306, lane: 26 },
      Bubbles: { idx: 298, lane: -34 }, Clover: { idx: 338, lane: 30 },
      Violet: { idx: 288, lane: 8 }, Peach: { idx: 276, lane: -26 },
      Bolt: { idx: 352, lane: -8 }, Cocoa: { idx: 264, lane: 36 },
    };
    for (const [name2, spot] of Object.entries(spots)) {
      const kart = byName[name2];
      const p = pointAt(spot.idx, spot.lane);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
      kart.sample = spot.idx;
      kart.progress = SAMPLE_COUNT * 2 + spot.idx - START_INDEX;
      kart.lap = 3; kart.speed = 240; kart.bestLap = 12.92;
    }
    const you = byName['YOU'];
    you.boostTime = 1.4; you.speed = 348; you.item = 'banana';
    byName['Bubbles'].shieldTime = 7;
    byName['Mango'].item = 'shield';
    // A banana peel waiting near the edge of the racing line ahead.
    const peel = pointAt(350, 42);
    state.bananas.push({ x: peel.x, y: peel.y, age: 3, dead: false, owner: 1 });
    flash('FINAL LAP!', '#ff5d8f', 99);
    refreshRanks(state.karts);
    for (let i = 0; i < 16; i++) updateRace(1 / 60);
    state.raceTime = 32.87;
    you.boostTime = Math.max(you.boostTime, 1.1);
    you.item = 'banana';
    you.spinTime = 0;
    state.wrongWay = false;
    flash('FINAL LAP!', '#ff5d8f', 99);
    refreshRanks(state.karts);
  } else if (name === 'finish') {
    state.mode = 'race';
    state.raceTime = 39.54;
    const byName = Object.fromEntries(state.karts.map(k => [k.name, k]));
    const results = [
      ['YOU', 39.54], ['Mango', 40.81], ['Clover', 41.73], ['Bubbles', 42.47],
      ['Violet', 43.15], ['Bolt', 44.06], ['Peach', 44.89], ['Cocoa', 46.24],
    ];
    results.forEach(([name2, t], i) => {
      const kart = byName[name2];
      kart.finished = true;
      kart.finishTime = t;
      kart.lap = TOTAL_LAPS;
      kart.bestLap = name2 === 'YOU' ? 12.92 : 13.1 + i * 0.25;
      kart.progress = TOTAL_LAPS * SAMPLE_COUNT - i * 12;
      const p = pointAt(START_INDEX + 26 + i * 17, i % 2 ? 30 : -30);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle; kart.speed = 150;
    });
    state.raceTime = 39.54;
    finishRace();
    for (let i = 0; i < 50; i++) update(1 / 30);
  }
  refreshRanks(state.karts);
}

if (shotMode) stageShot(shotMode);

// Test/automation hook: harmless read-only snapshot of race state.
window.__kart = {
  get state() {
    const p = player();
    return {
      mode: state.mode,
      raceTime: state.raceTime,
      player: {
        x: p.x, y: p.y, speed: p.speed, angle: p.angle,
        lap: p.lap, rank: p.rank, progress: p.progress,
        item: p.item, finished: p.finished, offTrack: p.offTrack,
      },
      karts: state.karts.map(k => ({
        name: k.name, lap: k.lap, rank: k.rank,
        progress: k.progress, finished: k.finished,
      })),
    };
  },
  start: startRace,
  // Fixed-step simulation + autopilot, for automated play tests.
  step(seconds) {
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) update(1 / 60);
    return this.state;
  },
  setDemo(on) { state.demo = !!on; },
};

// ---- Main loop -----------------------------------------------------------
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (!shotMode) update(dt);
  else state.time += dt * 0.15;   // gentle idle animation in shot mode
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
