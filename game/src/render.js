// All drawing for Sunpetal Kart Carnival. Pure Canvas 2D paths —
// no images, no fonts beyond the system stack, no network anything.
import {
  WORLD, SAMPLES, SAMPLE_COUNT, TRACK_HALF, START_INDEX, TOTAL_LAPS,
  TREES, FLOWERS, ROCKS, GRANDSTAND, TENTS, BALLOONS, pointAt,
} from './track.js';
import { ITEM_DEFS } from './items.js';
import { standings } from './karts.js';

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ':' + s.toFixed(2).padStart(5, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(12,24,48,0.78)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function outlinedText(ctx, str, x, y, size, fill, align = 'center') {
  ctx.font = '900 ' + size + 'px ' + FONT;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20,30,60,0.9)';
  ctx.lineWidth = Math.max(4, size / 7);
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

// ---- Static scenery (pre-rendered once to an offscreen canvas) ---------
let sceneryCanvas = null;

function traceLoop(ctx, offset) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = SAMPLES[i % SAMPLE_COUNT];
    const x = s.x + s.nx * offset, y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawTree(ctx, t) {
  const r = 17 * t.r;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(t.x + 5, t.y + 7, r, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7f4f24';
  ctx.fillRect(t.x - 3, t.y, 6, 10 * t.r);
  const greens = ['#1b4332', '#2d6a4f', '#40916c', '#52b788'];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + t.hue * 3;
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath();
    ctx.arc(t.x + Math.cos(a) * r * 0.38, t.y - 6 + Math.sin(a) * r * 0.3, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#74c69d';
  ctx.beginPath(); ctx.arc(t.x - r * 0.25, t.y - r * 0.55, r * 0.3, 0, Math.PI * 2); ctx.fill();
  // A few blossom dots make the park feel like a festival.
  ctx.fillStyle = t.hue > 0.5 ? '#ffb7c5' : '#ffe5ec';
  for (let i = 0; i < 5; i++) {
    const a = t.hue * 9 + i * 2.4;
    ctx.beginPath();
    ctx.arc(t.x + Math.cos(a) * r * 0.7, t.y - 6 + Math.sin(a) * r * 0.55, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function buildScenery() {
  const c = document.createElement('canvas');
  c.width = WORLD.width; c.height = WORLD.height;
  const ctx = c.getContext('2d');

  // Mown grass stripes.
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  grad.addColorStop(0, '#7ac74f');
  grad.addColorStop(1, '#57a639');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = -WORLD.height; x < WORLD.width; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, WORLD.height); ctx.lineTo(x + 48, WORLD.height);
    ctx.lineTo(x + 48 + WORLD.height * 0.35, 0); ctx.lineTo(x + WORLD.height * 0.35, 0);
    ctx.closePath(); ctx.fill();
  }

  // Flower beds and rocks under everything else.
  for (const f of FLOWERS) {
    const cols = ['#ff5d8f', '#ffd166', '#ffffff', '#c77dff', '#ff9770'];
    ctx.fillStyle = cols[Math.floor(f.hue * cols.length) % cols.length];
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(f.x + (i % 2) * 7 - 3, f.y + Math.floor(i / 2) * 7 - 3, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(f.x, f.y, 2, 0, Math.PI * 2); ctx.fill();
  }
  for (const r of ROCKS) {
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath(); ctx.ellipse(r.x, r.y, 9 * r.r, 6.5 * r.r, r.hue * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ced4da';
    ctx.beginPath(); ctx.ellipse(r.x - 2, r.y - 2, 5.5 * r.r, 3.6 * r.r, r.hue * 3, 0, Math.PI * 2); ctx.fill();
  }

  // Track: dark apron, red/white kerbs, asphalt, edge lines, centre dashes.
  ctx.lineJoin = 'round';
  traceLoop(ctx, 0);
  ctx.strokeStyle = '#3a7d2c'; ctx.lineWidth = TRACK_HALF * 2 + 30; ctx.stroke();
  // Kerbs as alternating dashes along both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < SAMPLE_COUNT; i += 8) {
      const a = SAMPLES[i], b = SAMPLES[(i + 8) % SAMPLE_COUNT];
      const off = side * (TRACK_HALF + 5);
      ctx.strokeStyle = (Math.floor(i / 8) % 2 === 0) ? '#e63946' : '#f8f9fa';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * off, a.y + a.ny * off);
      ctx.lineTo(b.x + b.nx * off, b.y + b.ny * off);
      ctx.stroke();
    }
  }
  traceLoop(ctx, 0);
  ctx.strokeStyle = '#4a4e69'; ctx.lineWidth = TRACK_HALF * 2; ctx.stroke();
  traceLoop(ctx, 0);
  ctx.strokeStyle = '#565b7a'; ctx.lineWidth = TRACK_HALF * 2 - 16; ctx.stroke();
  for (const side of [-1, 1]) {
    traceLoop(ctx, side * (TRACK_HALF - 7));
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3.5; ctx.stroke();
  }
  ctx.setLineDash([26, 30]);
  traceLoop(ctx, 0);
  ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 5; ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish chequer band across the bottom straight.
  const s0 = SAMPLES[START_INDEX];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cell = 13;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 12; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#212529' : '#f8f9fa';
      ctx.fillRect(-cell + row * cell, -TRACK_HALF + 4 + col * ((TRACK_HALF * 2 - 8) / 12),
        cell, (TRACK_HALF * 2 - 8) / 12);
    }
  }
  ctx.restore();

  // Grandstand with a dotted crowd and a striped roof.
  const g = GRANDSTAND;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRect(ctx, g.x + 6, g.y + 8, g.w, g.h, 10); ctx.fill();
  roundRect(ctx, g.x, g.y, g.w, g.h, 10);
  ctx.fillStyle = '#e9ecef'; ctx.fill();
  const crowd = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#ff8fab', '#ffffff'];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 340; i++) {
    ctx.fillStyle = crowd[Math.floor(rnd() * crowd.length)];
    ctx.beginPath();
    ctx.arc(g.x + 12 + rnd() * (g.w - 24), g.y + 16 + rnd() * (g.h - 24), 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#e63946' : '#f8f9fa';
    ctx.fillRect(g.x + i * (g.w / 12), g.y - 12, g.w / 12, 13);
  }
  text(ctx, 'SUNPETAL GRANDSTAND', g.x + g.w / 2, g.y + g.h - 9, 12, 'rgba(23,58,31,0.85)', 'center', 900);

  // Festival tents.
  for (const t of TENTS) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(t.x + 4, t.y + 14, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : t.color;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y - 30);
      ctx.lineTo(t.x - 34 + i * 11.4, t.y + 14);
      ctx.lineTo(t.x - 34 + (i + 1) * 11.4, t.y + 14);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#343a40';
    ctx.fillRect(t.x - 1.5, t.y - 44, 3, 16);
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.moveTo(t.x + 1, t.y - 44); ctx.lineTo(t.x + 17, t.y - 39); ctx.lineTo(t.x + 1, t.y - 34);
    ctx.closePath(); ctx.fill();
  }

  for (const t of TREES) drawTree(ctx, t);

  // Pond in the infield with a little wooden bridge of stepping stones.
  ctx.fillStyle = '#48cae4';
  ctx.beginPath(); ctx.ellipse(760, 470, 86, 46, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#90e0ef';
  ctx.beginPath(); ctx.ellipse(735, 455, 52, 26, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(705 + i * 22, 462 + Math.sin(i * 1.8) * 12, 9, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'DUCK POND', 760, 528, 13, 'rgba(10,60,40,0.75)', 'center', 800);

  return c;
}

// ---- Dynamic pieces ------------------------------------------------------
function drawGantry(ctx, time) {
  const a = pointAt(START_INDEX, -TRACK_HALF - 16);
  const b = pointAt(START_INDEX, TRACK_HALF + 16);
  const start = pointAt(START_INDEX, 0);
  ctx.strokeStyle = '#343a40';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, start.y - 62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, start.y - 62); ctx.stroke();
  const midX = start.x, topY = start.y - 104;
  panel(ctx, midX - 150, topY, 300, 40, 'rgba(230,57,70,0.94)');
  text(ctx, '★ SUNPETAL GRAND PRIX ★', midX, topY + 21, 20, '#ffffff', 'center', 900);
  // Bunting flags fluttering under the banner.
  const cols = ['#ffd166', '#06d6a0', '#4cc9f0', '#ff8fab', '#ffffff'];
  for (let i = 0; i < 11; i++) {
    const fx = midX - 140 + i * 28;
    const fy = topY + 42 + Math.sin(time * 3 + i) * 2.5;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.moveTo(fx, fy); ctx.lineTo(fx + 20, fy); ctx.lineTo(fx + 10, fy + 17);
    ctx.closePath(); ctx.fill();
  }
}

function drawBalloons(ctx, time) {
  for (const b of BALLOONS) {
    const bob = Math.sin(time * 0.8 + b.x) * 6;
    ctx.strokeStyle = 'rgba(40,40,40,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(b.x, b.y + bob + 34); ctx.lineTo(b.x, b.y + bob + 58); ctx.stroke();
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.ellipse(b.x, b.y + bob, 27, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(b.x - 9, b.y + bob - 12, 8, 13, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(b.x - 7, b.y + bob + 56, 14, 10);
  }
}

function drawBoostPads(ctx, pads, time) {
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6 + pad.index) * 0.25 + pad.glow;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(255,133,0,' + Math.min(1, pulse - i * 0.18) + ')';
      ctx.beginPath();
      const x = -22 + i * 17;
      ctx.moveTo(x, -26); ctx.lineTo(x + 15, 0); ctx.lineTo(x, 26);
      ctx.lineTo(x + 8, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, boxes, time) {
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3.2 + box.phase) * 4;
    const spin = Math.sin(time * 2.4 + box.phase) * 0.22;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(spin);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, -15, 12 - bob, 32, 9, 5); ctx.fill();
    const grad = ctx.createLinearGradient(-17, -17, 17, 17);
    grad.addColorStop(0, '#ffe45e');
    grad.addColorStop(0.55, '#ffb703');
    grad.addColorStop(1, '#fb8500');
    roundRect(ctx, -17, -17, 34, 34, 8);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(146,64,14,0.65)'; ctx.lineWidth = 2;
    roundRect(ctx, -11, -11, 22, 22, 5); ctx.stroke();
    text(ctx, '?', 0, 1, 25, '#ffffff', 'center', 900);
    ctx.restore();
  }
}

function drawBananas(ctx, bananas) {
  for (const peel of bananas) {
    ctx.save();
    ctx.translate(peel.x, peel.y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(2, 5, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd60a';
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(i * 0.85);
      ctx.beginPath();
      ctx.ellipse(0, -9, 5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#e0a800';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time) {
  // Skid marks first, under the kart.
  ctx.strokeStyle = 'rgba(20,20,30,0.4)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of kart.skid) {
    ctx.globalAlpha = Math.min(0.5, s.life * 0.25);
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.a) * 8, s.y - Math.sin(s.a) * 8);
    ctx.lineTo(s.x + Math.cos(s.a) * 8, s.y + Math.sin(s.a) * 8);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Particles (exhaust puffs and boost flames).
  for (const p of kart.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(3, 6, 24, 14, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);

  // Wheels with steering on the front pair.
  ctx.fillStyle = '#17181c';
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer);
    roundRect(ctx, -8, -4.5, 16, 9, 4); ctx.fill();
    ctx.fillStyle = '#e9ecef';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17181c';
    ctx.restore();
  };
  wheel(14, -15, kart.steerVis * 0.45);
  wheel(14, 15, kart.steerVis * 0.45);
  wheel(-14, -16, 0);
  wheel(-14, 16, 0);

  // Body: rounded nose, side pods, seat, rear spoiler.
  ctx.fillStyle = kart.body;
  roundRect(ctx, -19, -14, 40, 28, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = kart.trim;
  roundRect(ctx, 8, -9, 15, 18, 7); ctx.fill();            // nose cone
  roundRect(ctx, -19, -16, 9, 32, 4); ctx.fill();          // spoiler
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(15, 0, 6.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(kart.rank), 15, 0.5, 10, '#212529', 'center', 900);
  // Seat + driver torso + helmet.
  ctx.fillStyle = '#2b2d42';
  roundRect(ctx, -12, -9, 15, 18, 6); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-3, 0, 8, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(1, 0, 7.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(1, 0, 7.6, -0.7, 0.7); ctx.lineTo(1, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#caf0f8';
  roundRect(ctx, 4.5, -5, 4.5, 10, 2); ctx.fill();         // visor
  ctx.restore();

  // Shield bubble.
  if (kart.shieldTime > 0) {
    const pulse = 30 + Math.sin(time * 7 + kart.id) * 2.5;
    ctx.fillStyle = 'rgba(76,201,240,0.22)';
    ctx.strokeStyle = 'rgba(144,224,239,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(kart.x - 11, kart.y - 13, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Spin stars.
  if (kart.spinTime > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.1;
      text(ctx, '★', kart.x + Math.cos(a) * 18, kart.y - 22 + Math.sin(a) * 5, 15, '#ffd60a', 'center', 900);
    }
  }
  // Name tag + player marker.
  if (kart.isPlayer) {
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ff3355';
    ctx.beginPath();
    ctx.moveTo(kart.x - 9, kart.y - 40 + bob);
    ctx.lineTo(kart.x + 9, kart.y - 40 + bob);
    ctx.lineTo(kart.x, kart.y - 27 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.font = '800 12px ' + FONT;
  const label = kart.isPlayer ? 'YOU' : kart.name;
  const w = ctx.measureText(label).width + 12;
  roundRect(ctx, kart.x - w / 2, kart.y + 20, w, 17, 8);
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,51,85,0.92)' : 'rgba(12,24,48,0.72)';
  ctx.fill();
  text(ctx, label, kart.x, kart.y + 29, 12, '#fff', 'center', 800);
}

// ---- HUD -----------------------------------------------------------------
function drawHud(ctx, state) {
  const player = state.karts.find(k => k.isPlayer);
  // Top-left: position + lap.
  panel(ctx, 16, 14, 212, 92);
  const suffix = ['st', 'nd', 'rd'][player.rank - 1] || 'th';
  outlinedText(ctx, player.rank + suffix, 66, 52, 46, '#ffd166');
  text(ctx, 'LAP ' + Math.min(player.lap, TOTAL_LAPS) + ' / ' + TOTAL_LAPS, 150, 40, 21, '#fff', 'center', 900);
  text(ctx, 'TIME ' + fmtTime(state.raceTime), 150, 68, 16, '#caf0f8', 'center', 800);
  if (player.bestLap > 0) text(ctx, 'BEST ' + fmtTime(player.bestLap), 150, 89, 13, '#a7f3d0', 'center', 700);

  // Top-right: standings.
  const order = standings(state.karts);
  panel(ctx, WORLD.width - 196, 14, 180, 34 + order.length * 24);
  text(ctx, 'STANDINGS', WORLD.width - 106, 33, 15, '#ffd166', 'center', 900);
  order.forEach((k, i) => {
    const y = 58 + i * 24;
    if (k.isPlayer) {
      roundRect(ctx, WORLD.width - 188, y - 11, 164, 22, 7);
      ctx.fillStyle = 'rgba(255,51,85,0.85)'; ctx.fill();
    }
    ctx.fillStyle = k.body;
    ctx.beginPath(); ctx.arc(WORLD.width - 172, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, (i + 1) + '. ' + (k.isPlayer ? 'YOU' : k.name), WORLD.width - 158, y, 15, '#fff', 'left', 800);
    const tag = k.finished ? fmtTime(k.finishTime) : 'L' + Math.min(k.lap, TOTAL_LAPS);
    text(ctx, tag, WORLD.width - 28, y, 13, '#caf0f8', 'right', 700);
  });

  // Bottom-left: item slot.
  panel(ctx, 16, WORLD.height - 104, 212, 90);
  text(ctx, 'ITEM  [SPACE]', 122, WORLD.height - 88, 14, '#ffd166', 'center', 900);
  roundRect(ctx, 78, WORLD.height - 74, 88, 52, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
  if (player.itemRoll > 0) {
    const keys = Object.keys(ITEM_DEFS);
    const def = ITEM_DEFS[keys[Math.floor(state.time * 14) % keys.length]];
    text(ctx, def.icon, 122, WORLD.height - 48, 34, def.color, 'center', 900);
  } else if (player.item) {
    const def = ITEM_DEFS[player.item];
    text(ctx, def.icon, 122, WORLD.height - 56, 32, def.color, 'center', 900);
    text(ctx, def.label, 122, WORLD.height - 32, 14, '#fff', 'center', 900);
  } else {
    text(ctx, '— empty —', 122, WORLD.height - 47, 15, 'rgba(255,255,255,0.65)', 'center', 700);
  }

  // Bottom-right: speedometer + minimap.
  panel(ctx, WORLD.width - 228, WORLD.height - 104, 212, 90);
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  outlinedText(ctx, String(kmh), WORLD.width - 160, WORLD.height - 62, 40, player.boostTime > 0 ? '#ff8500' : '#ffffff');
  text(ctx, 'km/h', WORLD.width - 160, WORLD.height - 32, 14, '#caf0f8', 'center', 800);
  // Minimap: loop outline with coloured dots.
  const mx = WORLD.width - 96, my = WORLD.height - 96, mw = 74, mh = 74;
  ctx.save();
  ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i += 6) {
    const s = SAMPLES[i % SAMPLE_COUNT];
    const x = mx + (s.x / WORLD.width) * mw;
    const y = my + (s.y / WORLD.height) * mh;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.isPlayer ? '#ff3355' : k.body;
    ctx.beginPath();
    ctx.arc(mx + (k.x / WORLD.width) * mw, my + (k.y / WORLD.height) * mh, k.isPlayer ? 4.5 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.restore();

  // Centre flash message (lap calls, item names, warnings).
  if (state.flash && state.flash.until > state.time) {
    const left = state.flash.until - state.time;
    ctx.globalAlpha = Math.min(1, left * 2.5);
    outlinedText(ctx, state.flash.text, WORLD.width / 2, 118, 40, state.flash.color || '#ffd166');
    ctx.globalAlpha = 1;
  }
  // Wrong-way warning.
  if (state.wrongWay) {
    outlinedText(ctx, '⚠ WRONG WAY!', WORLD.width / 2, 168, 34, '#ff5d5d');
  }
}

function drawTitle(ctx, state) {
  // Dim the edges, keep the grid visible in the middle.
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  grad.addColorStop(0, 'rgba(10,20,50,0.62)');
  grad.addColorStop(0.45, 'rgba(10,20,50,0.12)');
  grad.addColorStop(1, 'rgba(10,20,50,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  outlinedText(ctx, 'SUNPETAL', WORLD.width / 2, 92, 84, '#ffd166');
  outlinedText(ctx, 'KART CARNIVAL', WORLD.width / 2, 168, 84, '#ff5d8f');
  outlinedText(ctx, '8 karts · 3 laps · items, boost pads & banana peels', WORLD.width / 2, 224, 25, '#ffffff');

  panel(ctx, WORLD.width / 2 - 330, 262, 660, 118, 'rgba(12,24,48,0.82)');
  text(ctx, 'Drive:  W A S D  or  Arrow Keys        Use item:  SPACE', WORLD.width / 2, 292, 21, '#fff', 'center', 800);
  text(ctx, 'Pause: P      Restart: R      Sound: M      Mouse: click buttons', WORLD.width / 2, 324, 19, '#caf0f8', 'center', 700);
  text(ctx, 'Grab a ? box for TURBO, SHIELD or BANANA. Hit orange pads to fly!', WORLD.width / 2, 354, 19, '#ffe5a7', 'center', 700);

  // Big pulsing start button (also clickable).
  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save();
  ctx.translate(WORLD.width / 2, 452);
  ctx.scale(pulse, pulse);
  roundRect(ctx, -170, -38, 340, 76, 20);
  const bg = ctx.createLinearGradient(0, -38, 0, 38);
  bg.addColorStop(0, '#ff5d8f'); bg.addColorStop(1, '#e63946');
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, '▶  START RACE', 0, 2, 34, '#ffffff', 'center', 900);
  ctx.restore();
  outlinedText(ctx, 'or press ENTER', WORLD.width / 2, 512, 20, '#ffffff');
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  const frac = state.countdown - Math.floor(state.countdown);
  const label = state.countdown <= 0.05 ? 'GO!' : String(Math.max(1, n));
  ctx.save();
  ctx.translate(WORLD.width / 2, 330);
  const scale = 1 + (1 - frac) * 0.25;
  ctx.scale(scale, scale);
  outlinedText(ctx, label, 0, 0, 130, label === 'GO!' ? '#80ed99' : '#ffd166');
  ctx.restore();
  // Start lights.
  for (let i = 0; i < 3; i++) {
    const lit = state.countdown <= 3 - i;
    ctx.fillStyle = lit ? (label === 'GO!' ? '#38b000' : '#e63946') : 'rgba(30,30,40,0.8)';
    ctx.beginPath();
    ctx.arc(WORLD.width / 2 - 60 + i * 60, 218, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  }
}

function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(8,16,40,0.58)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  const order = standings(state.karts);
  const player = state.karts.find(k => k.isPlayer);
  const suffix = ['st', 'nd', 'rd'][player.rank - 1] || 'th';
  outlinedText(ctx, '🏁 FINISH!', WORLD.width / 2, 84, 66, '#ffd166');
  outlinedText(ctx,
    player.rank === 1 ? 'You win the Sunpetal Cup!' : 'You finished ' + player.rank + suffix + ' of 8',
    WORLD.width / 2, 140, 32, '#ffffff');

  panel(ctx, WORLD.width / 2 - 300, 176, 600, 392, 'rgba(12,24,48,0.9)');
  text(ctx, 'FINAL STANDINGS', WORLD.width / 2, 206, 22, '#ffd166', 'center', 900);
  order.forEach((k, i) => {
    const y = 244 + i * 40;
    if (k.isPlayer) {
      roundRect(ctx, WORLD.width / 2 - 282, y - 17, 564, 34, 10);
      ctx.fillStyle = 'rgba(255,51,85,0.9)'; ctx.fill();
    }
    const medal = ['🥇', '🥈', '🥉'][i] || (i + 1) + '.';
    text(ctx, medal, WORLD.width / 2 - 238, y, 22, '#fff', 'center', 900);
    ctx.fillStyle = k.body;
    ctx.beginPath(); ctx.arc(WORLD.width / 2 - 196, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, k.isPlayer ? 'YOU (' + k.driver + ')' : k.name, WORLD.width / 2 - 172, y, 22, '#fff', 'left', 800);
    const time = k.finished ? fmtTime(k.finishTime) : 'DNF';
    text(ctx, time, WORLD.width / 2 + 258, y, 21, '#caf0f8', 'right', 800);
  });
  if (player.bestLap > 0) {
    text(ctx, 'Your best lap: ' + fmtTime(player.bestLap), WORLD.width / 2, 552, 18, '#a7f3d0', 'center', 800);
  }

  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save();
  ctx.translate(WORLD.width / 2, 632);
  ctx.scale(pulse, pulse);
  roundRect(ctx, -170, -34, 340, 68, 18);
  const bg = ctx.createLinearGradient(0, -34, 0, 34);
  bg.addColorStop(0, '#06d6a0'); bg.addColorStop(1, '#118ab2');
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, '↻  RACE AGAIN', 0, 2, 30, '#ffffff', 'center', 900);
  ctx.restore();
  outlinedText(ctx, 'or press ENTER', WORLD.width / 2, 692, 19, '#ffffff');

  // Confetti rain over the results.
  for (const p of state.confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,16,40,0.55)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  outlinedText(ctx, 'PAUSED', WORLD.width / 2, 330, 72, '#ffffff');
  outlinedText(ctx, 'P or ESC to resume · R to restart', WORLD.width / 2, 396, 24, '#caf0f8');
}

export function drawScene(ctx, state) {
  if (!sceneryCanvas) sceneryCanvas = buildScenery();
  ctx.drawImage(sceneryCanvas, 0, 0);
  drawBoostPads(ctx, state.pads, state.time);
  drawBananas(ctx, state.bananas);
  drawItemBoxes(ctx, state.boxes, state.time);
  // Karts sorted by y so lower karts overlap upper ones naturally.
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state.time);
  drawGantry(ctx, state.time);
  drawBalloons(ctx, state.time);

  if (state.mode === 'title') {
    drawTitle(ctx, state);
  } else if (state.mode === 'results') {
    drawResults(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.mode === 'countdown') drawCountdown(ctx, state);
    if (state.paused) drawPause(ctx);
  }
}
