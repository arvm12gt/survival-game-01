// Emberkeep — everything the eye sees: the island, the warden, the hounds, the
// fires, the day-night light, and the HUD. All art is drawn from canvas shapes;
// no image, font or sound file is ever loaded.
import { CONFIG } from './config.js';
import { inFirelight } from './world.js';
import { QUESTS } from './journal.js';
import { drawParticles } from './particles.js';

const C = CONFIG;
const TAU = Math.PI * 2;

// Daylight at a clock position: 1 at noon, ~0.12 at midnight, smooth at the edges.
export function daylight(clock) {
  if (clock < C.dayFraction) return 1;
  if (clock < C.duskFraction) {
    const t = (clock - C.dayFraction) / (C.duskFraction - C.dayFraction);
    return 1 - t * 0.85;
  }
  if (clock < 0.97) return 0.15;
  const t = (clock - 0.97) / 0.03;
  return 0.15 + t * 0.85;
}

export function isNight(clock) {
  return clock >= C.duskFraction && clock < 0.97;
}

// Build-bar button rectangles, shared by the renderer and the click handler.
export function buildButtonRects() {
  const w = 152;
  const h = 40;
  const gap = 10;
  const total = w * 4 + gap * 3;
  const x0 = (C.canvasWidth - total) / 2;
  const y = C.canvasHeight - 168;
  return [
    { kind: 'campfire', x: x0, y, w, h },
    { kind: 'palisade', x: x0 + w + gap, y, w, h },
    { kind: 'beacon', x: x0 + (w + gap) * 2, y, w, h },
    { kind: 'snare', x: x0 + (w + gap) * 3, y, w, h },
  ];
}

export function inventoryRects() {
  const slot = 54;
  const gap = 7;
  const items = ['wood', 'stone', 'berry', 'flint', 'fang', 'glow'];
  const total = slot * items.length + gap * (items.length - 1);
  const x0 = (C.canvasWidth - total) / 2;
  const y = C.canvasHeight - 112;
  return items.map((kind, i) => ({ kind, x: x0 + i * (slot + gap), y, w: slot, h: slot }));
}

// ---------------------------------------------------------------- world ----

export function drawWorld(ctx, game) {
  const { world, camera, time } = game;
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  drawWaterAndSand(ctx, game);
  drawGrass(ctx, game);
  drawStoneCircle(ctx, game);
  for (const r of world.ruins) drawRuin(ctx, r);
  for (const n of world.trees) drawTree(ctx, n, game);
  for (const n of world.rocks) drawRock(ctx, n);
  for (const n of world.bushes) drawBush(ctx, n);
  for (const n of world.flints) drawFlint(ctx, n);
  for (const n of world.glowcaps) drawGlowcap(ctx, n, game);
  for (const g of world.glowLights) drawGlowLight(ctx, g, game);
  for (const p of world.palisades) drawPalisade(ctx, p);
  for (const s of world.snares) drawSnare(ctx, s);
  for (const f of world.campfires) drawCampfire(ctx, f, game);
  if (world.beacon) drawBeacon(ctx, world.beacon, game);
  drawPlayer(ctx, game);
  for (const h of game.hounds) drawHound(ctx, h, game);
  drawParticles(ctx, game.particles, camera);
  drawAsh(ctx, game);
  drawFloaters(ctx, game);
  drawCloudShadows(ctx, game);

  ctx.restore();

  drawLighting(ctx, game);
}

function drawWaterAndSand(ctx, game) {
  const { time } = game;
  const m = C.waterMargin;
  // Deep water everywhere, then the island rises out of it.
  ctx.fillStyle = C.colors.waterDeep;
  ctx.fillRect(0, 0, C.worldWidth, C.worldHeight);
  // Shallow band with a breathing shoreline.
  ctx.fillStyle = C.colors.waterShallow;
  const wob = Math.sin(time * 0.7) * 6;
  ctx.fillRect(m - 26 + wob, m - 26 + wob, C.worldWidth - 2 * m + 52 - wob * 2, C.worldHeight - 2 * m + 52 - wob * 2);
  // Sand rim.
  ctx.fillStyle = C.colors.sand;
  ctx.fillRect(m, m, C.worldWidth - 2 * m, C.worldHeight - 2 * m);
  // Grass interior.
  ctx.fillStyle = C.colors.grass;
  ctx.fillRect(m + 34, m + 34, C.worldWidth - 2 * m - 68, C.worldHeight - 2 * m - 68);
}

function drawGrass(ctx, game) {
  const { world, time } = game;
  // Dry patches break up the green; tufts shiver in the gusts.
  ctx.fillStyle = C.colors.grassDry;
  for (let i = 0; i < 26; i++) {
    const px = ((i * 397) % 2100) + 180;
    const py = ((i * 733) % 1500) + 180;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.ellipse(px, py, 90 + (i % 3) * 30, 46 + (i % 4) * 12, (i % 5) * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const gust = world.gust > 0 ? 1 : 0.3;
  ctx.strokeStyle = '#6f8f45';
  ctx.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    const px = ((i * 311) % 2200) + 160;
    const py = ((i * 521) % 1600) + 160;
    const sway = Math.sin(time * 1.6 + i) * 2.4 * gust;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + sway, py - 7, px + sway * 1.6, py - 12);
    ctx.stroke();
  }
}

function drawRuin(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.tilt);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 22, 7, 0, 0, TAU);
  ctx.fill();
  if (r.kind === 'column') {
    ctx.fillStyle = '#8f867a';
    ctx.fillRect(-9, -34, 18, 44);
    ctx.fillStyle = '#a89e8d';
    ctx.fillRect(-12, -40, 24, 8);
    ctx.fillRect(-12, -4, 24, 6);
  } else if (r.kind === 'arch') {
    ctx.fillStyle = '#8f867a';
    ctx.fillRect(-22, -26, 10, 36);
    ctx.fillRect(12, -26, 10, 36);
    ctx.fillRect(-24, -34, 48, 10);
  } else {
    ctx.fillStyle = '#7d7468';
    for (const [ox, oy, s] of [[-10, 2, 10], [4, -2, 12], [12, 4, 8]]) {
      ctx.beginPath();
      ctx.arc(ox, oy, s, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawStoneCircle(ctx, game) {
  const s = game.world.stoneCircle;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, s.radius + 8, s.radius * 0.55 + 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#7d7468';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, s.radius, s.radius * 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8f867a';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, s.radius - 14, s.radius * 0.55 - 8, 0, 0, TAU);
  ctx.fill();
  // Seven standing stones ring the old pyre.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU - Math.PI / 2;
    const sx = s.x + Math.cos(a) * (s.radius - 6);
    const sy = s.y + Math.sin(a) * (s.radius * 0.55 - 4);
    ctx.fillStyle = C.colors.beaconStone;
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy + 6);
    ctx.lineTo(sx - 7, sy - 22);
    ctx.lineTo(sx + 6, sy - 24);
    ctx.lineTo(sx + 9, sy + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = C.colors.hudDim;
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OLD STONE CIRCLE — build the Beacon here', s.x, s.y + s.radius * 0.55 + 24);
}

function drawTree(ctx, n, game) {
  if (n.hits <= 0) {
    // A stump where a pine once stood.
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 14, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 10, 5, 0, 0, TAU);
    ctx.fill();
    return;
  }
  const sway = Math.sin(game.time * 1.2 + n.phase) * 3 * n.sway * (game.world.gust > 0 ? 1.8 : 1);
  const health = n.hits / n.maxHits;
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(n.x - 4, n.y - 6, 8, 18);
  ctx.fillStyle = health > 0.66 ? C.colors.pine : health > 0.33 ? '#3a5c33' : '#466b3a';
  for (let i = 0; i < 3; i++) {
    const w = 34 - i * 9;
    const y = n.y - 8 - i * 20;
    ctx.beginPath();
    ctx.moveTo(n.x - w / 2 + sway * (i + 1) * 0.3, y);
    ctx.lineTo(n.x + sway * (i + 1) * 0.3, y - 26);
    ctx.lineTo(n.x + w / 2 + sway * (i + 1) * 0.3, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 10, 22, 7, 0, 0, TAU);
  ctx.fill();
}

function drawRock(ctx, n) {
  if (n.hits <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 8, 24, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = n.hits === n.maxHits ? C.colors.rock : C.colors.rockDark;
  ctx.beginPath();
  ctx.moveTo(n.x - 22, n.y + 8);
  ctx.lineTo(n.x - 12, n.y - 16);
  ctx.lineTo(n.x + 8, n.y - 20);
  ctx.lineTo(n.x + 22, n.y + 4);
  ctx.lineTo(n.x + 10, n.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9adb0';
  ctx.beginPath();
  ctx.moveTo(n.x - 12, n.y - 16);
  ctx.lineTo(n.x + 8, n.y - 20);
  ctx.lineTo(n.x + 2, n.y - 6);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, n) {
  if (n.hits <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 8, 22, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.colors.berryBush;
  for (const [ox, oy, r] of [[-12, 0, 13], [0, -6, 15], [12, 1, 12], [0, 4, 12]]) {
    ctx.beginPath();
    ctx.arc(n.x + ox, n.y + oy, r, 0, TAU);
    ctx.fill();
  }
  // Berries left on the bush show how much it still holds.
  ctx.fillStyle = C.colors.berry;
  const berries = Math.max(0, Math.round((n.hits / n.maxHits) * 6));
  for (let i = 0; i < berries; i++) {
    const a = (i / 6) * TAU;
    ctx.beginPath();
    ctx.arc(n.x + Math.cos(a) * 13, n.y - 2 + Math.sin(a) * 7, 3.2, 0, TAU);
    ctx.fill();
  }
}

function drawGlowcap(ctx, n, game) {
  if (n.hits <= 0) return;
  // Pale mushrooms that glow faintly blue — the island's small mercy.
  const pulse = 0.55 + Math.sin(game.time * 2 + n.phase) * 0.25;
  const grad = ctx.createRadialGradient(n.x, n.y - 6, 2, n.x, n.y - 6, 26);
  grad.addColorStop(0, `rgba(127, 212, 255, ${pulse * 0.5})`);
  grad.addColorStop(1, 'rgba(127, 212, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(n.x, n.y - 6, 26, 0, TAU);
  ctx.fill();
  for (const [ox, oy, s] of [[-9, 0, 8], [1, -4, 10], [10, 2, 7]]) {
    ctx.fillStyle = '#dfeef7';
    ctx.beginPath();
    ctx.arc(n.x + ox, n.y + oy - 6, s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#7fa8c0';
    ctx.fillRect(n.x + ox - 2, n.y + oy - 6, 4, 8);
  }
}

function drawGlowLight(ctx, g, game) {
  const frac = Math.max(0, g.ttl / C.glowLightSeconds);
  const pulse = 0.5 + Math.sin(game.time * 3) * 0.15;
  const grad = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, C.glowLightRadius);
  grad.addColorStop(0, `rgba(127, 212, 255, ${0.5 * pulse * frac})`);
  grad.addColorStop(1, 'rgba(127, 212, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(g.x, g.y, C.glowLightRadius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#dfeef7';
  ctx.beginPath();
  ctx.arc(g.x, g.y, 6, Math.PI, 0);
  ctx.fill();
}

function drawFlint(ctx, n) {
  if (n.hits <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y + 6, 16, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.colors.flint;
  for (const [ox, oy, s] of [[-8, 0, 9], [2, -4, 12], [10, 2, 8]]) {
    ctx.beginPath();
    ctx.moveTo(n.x + ox - s, n.y + oy + s * 0.5);
    ctx.lineTo(n.x + ox, n.y + oy - s);
    ctx.lineTo(n.x + ox + s, n.y + oy + s * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(n.x + 2, n.y - 6, 2, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawSnare(ctx, s) {
  ctx.strokeStyle = s.armed ? '#d8c49a' : '#8a7a5a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 14, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x - 14, s.y);
  ctx.lineTo(s.x - 26, s.y - 8);
  ctx.moveTo(s.x + 14, s.y);
  ctx.lineTo(s.x + 26, s.y - 8);
  ctx.stroke();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.moveTo(s.x - 26, s.y - 8);
  ctx.lineTo(s.x - 22, s.y - 16);
  ctx.lineTo(s.x - 18, s.y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s.x + 26, s.y - 8);
  ctx.lineTo(s.x + 22, s.y - 16);
  ctx.lineTo(s.x + 18, s.y - 8);
  ctx.closePath();
  ctx.fill();
  if (s.armed) {
    ctx.fillStyle = 'rgba(216,196,154,0.8)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('snare', s.x, s.y + 26);
  }
}

function drawPalisade(ctx, p) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 26, 8, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  for (let i = -1; i <= 1; i++) {
    const x = i * 15;
    ctx.fillStyle = i === 0 ? '#7a5230' : '#6b4a2f';
    ctx.beginPath();
    ctx.moveTo(x - 7, 14);
    ctx.lineTo(x - 7, -18);
    ctx.lineTo(x, -30);
    ctx.lineTo(x + 7, -18);
    ctx.lineTo(x + 7, 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function flame(ctx, x, y, size, time, seed) {
  const flick = 1 + Math.sin(time * 11 + seed) * 0.12 + Math.sin(time * 23 + seed * 2) * 0.07;
  const h = size * flick;
  ctx.fillStyle = C.colors.fireEdge;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.55, y);
  ctx.quadraticCurveTo(x - size * 0.4, y - h * 0.7, x + Math.sin(time * 7 + seed) * 3, y - h);
  ctx.quadraticCurveTo(x + size * 0.4, y - h * 0.7, x + size * 0.55, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.colors.fireMid;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.36, y);
  ctx.quadraticCurveTo(x - size * 0.25, y - h * 0.55, x, y - h * 0.72);
  ctx.quadraticCurveTo(x + size * 0.25, y - h * 0.55, x + size * 0.36, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.colors.fireCore;
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.22, size * 0.16, h * 0.3, 0, 0, TAU);
  ctx.fill();
}

function drawCampfire(ctx, f, game) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(f.x, f.y + 10, 30, 10, 0, 0, TAU);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = C.colors.rockDark;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 24, f.y + Math.sin(a) * 12, 7, 0, TAU);
    ctx.fill();
  }
  // Crossed logs.
  ctx.strokeStyle = '#5d4126';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.x - 16, f.y + 4);
  ctx.lineTo(f.x + 16, f.y - 4);
  ctx.moveTo(f.x + 16, f.y + 4);
  ctx.lineTo(f.x - 16, f.y - 4);
  ctx.stroke();
  if (f.lit) {
    flame(ctx, f.x, f.y - 2, 22, game.time, f.x);
    // Rising embers.
    ctx.fillStyle = '#ffb347';
    for (let i = 0; i < 5; i++) {
      const t = ((game.time * 0.7 + i * 0.23) % 1);
      ctx.globalAlpha = 0.9 * (1 - t);
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(i * 7 + game.time * 2) * 10, f.y - 14 - t * 52, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = '#3a3a3a';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('cold — stoke with F', f.x, f.y - 26);
  }
  // Fuel gauge, a thin ring of embers under the fire.
  if (f.lit) {
    const frac = Math.max(0, f.fuel / C.campfireMaxFuel);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(f.x, f.y + 16, 20, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(f.x, f.y + 16, 20, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
    ctx.stroke();
  }
}

function drawBeacon(ctx, b, game) {
  // The pyre: a tall stack on the circle's heart, crowned with fire.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 12, 44, 14, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4a3a28';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(b.x - 34 + i * 4, b.y - 6 - i * 9, 68 - i * 8, 8);
  }
  if (b.lit) {
    flame(ctx, b.x, b.y - 34, 46, game.time, 3);
    flame(ctx, b.x - 16, b.y - 22, 24, game.time, 7);
    flame(ctx, b.x + 16, b.y - 22, 24, game.time, 11);
    // A column of light climbs into the sky.
    const grad = ctx.createLinearGradient(0, b.y - 200, 0, b.y - 30);
    grad.addColorStop(0, 'rgba(240,180,41,0)');
    grad.addColorStop(1, 'rgba(240,180,41,0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(b.x - 26, b.y - 200, 52, 170);
  }
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(game.time * 2) * 1;
  const x = p.x;
  const y = p.y + bob * 0.4;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, TAU);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#3e5a3a';
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 12);
  ctx.quadraticCurveTo(x - 15, y - 8, x, y - 14);
  ctx.quadraticCurveTo(x + 15, y - 8, x + 13, y + 12);
  ctx.quadraticCurveTo(x, y + 17, x - 13, y + 12);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#2c4229';
  ctx.beginPath();
  ctx.arc(x, y - 12, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8c890';
  ctx.beginPath();
  ctx.arc(x + Math.cos(p.facing) * 3, y - 12 + Math.sin(p.facing) * 3, 4.5, 0, TAU);
  ctx.fill();
  // The lantern, swinging at the warden's side, is the light that never dies.
  const lx = x + Math.cos(p.facing + 2.2) * 15;
  const ly = y + 2 + Math.sin(game.time * 3) * 1.5;
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(lx, ly, 4.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(lx - 5, ly - 7, 10, 3);
  // Hatchet swing arc.
  if (p.swingAnim > 0) {
    const prog = 1 - p.swingAnim;
    const a0 = p.facing - C.swingArc / 2 + prog * C.swingArc;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 52, a0 - 0.5, a0 + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd0';
    const hx = x + Math.cos(a0) * 56;
    const hy = y + Math.sin(a0) * 56;
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, TAU);
    ctx.fill();
  }
  // Gather progress ring, when the warden works a node.
  if (game.gatherTarget && game.gatherProgress > 0) {
    const t = game.gatherTarget;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 34, 16, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 34, 16, -Math.PI / 2, -Math.PI / 2 + game.gatherProgress * TAU);
    ctx.stroke();
  }
}

function drawHound(ctx, h, game) {
  if (h.state === 'flee' && h.stateTimer < 0.4) return; // fading into the trees
  const bob = Math.sin(game.time * 9 + h.circlePhase) * 2;
  const x = h.x;
  const y = h.y + bob * 0.4;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(h.x, h.y + 12, 18, 6, 0, 0, TAU);
  ctx.fill();
  const flash = h.hurtFlash > 0;
  ctx.fillStyle = flash ? '#8a8d90' : '#4b4f57';
  // Body, low and long, built to run.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(h.angle);
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 11, 0, 0, TAU);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = flash ? '#8a8d90' : '#3a3d44';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.quadraticCurveTo(-30, -6 + bob, -34, -12 + bob);
  ctx.stroke();
  // Head with a pointed snout.
  ctx.fillStyle = flash ? '#8a8d90' : '#4b4f57';
  ctx.beginPath();
  ctx.arc(18, 0, 9, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -4);
  ctx.lineTo(34, 0);
  ctx.lineTo(24, 5);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(12, -8);
  ctx.lineTo(15, -16);
  ctx.lineTo(19, -8);
  ctx.closePath();
  ctx.fill();
  // Ember eyes — the thing you see first in the dark.
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.arc(20, -3.5, 2.2, 0, TAU);
  ctx.arc(20, 3.5, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Health pips when hurt.
  if (h.hp < (h.maxHp || C.houndHealth)) {
    ctx.fillStyle = '#e74c3c';
    for (let i = 0; i < h.hp; i++) ctx.fillRect(x - 10 + i * 11, y - 30, 9, 4);
  }
  // The alpha wears a mane of ash-grey fur.
  if (h.alpha) {
    ctx.fillStyle = '#5d6068';
    ctx.beginPath();
    ctx.arc(x - 6, y - 8, 8, 0, TAU);
    ctx.fill();
  }
  // A snared hound strains against its rope.
  if (h.state === 'snared') {
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y + 4, 18, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SNARED!', x, y - 34);
  }
}

function drawAsh(ctx, game) {
  const { world, camera, time } = game;
  const gust = world.gust > 0 ? 2.2 : 1;
  ctx.fillStyle = '#d8cfc0';
  for (const a of world.ash) {
    const sx = a.x - camera.x;
    const sy = a.y - camera.y;
    if (sx < -10 || sx > C.canvasWidth + 10 || sy < -10 || sy > C.canvasHeight + 10) continue;
    ctx.globalAlpha = a.alpha * 0.8;
    ctx.beginPath();
    ctx.arc(sx, sy, a.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Fireflies, only after dark, drifting low over the grass.
  if (isNight(game.clock)) {
    for (const f of world.fireflies) {
      const fx = f.x + Math.sin(time * 0.4 + f.phase) * 24 - camera.x;
      const fy = f.y + Math.cos(time * 0.3 + f.phase) * 16 - camera.y;
      if (fx < 0 || fx > C.canvasWidth || fy < 0 || fy > C.canvasHeight) continue;
      const glow = 0.35 + Math.sin(time * 2.4 + f.phase * 3) * 0.3;
      ctx.globalAlpha = Math.max(0.05, glow);
      ctx.fillStyle = '#d8f79a';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawCloudShadows(ctx, game) {
  // Slow cloud shadows drift over the island and sell the sky's scale.
  ctx.fillStyle = 'rgba(20, 30, 20, 0.10)';
  for (let i = 0; i < 4; i++) {
    const speed = 9 + i * 3;
    const span = C.worldWidth + 700;
    const cx = (((i * 613 + game.time * speed) % span) - 350);
    const cy = 260 + i * 330;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 260 + i * 40, 90 + i * 12, 0.1 * i, 0, TAU);
    ctx.fill();
  }
}

function drawFloaters(ctx, game) {
  const { world, time } = game;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - game.camera.x, f.y - game.camera.y - (1.4 - f.life) * 34);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- light ----

let lightCanvas = null;

function drawLighting(ctx, game) {
  const d = daylight(game.clock);
  const dark = (1 - d) * 0.66;
  // Ashfall fog greys the world even at noon.
  const fog = game.weather ? game.weather.fog : 0;
  if (dark <= 0.02 && !game.world.beacon?.lit && fog <= 0.02) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = C.canvasWidth;
    lightCanvas.height = C.canvasHeight;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, C.canvasWidth, C.canvasHeight);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(7, 10, 28, ${dark})`;
  lctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
  if (fog > 0.02) {
    lctx.fillStyle = `rgba(168, 158, 140, ${fog * 0.5})`;
    lctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
  }
  // Dusk paints the dark orange at its edges.
  if (game.clock >= C.dayFraction && game.clock < C.duskFraction + 0.04) {
    lctx.fillStyle = 'rgba(214, 90, 30, 0.10)';
    lctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
  }
  // Punch holes where the light lives.
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (sx, sy, r) => {
    const g = lctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, r, 0, TAU);
    lctx.fill();
  };
  const { camera } = game;
  const p = game.player;
  hole(p.x - camera.x, p.y - camera.y, 120 + Math.sin(game.time * 3) * 6); // the lantern
  for (const f of game.world.campfires) {
    if (f.lit) hole(f.x - camera.x, f.y - camera.y, C.campfireLightRadius + 30 + Math.sin(game.time * 9 + f.x) * 8);
  }
  for (const g of game.world.glowLights) {
    hole(g.x - camera.x, g.y - camera.y, C.glowLightRadius + 14);
  }
  if (game.world.beacon?.lit) hole(game.world.beacon.x - camera.x, game.world.beacon.y - camera.y, 260);
  ctx.drawImage(lightCanvas, 0, 0);
}

// ------------------------------------------------------------------ HUD ----

export function drawHUD(ctx, game) {
  drawBars(ctx, game);
  drawJournal(ctx, game);
  drawObjective(ctx, game);
  drawClock(ctx, game);
  drawBuildBar(ctx, game);
  drawInventory(ctx, game);
  drawMinimap(ctx, game);
  drawToasts(ctx, game);
  drawControlsHint(ctx, game);
  drawDangerVignette(ctx, game);
  if (game.mode === 'title') drawTitle(ctx, game);
  if (game.mode === 'paused') drawPaused(ctx, game);
  if (game.mode === 'won') drawEndScreen(ctx, game, true);
  if (game.mode === 'lost') drawEndScreen(ctx, game, false);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = C.colors.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
}

function bar(ctx, x, y, w, label, frac, color, text) {
  ctx.fillStyle = '#f2e8d5';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 14, 7);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(14, w * frac), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 4, y + 11);
}

function drawJournal(ctx, game) {
  // The warden's tasks: a short checklist that turns the run into a plan.
  const x = 14;
  const y = 116;
  const w = 262;
  const h = 30 + QUESTS.length * 20;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  const done = QUESTS.filter((q) => q.done(game)).length;
  ctx.fillText(`WARDEN'S TASKS  ${done}/${QUESTS.length}`, x + 12, y + 19);
  ctx.font = '13px sans-serif';
  QUESTS.forEach((q, i) => {
    const isDone = q.done(game);
    const yy = y + 40 + i * 20;
    ctx.fillStyle = isDone ? '#7fb069' : '#f2e8d5';
    ctx.fillText(isDone ? '✓' : '○', x + 12, yy);
    ctx.fillStyle = isDone ? '#8d8271' : '#f2e8d5';
    ctx.fillText(q.text, x + 32, yy);
    if (!isDone) {
      ctx.fillStyle = C.colors.hudDim;
      ctx.textAlign = 'right';
      ctx.fillText(`${q.progress(game)}/${q.goal}`, x + w - 12, yy);
      ctx.textAlign = 'left';
    }
  });
}

function drawBars(ctx, game) {
  const p = game.player;
  panel(ctx, 14, 12, 262, 96);
  bar(ctx, 26, 34, 238, 'HEALTH', p.health / C.maxHealth, p.health < 30 ? '#e74c3c' : '#c0392b', `${Math.ceil(p.health)}`);
  bar(ctx, 26, 62, 238, 'HUNGER', p.hunger / C.maxHunger, '#e67e22', `${Math.ceil(p.hunger)}`);
  bar(ctx, 26, 90, 238, 'STAMINA', p.stamina / C.maxStamina, '#27ae60', `${Math.ceil(p.stamina)}`);
}

function drawObjective(ctx, game) {
  const text = objectiveText(game);
  ctx.font = 'bold 15px sans-serif';
  const w = Math.min(620, ctx.measureText(text).width + 32);
  panel(ctx, (C.canvasWidth - w) / 2, 12, w, 30);
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'center';
  ctx.fillText(text, C.canvasWidth / 2, 32);
}

export function objectiveText(game) {
  if (game.mode === 'won') return 'The Beacon burns — the island is saved';
  if (game.mode === 'lost') return game.loseReason || 'The island claims another warden';
  if (game.world.beacon?.lit) return 'The Beacon burns — hold the light!';
  const night = isNight(game.clock);
  if (game.day >= C.maxDay) return 'LAST NIGHT — light the Beacon before dawn!';
  if (night) return `Night ${game.day} — stay in the firelight, the Gloomhounds are out`;
  if (game.day === 1 && game.player.gathered < 4) return 'Day 1 — gather Wood, Stone and Berries (hold E by a tree)';
  if (game.day === 1) return 'Day 1 — build a Campfire before dark (press 1)';
  return `Day ${game.day} — gather for the Beacon: 10 Wood, 6 Stone, 2 Flint`;
}

function drawClock(ctx, game) {
  const cx = C.canvasWidth - 58;
  const cy = 56;
  panel(ctx, C.canvasWidth - 218, 12, 204, 118);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`DAY ${game.day} / 2`, C.canvasWidth - 204, 34);
  ctx.fillStyle = C.colors.hudDim;
  ctx.font = '12px sans-serif';
  ctx.fillText(`Score ${game.score}`, C.canvasWidth - 204, 54);
  const weatherLabel = game.weather ? game.weather.kind.toUpperCase() : 'CLEAR';
  ctx.fillText(isNight(game.clock) ? 'NIGHT' : game.clock < C.dayFraction ? 'DAY' : 'DUSK', C.canvasWidth - 204, 74);
  ctx.fillStyle = weatherLabel === 'CLEAR' ? C.colors.hudDim : '#ffd166';
  ctx.fillText(weatherLabel === 'CLEAR' ? 'Clear skies' : weatherLabel === 'ASHFALL' ? 'Ashfall' : 'Gale', C.canvasWidth - 204, 94);
  // The dial: a sun by day, a moon by night, travelling the same arc from the
  // left horizon at dawn to the right horizon at dusk (or through the night).
  ctx.strokeStyle = '#f2e8d5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, Math.PI, 0);
  ctx.stroke();
  const night = isNight(game.clock);
  const prog = night
    ? Math.min(1, Math.max(0, (game.clock - C.duskFraction) / (1 - C.duskFraction)))
    : Math.min(1, Math.max(0, game.clock / C.dayFraction));
  const ang = Math.PI + prog * Math.PI;
  const ox = cx + Math.cos(ang) * 30;
  const oy = cy + Math.sin(ang) * 30;
  if (night) {
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8b98a8';
    ctx.beginPath();
    ctx.arc(ox - 3, oy - 2, 2.4, 0, TAU);
    ctx.arc(ox + 3, oy + 3, 1.8, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * 12, oy + Math.sin(a) * 12);
      ctx.lineTo(ox + Math.cos(a) * 16, oy + Math.sin(a) * 16);
      ctx.stroke();
    }
  }
  // Threat pips at night: how many hounds are out, on their own line below
  // the dial so they never collide with the sun or the moon.
  if (game.hounds.length > 0) {
    ctx.fillStyle = '#e74c3c';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Gloomhounds ${'●'.repeat(game.hounds.length)}`, C.canvasWidth - 204, 112);
  }
}

function recipeCostText(recipe) {
  const parts = [];
  if (recipe.wood) parts.push(`${recipe.wood}W`);
  if (recipe.stone) parts.push(`${recipe.stone}S`);
  if (recipe.flint) parts.push(`${recipe.flint}Fl`);
  if (recipe.fang) parts.push(`${recipe.fang}Fa`);
  return parts.join(' ');
}

function drawBuildBar(ctx, game) {
  const rects = buildButtonRects();
  ctx.fillStyle = C.colors.hudDim;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD  —  click or press the key', C.canvasWidth / 2, rects[0].y - 8);
  for (const r of rects) {
    const recipe = C.recipes[r.kind];
    const afford = canAffordNow(game.player, recipe);
    panel(ctx, r.x, r.y, r.w, r.h);
    ctx.strokeStyle = afford ? '#ffd166' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = afford ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    ctx.fillStyle = afford ? '#f2e8d5' : '#8d8271';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`[${recipe.key}] ${recipe.label}`, r.x + r.w / 2, r.y + 17);
    ctx.font = '12px sans-serif';
    ctx.fillText(recipeCostText(recipe), r.x + r.w / 2, r.y + 33);
  }
}

function canAffordNow(player, recipe) {
  for (const [res, cost] of Object.entries(recipe)) {
    if (res === 'label' || res === 'key') continue;
    if ((player[res] || 0) < cost) return false;
  }
  return true;
}

function drawSlotIcon(ctx, kind, x, y) {
  if (kind === 'glow') {
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(x + 27, y + 22, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#dfeef7';
    ctx.fillRect(x + 25, y + 22, 4, 10);
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(x + 38, y + 28, 6, Math.PI, 0);
    ctx.fill();
    return;
  }
  if (kind === 'wood') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x + 16, y + 12, 26, 8);
    ctx.fillRect(x + 16, y + 24, 26, 8);
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(x + 16, y + 12, 26, 3);
  } else if (kind === 'stone') {
    ctx.fillStyle = C.colors.rock;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 36);
    ctx.lineTo(x + 20, y + 16);
    ctx.lineTo(x + 36, y + 14);
    ctx.lineTo(x + 44, y + 30);
    ctx.lineTo(x + 36, y + 38);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = C.colors.berry;
    for (const [ox, oy] of [[-7, 2], [6, -2], [0, 8]]) {
      ctx.beginPath();
      ctx.arc(x + 29 + ox, y + 24 + oy, 6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#3f6b2f';
    ctx.fillRect(x + 27, y + 10, 3, 8);
  } else if (kind === 'flint') {
    ctx.fillStyle = C.colors.flint;
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 36);
    ctx.lineTo(x + 26, y + 14);
    ctx.lineTo(x + 40, y + 30);
    ctx.closePath();
    ctx.fill();
  } else {
    // Fang: a curved white tooth.
    ctx.fillStyle = '#f5f0e1';
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 12);
    ctx.quadraticCurveTo(x + 40, y + 18, x + 30, y + 38);
    ctx.quadraticCurveTo(x + 26, y + 26, x + 20, y + 12);
    ctx.fill();
  }
}

function drawInventory(ctx, game) {
  const rects = inventoryRects();
  const labels = { wood: 'Wood', stone: 'Stone', berry: 'Berry', flint: 'Flint', fang: 'Fang', glow: 'Glow' };
  for (const r of rects) {
    panel(ctx, r.x, r.y, r.w, r.h);
    drawSlotIcon(ctx, r.kind, r.x, r.y);
    ctx.fillStyle = '#f2e8d5';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(game.player[r.kind] || 0), r.x + r.w - 6, r.y + r.h - 6);
    ctx.fillStyle = C.colors.hudDim;
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(labels[r.kind], r.x + 5, r.y + 11);
  }
  ctx.fillStyle = C.colors.hudDim;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press Q to eat a Berry  •  F to stoke a fire  •  G to scatter a Glowcap', C.canvasWidth / 2, C.canvasHeight - 52);
}

function drawMinimap(ctx, game) {
  const w = 176;
  const h = 132;
  const x = C.canvasWidth - w - 14;
  const y = C.canvasHeight - h - 14;
  panel(ctx, x, y, w, h);
  const sx = w / C.worldWidth;
  const sy = h / C.worldHeight;
  ctx.fillStyle = C.colors.waterDeep;
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.fillStyle = isNight(game.clock) ? '#3d5a2e' : C.colors.grass;
  ctx.fillRect(x + 4 + C.waterMargin * sx, y + 4 + C.waterMargin * sy, (C.worldWidth - 2 * C.waterMargin) * sx, (C.worldHeight - 2 * C.waterMargin) * sy);
  const dot = (wx, wy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 4 + wx * sx, y + 4 + wy * sy, r, 0, TAU);
    ctx.fill();
  };
  dot(game.world.stoneCircle.x, game.world.stoneCircle.y, '#f0b429', 4);
  for (const f of game.world.campfires) dot(f.x, f.y, f.lit ? '#ff9a3c' : '#8a8d90', 3.5);
  for (const h of game.hounds) dot(h.x, h.y, '#ff3b30', 3);
  dot(game.player.x, game.player.y, '#ffffff', 3.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + 4 + game.player.x * sx, y + 4 + game.player.y * sy, 6, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = C.colors.hudDim;
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ISLAND', x + 6, y + 12);
}

function drawToasts(ctx, game) {
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  let i = 0;
  for (const t of game.toasts) {
    const y = C.canvasHeight - 190 - i * 22;
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(t.text, C.canvasWidth / 2, y);
    i++;
  }
  ctx.globalAlpha = 1;
}

function drawDangerVignette(ctx, game) {
  // When a hound is close and the warden is out of the light, the screen's
  // edges pulse red — the danger reads before the bite lands.
  if (game.mode !== 'playing' || game.hounds.length === 0) return;
  const p = game.player;
  let nearest = Infinity;
  for (const h of game.hounds) {
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (d < nearest) nearest = d;
  }
  if (nearest > 260) return;
  const urgency = 1 - nearest / 260;
  const pulse = 0.10 + urgency * 0.16 + Math.sin(game.time * 6) * 0.05;
  const grad = ctx.createRadialGradient(
    C.canvasWidth / 2, C.canvasHeight / 2, C.canvasHeight * 0.42,
    C.canvasWidth / 2, C.canvasHeight / 2, C.canvasHeight * 0.72,
  );
  grad.addColorStop(0, 'rgba(231, 76, 60, 0)');
  grad.addColorStop(1, `rgba(231, 76, 60, ${Math.max(0.04, pulse)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
}

function drawControlsHint(ctx, game) {
  ctx.fillStyle = 'rgba(242,232,213,0.55)';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move  •  Shift sprint  •  E / hold mouse gather  •  Click or Space swing', 16, C.canvasHeight - 16);
  if (game.hounds.length > 0) {
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('The Gloomhounds hunt — keep the fire between you and them!', 16, C.canvasHeight - 34);
  }
}

function drawPaused(ctx, game) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.55)';
  ctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText('PAUSED', C.canvasWidth / 2, 380);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = '18px sans-serif';
  ctx.fillText('Press P to return to the island', C.canvasWidth / 2, 424);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.55)';
  ctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('EMBERKEEP', C.canvasWidth / 2, 250);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Survive the Long Night', C.canvasWidth / 2, 292);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#d8cfc0';
  ctx.fillText('You are the last warden of an ash-island. Gather by day, keep your campfire', C.canvasWidth / 2, 350);
  ctx.fillText('burning through the Gloomhound nights, and light the old Beacon before dawn', C.canvasWidth / 2, 374);
  ctx.fillText('of the third day — or the Long Night takes the island.', C.canvasWidth / 2, 398);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Click to begin', C.canvasWidth / 2, 470);
  ctx.fillStyle = '#b9ac93';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD move · Shift sprint · E gather · Click / Space swing · 1 / 2 / 3 / 4 build · Q eat · F stoke · G glowcap · P pause · M mute', C.canvasWidth / 2, 510);
  ctx.fillText('Wood + Stone + Flint → the Beacon, on the stone circle in the north', C.canvasWidth / 2, 534);
}

function drawEndScreen(ctx, game, won) {
  ctx.fillStyle = won ? 'rgba(20, 40, 16, 0.62)' : 'rgba(20, 8, 8, 0.66)';
  ctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd166' : '#ff8a7a';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(won ? 'THE BEACON BURNS' : 'THE LONG NIGHT', C.canvasWidth / 2, 300);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(won ? 'You survived. The ships will see the light.' : (game.loseReason || 'The island claims another warden.'), C.canvasWidth / 2, 344);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#d8cfc0';
  const p = game.player;
  ctx.fillText(`Days survived: ${game.day}    Resources gathered: ${p.gathered}    Gloomhounds slain: ${p.houndsSlain}    Score: ${game.score}`, C.canvasWidth / 2, 396);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Press R to play again', C.canvasWidth / 2, 460);
}
