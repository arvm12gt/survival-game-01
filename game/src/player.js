// Emberkeep — the warden: movement, stamina, hunger and health, and the hatchet.
// The player file owns the body; the loop owns the world around it.
import { CONFIG } from './config.js';
import { onLand } from './world.js';

const C = CONFIG;

export function createPlayer(x, y) {
  return {
    x,
    y,
    radius: C.playerRadius,
    facing: -Math.PI / 2, // looking up the island, toward the stone circle
    health: C.maxHealth,
    hunger: C.maxHunger,
    stamina: C.maxStamina,
    wood: 0,
    stone: 0,
    berry: 0,
    flint: 0,
    fang: 0,
    glow: 0, // glowcaps: scatter one with G for a small safe light
    gathered: 0, // resources gathered, for the score
    houndsSlain: 0,
    swingTimer: 0, // cooldown left on the hatchet
    swingAnim: 0, // 0..1 progress of the visible swing arc
    hurtTimer: 0, // seconds since the last bite, gates health regen
    moving: false,
    walkPhase: 0,
  };
}

// Move with WASD/arrows, sprint with Shift. Returns true when the warden moved.
export function updatePlayer(player, input, world, dt) {
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const moving = dx !== 0 || dy !== 0;
  player.moving = moving;
  if (moving) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    const wantSprint = input.sprint && player.stamina > 1;
    const speed = wantSprint ? C.playerSprintSpeed : C.playerSpeed;
    if (wantSprint) player.stamina = Math.max(0, player.stamina - C.sprintStaminaDrain * dt);
    else player.stamina = Math.min(C.maxStamina, player.stamina + C.staminaRegen * dt);
    player.facing = Math.atan2(dy, dx);
    player.walkPhase += dt * (wantSprint ? 13 : 9);
    const nx = player.x + dx * speed * dt;
    const ny = player.y + dy * speed * dt;
    if (onLand(nx, player.y) && !blockedByPalisade(world, nx, player.y, player.radius)) player.x = nx;
    if (onLand(player.x, ny) && !blockedByPalisade(world, player.x, ny, player.radius)) player.y = ny;
  } else {
    player.stamina = Math.min(C.maxStamina, player.stamina + C.staminaRegen * dt);
  }
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.swingAnim > 0) player.swingAnim = Math.max(0, player.swingAnim - dt / 0.22);
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
  return moving;
}

export function blockedByPalisade(world, x, y, radius) {
  for (const p of world.palisades) {
    const dx = p.x - x;
    const dy = p.y - y;
    const r = C.palisadeRadius + radius;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

// Hunger ticks down (slower by a fire), starvation bites, and a well-fed warden
// who has not been hurt lately slowly mends.
export function updateVitals(player, world, dt) {
  const fire = nearbyFire(world, player.x, player.y);
  const drain = C.hungerDrainPerSecond * (fire ? C.hungerNearFireFactor : 1);
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - C.starveDamagePerSecond * dt);
  } else if (player.hunger > C.healthRegenHungerGate && player.hurtTimer <= 0) {
    player.health = Math.min(C.maxHealth, player.health + C.healthRegenPerSecond * dt);
  }
}

export function nearbyFire(world, x, y) {
  for (const f of world.campfires) {
    if (!f.lit) continue;
    const dx = f.x - x;
    const dy = f.y - y;
    if (dx * dx + dy * dy < 170 * 170) return f;
  }
  return null;
}

export function eatBerry(player) {
  if (player.berry <= 0) return false;
  if (player.hunger >= C.maxHunger) return false;
  player.berry -= 1;
  player.hunger = Math.min(C.maxHunger, player.hunger + C.berryFood);
  return true;
}

export function hurtPlayer(player, amount) {
  player.health = Math.max(0, player.health - amount);
  player.hurtTimer = C.healthRegenDelay;
}
