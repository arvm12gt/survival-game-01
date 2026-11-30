// Emberkeep — building and crafting. Three builds, each answering a named problem:
// the campfire answers the night, the palisade answers the hounds, the Beacon
// answers the Long Night. Costs come from CONFIG.recipes.
import { CONFIG } from './config.js';
import { addFloater } from './world.js';

const C = CONFIG;

export function canAfford(player, recipe) {
  for (const [res, cost] of Object.entries(recipe)) {
    if (res === 'label' || res === 'key') continue;
    if ((player[res] || 0) < cost) return false;
  }
  return true;
}

export function missingText(player, recipe) {
  const missing = [];
  for (const [res, cost] of Object.entries(recipe)) {
    if (res === 'label' || res === 'key') continue;
    if ((player[res] || 0) < cost) missing.push(`${cost - (player[res] || 0)} ${res}`);
  }
  return missing.length ? `Need ${missing.join(', ')}` : '';
}

function pay(player, recipe) {
  for (const [res, cost] of Object.entries(recipe)) {
    if (res === 'label' || res === 'key') continue;
    player[res] -= cost;
  }
}

// Try to build `kind` at the warden's feet. Returns a message for the toast line.
export function tryBuild(game, kind) {
  const { player, world } = game;
  const recipe = C.recipes[kind];
  if (!recipe) return null;
  if (!canAfford(player, recipe)) return missingText(player, recipe);

  if (kind === 'campfire') {
    const x = player.x + Math.cos(player.facing) * 44;
    const y = player.y + Math.sin(player.facing) * 44;
    pay(player, recipe);
    world.campfires.push({ x, y, fuel: C.campfireFuelSeconds, lit: true });
    addFloater(world, x, y - 30, 'Campfire lit', '#ffd166');
    return 'Campfire lit — the dark keeps its distance';
  }

  if (kind === 'palisade') {
    const x = player.x + Math.cos(player.facing) * 58;
    const y = player.y + Math.sin(player.facing) * 58;
    pay(player, recipe);
    world.palisades.push({ x, y, angle: player.facing + Math.PI / 2 });
    addFloater(world, x, y - 30, 'Palisade raised', '#f2e8d5');
    return 'Palisade raised — hounds cannot pass';
  }

  if (kind === 'snare') {
    const x = player.x + Math.cos(player.facing) * 58;
    const y = player.y + Math.sin(player.facing) * 58;
    pay(player, recipe);
    world.snares.push({ x, y, armed: true });
    addFloater(world, x, y - 30, 'Snare set', '#f5f0e1');
    return 'Snare set — a hound that steps in it is held fast';
  }

  // The Beacon only rises on the old stone circle, north of the island.
  const circle = world.stoneCircle;
  const d = Math.hypot(player.x - circle.x, player.y - circle.y);
  if (world.beacon) return 'The Beacon already stands';
  if (d > C.beaconBuildRange) return 'The Beacon must rise on the stone circle, north';
  pay(player, recipe);
  world.beacon = { x: circle.x, y: circle.y, lit: true, litAt: game.time };
  addFloater(world, circle.x, circle.y - 60, 'THE BEACON BURNS', '#f0b429');
  return 'The Beacon burns — hold the light!';
}

// Feed a campfire a log: +30 seconds of flame. Returns true when stoked.
export function stokeFire(game) {
  const { player, world } = game;
  let best = null;
  let bestD = 110 * 110;
  for (const f of world.campfires) {
    const dx = f.x - player.x;
    const dy = f.y - player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = f; }
  }
  if (!best) return 'No campfire near enough to stoke';
  if (player.wood <= 0) return 'Need 1 Wood to stoke the fire';
  player.wood -= 1;
  best.fuel = Math.min(C.campfireMaxFuel, best.fuel + C.stokeFuelSeconds);
  best.lit = true;
  return 'Fire stoked — the glow holds';
}
