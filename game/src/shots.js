// Emberkeep — deterministic screenshot setups. A `?shot=` query puts the game in
// a fixed mid-play state and freezes it, so the screenshots are real renders of
// the game's own code: the same world, the same HUD, a chosen moment.
//   ?shot=cover  — dusk of day 2: campfire lit, palisade ring, hounds at the glow
//   ?shot=night  — deep night: three Gloomhounds circling the fire under the moon
//   ?shot=gather — morning of day 1: the warden mid-chop, berries close by
import { CONFIG } from './config.js';
import { createHound } from './hounds.js';
import { makeRandom } from './random.js';

const C = CONFIG;

function stockInventory(player, wood, stone, berry, flint, fang, glow) {
  player.wood = wood;
  player.stone = stone;
  player.berry = berry;
  player.flint = flint;
  player.fang = fang;
  player.glow = glow || 0;
}

function raiseCamp(game, x, y, fuel) {
  game.world.campfires.push({ x, y, fuel: fuel ?? C.campfireFuelSeconds, lit: true });
}

function raisePalisadeRing(game, cx, cy) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    game.world.palisades.push({
      x: cx + Math.cos(a) * 92,
      y: cy + Math.sin(a) * 92,
      angle: a + Math.PI / 2,
    });
  }
}

function placeHounds(game, fireX, fireY, count, seed) {
  const rng = makeRandom(seed);
  const hounds = [];
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = C.houndFireRepelRadius + 26 + rng.range(0, 40);
    const h = createHound(fireX + Math.cos(a) * r, fireY + Math.sin(a) * r, rng);
    h.state = 'prowl';
    h.angle = Math.atan2(fireY - h.y, fireX - h.x);
    hounds.push(h);
  }
  game.hounds = hounds;
}

export function applyShot(game, name) {
  const { player, world } = game;
  const fireX = world.camp.x;
  const fireY = world.camp.y;
  game.mode = 'playing';
  game.shotMode = true;

  if (name === 'cover') {
    // Dusk, day 2: the camp is built, the fire is lit, the hounds are at the
    // edge of the glow, and the Beacon still waits in the north.
    game.day = 2;
    game.clock = 0.56; // the sun is going down
    game.time = 118;
    player.x = fireX + 40;
    player.y = fireY + 74;
    player.facing = -Math.PI / 2;
    player.health = 82;
    player.hunger = 64;
    player.stamina = 71;
    player.gathered = 23;
    player.houndsSlain = 1;
    game.score = 340;
    game.stats = { wood: 9, stone: 6, berry: 5, flint: 1 };
    stockInventory(player, 7, 5, 4, 1, 1, 2);
    raiseCamp(game, fireX, fireY, 58);
    raisePalisadeRing(game, fireX, fireY);
    game.world.snares.push({ x: fireX + 150, y: fireY - 60, armed: true });
    placeHounds(game, fireX, fireY, 2, 41);
    game.toasts = [{ text: 'Dusk — the Gloomhounds are stirring', life: 1 }];
    return;
  }

  if (name === 'night') {
    // Night 1, deep dark: three hounds circle the fire; the moon is up.
    game.day = 1;
    game.clock = 0.8;
    game.time = 74;
    player.x = fireX - 12;
    player.y = fireY + 30;
    player.facing = Math.PI * 0.15;
    player.health = 100;
    player.hunger = 71;
    player.stamina = 88;
    player.gathered = 11;
    game.score = 150;
    stockInventory(player, 4, 3, 2, 0, 0);
    raiseCamp(game, fireX, fireY, 44);
    placeHounds(game, fireX, fireY, 3, 97);
    game.toasts = [{ text: 'Night 1 — stay in the firelight', life: 1 }];
    return;
  }

  // gather: morning of day 1, mid-chop on the pine by the camp.
  game.day = 1;
  game.clock = 0.22;
  game.time = 20;
  const tree = world.trees.find((t) => t.hits > 0 && Math.hypot(t.x - fireX, t.y - fireY) < 400) || world.trees[0];
  player.x = tree.x - 46;
  player.y = tree.y + 30;
  player.facing = Math.atan2(tree.y - player.y, tree.x - player.x);
  player.health = 100;
  player.hunger = 92;
  player.stamina = 100;
  player.gathered = 3;
  game.score = 40;
  stockInventory(player, 2, 1, 1, 0, 0);
  game.gatherTarget = tree;
  game.gatherProgress = 0.62;
  game.toasts = [{ text: '+2 Wood — keep gathering', life: 1 }];
}
