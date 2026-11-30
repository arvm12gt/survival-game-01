// Emberkeep — the island itself: its shape, its gatherable nodes, the old stone
// circle where the Beacon must rise, and the camp the warden builds on it.
// Pure data plus queries; the game loop owns the rules that change it.
import { CONFIG } from './config.js';
import { makeRandom } from './random.js';

const C = CONFIG;

// A gatherable node: a pine, a boulder, a berry bush, a flint outcrop, or a
// glowcap cluster — the pale mushrooms whose light the hounds dislike.
function makeNode(kind, x, y, rng) {
  const hits = kind === 'tree' ? C.treeHits : kind === 'rock' ? C.rockHits : kind === 'bush' ? C.bushHits : kind === 'glowcap' ? C.glowcapHits : C.flintHits;
  return { kind, x, y, hits, maxHits: hits, phase: rng.range(0, Math.PI * 2), sway: rng.range(0.6, 1.4) };
}

export function createWorld(seed) {
  const rng = makeRandom(seed);
  const margin = C.waterMargin + 70;
  const trees = [];
  const rocks = [];
  const bushes = [];
  const flints = [];
  const glowcaps = [];

  // Scatter nodes, keeping the middle clear for the first camp and the north
  // clear for the stone circle.
  const clearOf = (x, y, cx, cy, r) => {
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy > r * r;
  };
  const campX = C.worldWidth / 2;
  const campY = C.worldHeight * 0.62;
  const circleX = C.worldWidth / 2;
  const circleY = 300;
  const scatter = (list, count, kind) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard++;
      const x = rng.range(margin, C.worldWidth - margin);
      const y = rng.range(margin, C.worldHeight - margin);
      if (!clearOf(x, y, campX, campY, 220)) continue;
      if (!clearOf(x, y, circleX, circleY, 240)) continue;
      if (list.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < 62 * 62)) continue;
      list.push(makeNode(kind, x, y, rng));
      placed++;
    }
  };
  scatter(trees, 46, 'tree');
  scatter(rocks, 22, 'rock');
  scatter(bushes, 16, 'bush');
  scatter(flints, 6, 'flint');
  scatter(glowcaps, 9, 'glowcap');

  // A few starter nodes near the camp so day one teaches gathering at once.
  const nearCamp = (kind, dx, dy) => {
    const node = makeNode(kind, campX + dx, campY + dy, rng);
    if (kind === 'tree') trees.push(node);
    else if (kind === 'rock') rocks.push(node);
    else if (kind === 'bush') bushes.push(node);
    else if (kind === 'glowcap') glowcaps.push(node);
    else flints.push(node);
    return node;
  };
  nearCamp('tree', -120, -40);
  nearCamp('tree', 130, 60);
  nearCamp('rock', 90, -110);
  nearCamp('bush', -90, 110);
  nearCamp('flint', 170, -60);
  nearCamp('glowcap', -150, 30);

  // Ruins of the old keep: broken columns and rubble, pure atmosphere, placed
  // where they never block the camp or the stone circle.
  const ruins = [];
  for (let i = 0; i < 7; i++) {
    const x = rng.range(margin + 60, C.worldWidth - margin - 60);
    const y = rng.range(margin + 60, C.worldHeight - margin - 60);
    if (!clearOf(x, y, campX, campY, 260)) continue;
    if (!clearOf(x, y, circleX, circleY, 280)) continue;
    if (ruins.some((r) => (r.x - x) ** 2 + (r.y - y) ** 2 < 180 * 180)) continue;
    ruins.push({ x, y, kind: rng.pick(['column', 'column', 'arch', 'rubble']), tilt: rng.range(-0.16, 0.16) });
  }

  return {
    seed,
    trees,
    rocks,
    bushes,
    flints,
    glowcaps,
    glowLights: [], // scattered glowcaps burning down: {x, y, ttl}
    ruins,
    campfires: [], // {x, y, fuel, lit}
    palisades: [], // {x, y, angle}
    snares: [], // {x, y, armed}
    beacon: null, // {x, y, lit} once built on the stone circle
    stoneCircle: { x: circleX, y: circleY, radius: 90 },
    camp: { x: campX, y: campY },
    // Fireflies, out only after dark, drifting low over the grass.
    fireflies: Array.from({ length: 26 }, () => ({
      x: rng.range(0, C.worldWidth),
      y: rng.range(0, C.worldHeight),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(6, 18),
    })),
    // Drifting ash motes, purely visual weather.
    ash: Array.from({ length: C.ashParticles }, () => ({
      x: rng.range(0, C.worldWidth),
      y: rng.range(0, C.worldHeight),
      size: rng.range(1, 3.2),
      speed: rng.range(12, 42),
      drift: rng.range(-14, 14),
      alpha: rng.range(0.25, 0.8),
    })),
    // Floating "+2 Wood" style feedback, spawned by gathers, hits and builds.
    floaters: [], // {x, y, text, color, life}
    gust: 0, // seconds of gust remaining; 0 means calm air
    gustTimer: C.gustEverySeconds,
  };
}

// Every node in one list, for the renderer and the gather search.
export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes, ...world.flints, ...world.glowcaps];
}

export function livingNodes(world) {
  return allNodes(world).filter((n) => n.hits > 0);
}

// The closest living node within range of a point, or null.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range * range;
  for (const n of livingNodes(world)) {
    const dx = n.x - x;
    const dy = n.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// A lit campfire's glow reaches this point.
export function inFirelight(world, x, y) {
  for (const f of world.campfires) {
    if (!f.lit) continue;
    const dx = f.x - x;
    const dy = f.y - y;
    const r = C.campfireLightRadius;
    if (dx * dx + dy * dy < r * r) return f;
  }
  return null;
}

// Any safe light — a campfire's glow or a scattered glowcap's — reaches here.
// The hounds refuse both; the warden's warmth comes from the fire alone.
export function inSafeLight(world, x, y) {
  const fire = inFirelight(world, x, y);
  if (fire) return { kind: 'fire', light: fire, radius: C.campfireLightRadius };
  for (const g of world.glowLights) {
    const dx = g.x - x;
    const dy = g.y - y;
    const r = C.glowLightRadius;
    if (dx * dx + dy * dy < r * r) return { kind: 'glow', light: g, radius: r };
  }
  return null;
}

// True when the point is on dry land (inside the beach ring).
export function onLand(x, y) {
  const m = C.waterMargin;
  return x > m && x < C.worldWidth - m && y > m && y < C.worldHeight - m;
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#f2e8d5', life: 1.4 });
  if (world.floaters.length > 24) world.floaters.shift();
}
