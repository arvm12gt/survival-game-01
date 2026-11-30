// Emberkeep — the Gloomhounds, the night's threat. They are not generic wolves:
// ash-grey hounds with ember eyes that hunt only after dark, circle a campfire's
// glow instead of crossing it, and lunge when the warden steps out of the light.
import { CONFIG } from './config.js';
import { inSafeLight, onLand } from './world.js';
import { blockedByPalisade } from './player.js';

const C = CONFIG;

export function createHound(x, y, rng) {
  return {
    x,
    y,
    radius: C.houndRadius,
    hp: C.houndHealth,
    maxHp: C.houndHealth,
    speedMul: 1,
    alpha: false,
    state: 'prowl', // prowl | chase | lunge | flee
    stateTimer: 0,
    biteTimer: 0,
    angle: rng ? rng.range(0, Math.PI * 2) : 0,
    circleDir: Math.random() < 0.5 ? 1 : -1,
    circlePhase: Math.random() * Math.PI * 2,
    hurtFlash: 0,
    lungeX: 0,
    lungeY: 0,
  };
}

// Spawn points at the island's edge, out of the firelight, for a new night.
export function spawnNightHounds(world, player, count, rng) {
  const hounds = [];
  const m = C.waterMargin + 40;
  for (let i = 0; i < count; i++) {
    let x;
    let y;
    let tries = 0;
    do {
      const side = rng.int(0, 3);
      if (side === 0) { x = rng.range(m, C.worldWidth - m); y = m; }
      else if (side === 1) { x = rng.range(m, C.worldWidth - m); y = C.worldHeight - m; }
      else if (side === 2) { x = m; y = rng.range(m, C.worldHeight - m); }
      else { x = C.worldWidth - m; y = rng.range(m, C.worldHeight - m); }
      tries++;
    } while (tries < 20 && distance(x, y, player.x, player.y) < 500);
    const hound = createHound(x, y, rng);
    // On the second night the pack brings its alpha: bigger, tougher, faster,
    // with a mane of ash — the fight the fire was built for.
    if (count >= 3 && i === count - 1) {
      hound.alpha = true;
      hound.hp = 3;
      hound.maxHp = 3;
      hound.radius = 21;
      hound.speedMul = 1.12;
    }
    hounds.push(hound);
  }
  return hounds;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// One hound, one frame. Returns 'bite' when it lands a bite this frame.
// speedFactor lets the weather slow the hunt (ashfall drags at their paws).
export function updateHound(hound, player, world, dt, isNight, speedFactor) {
  const speed = speedFactor || 1;
  if (hound.biteTimer > 0) hound.biteTimer -= dt;
  if (hound.hurtFlash > 0) hound.hurtFlash -= dt;
  if (hound.stateTimer > 0) hound.stateTimer -= dt;

  // Held fast in a snare: it can only snarl until the warden finishes it.
  if (hound.state === 'snared') {
    if (hound.stateTimer <= 0) hound.state = 'prowl';
    return null;
  }
  for (const snare of world.snares) {
    if (!snare.armed) continue;
    const dx = snare.x - hound.x;
    const dy = snare.y - hound.y;
    if (dx * dx + dy * dy < C.snareRadius * C.snareRadius) {
      snare.armed = false;
      hound.state = 'snared';
      hound.stateTimer = C.snareHoldSeconds;
      hound.hp = 1; // one swing finishes a snared hound
      return null;
    }
  }

  // Dawn breaks the hunt: hounds flee for the tree line and melt away.
  if (!isNight) {
    if (hound.state !== 'flee') {
      hound.state = 'flee';
      hound.stateTimer = 2.2;
    }
    const cx = C.worldWidth / 2;
    const cy = C.worldHeight / 2;
    const away = Math.atan2(hound.y - cy, hound.x - cx);
    moveHound(hound, world, away, C.houndSpeed * 1.15 * speed, dt);
    return null;
  }

  const d = distance(hound.x, hound.y, player.x, player.y);
  const playerLight = inSafeLight(world, player.x, player.y);
  const houndLight = inSafeLight(world, hound.x, hound.y);

  if (hound.state === 'lunge') {
    moveHound(hound, world, Math.atan2(hound.lungeY, hound.lungeX), C.houndLungeSpeed * speed, dt);
    if (hound.stateTimer <= 0) hound.state = 'prowl';
    if (d < C.houndBiteRange && hound.biteTimer <= 0) {
      hound.biteTimer = C.houndBiteCooldown;
      return 'bite';
    }
    return null;
  }

  // Inside the glow they will not go: circle the light and snarl at the warden.
  if (houndLight) {
    const f = houndLight.light;
    const away = Math.atan2(hound.y - f.y, hound.x - f.x);
    moveHound(hound, world, away, C.houndSpeed * 0.8 * speed, dt);
    hound.state = 'prowl';
    return null;
  }

  if (!playerLight && d < C.houndChaseRange) {
    hound.state = 'chase';
    const angle = Math.atan2(player.y - hound.y, player.x - hound.x);
    hound.angle = angle;
    // About to cross a safe light's glow? Stop at its edge instead.
    const nx = hound.x + Math.cos(angle) * C.houndSpeed * speed * dt;
    const ny = hound.y + Math.sin(angle) * C.houndSpeed * speed * dt;
    if (inSafeLight(world, nx, ny)) {
      hound.state = 'prowl';
      hound.circlePhase += dt * hound.circleDir * 1.4;
      orbitFire(hound, world, dt, speed);
      return null;
    }
    moveHound(hound, world, angle, C.houndSpeed * speed, dt);
    if (d < 130 && hound.stateTimer <= 0) {
      hound.state = 'lunge';
      hound.stateTimer = 0.45;
      hound.lungeX = player.x - hound.x;
      hound.lungeY = player.y - hound.y;
      const l = Math.hypot(hound.lungeX, hound.lungeY) || 1;
      hound.lungeX /= l;
      hound.lungeY /= l;
    }
    return null;
  }

  // Prowl: drift toward the warden, circling just outside the safe light.
  hound.state = 'prowl';
  hound.circlePhase += dt * hound.circleDir * 0.9;
  if (playerLight) {
    orbitFire(hound, world, dt, speed);
  } else {
    const angle = Math.atan2(player.y - hound.y, player.x - hound.x);
    moveHound(hound, world, angle, C.houndSpeed * 0.45 * speed, dt);
  }
  return null;
}

function orbitFire(hound, world, dt, speedFactor) {
  const speed = speedFactor || 1;
  // Circle the nearest safe light at just outside its repel radius.
  let light = null;
  let best = Infinity;
  let repel = C.houndFireRepelRadius;
  for (const f of world.campfires) {
    if (!f.lit) continue;
    const d = distance(f.x, f.y, hound.x, hound.y);
    if (d < best) { best = d; light = f; repel = C.houndFireRepelRadius; }
  }
  for (const g of world.glowLights) {
    const d = distance(g.x, g.y, hound.x, hound.y);
    if (d < best) { best = d; light = g; repel = C.glowLightRadius; }
  }
  if (!light) return;
  const orbitR = repel + 16;
  const targetAngle = Math.atan2(hound.y - light.y, hound.x - light.x) + hound.circleDir * dt * 0.55;
  const tx = light.x + Math.cos(targetAngle) * orbitR;
  const ty = light.y + Math.sin(targetAngle) * orbitR;
  const angle = Math.atan2(ty - hound.y, tx - hound.x);
  moveHound(hound, world, angle, C.houndSpeed * 0.6 * speed, dt);
}

function moveHound(hound, world, angle, speed, dt) {
  const nx = hound.x + Math.cos(angle) * speed * (hound.speedMul || 1) * dt;
  const ny = hound.y + Math.sin(angle) * speed * (hound.speedMul || 1) * dt;
  hound.angle = angle;
  if (onLand(nx, hound.y) && !blockedByPalisade(world, nx, hound.y, hound.radius)) hound.x = nx;
  if (onLand(hound.x, ny) && !blockedByPalisade(world, hound.x, ny, hound.radius)) hound.y = ny;
}

// The hatchet swing: hounds inside the arc and range take a hit.
export function swingHitsHounds(hounds, player) {
  const hits = [];
  for (const h of hounds) {
    const dx = h.x - player.x;
    const dy = h.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > C.swingRange + h.radius) continue;
    let diff = Math.atan2(dy, dx) - player.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < C.swingArc / 2) hits.push(h);
  }
  return hits;
}
