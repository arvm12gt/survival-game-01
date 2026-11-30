// Emberkeep — tuning constants. One place for every number the game balances on,
// so a balance pass touches this file and nothing else.
export const CONFIG = {
  // Canvas the game draws into (internal resolution; CSS scales it to the window).
  canvasWidth: 1280,
  canvasHeight: 800,

  // The island. Water rings the edge; the beach is the safe rim.
  worldWidth: 2400,
  worldHeight: 1800,
  waterMargin: 110,

  // The survival arc: one full day is 90 seconds. Day 45s, dusk 7.5s, night 37.5s.
  // Win by lighting the Beacon before dawn of day 3 — about a 3-minute run.
  daySeconds: 90,
  dayFraction: 0.5, // 06:00-18:00 is day
  duskFraction: 0.583, // 18:00-20:00 is dusk
  maxDay: 3, // dawn of day 3 without a lit Beacon ends the run
  startClock: 0.04, // just after dawn on day 1

  // The warden.
  playerRadius: 16,
  playerSpeed: 215,
  playerSprintSpeed: 305,
  sprintStaminaDrain: 26,
  staminaRegen: 20,
  maxStamina: 100,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 100 / 240, // a full belly lasts four minutes on its own
  hungerNearFireFactor: 0.5, // warmth by the fire slows the drain
  healthRegenPerSecond: 2.5, // only while well fed and unhurt for a while
  healthRegenHungerGate: 60,
  healthRegenDelay: 5,
  starveDamagePerSecond: 4,
  berryFood: 30,

  // Gathering. Hold E (or hold the mouse) beside a node; a ring fills, then it yields.
  gatherRange: 78,
  gatherSeconds: 0.8,
  treeHits: 3,
  treeYieldWood: 2,
  rockHits: 2,
  rockYieldStone: 2,
  bushHits: 3,
  bushYieldBerry: 2,
  flintHits: 1,
  flintYield: 2,
  glowcapHits: 2,
  glowcapYield: 2,
  glowLightRadius: 72, // a scattered glowcap's safe glow, smaller than a fire's
  glowLightSeconds: 45,

  // The hatchet. Click or Space swings; two hits drop a Gloomhound.
  swingRange: 82,
  swingArc: 1.9, // radians, centred on the facing
  swingCooldown: 0.38,
  swingDamage: 1,

  // Gloomhounds, the night threat. They will not cross a lit campfire's glow,
  // and a palisade stops them cold — the fire is the answer to the night.
  houndRadius: 17,
  houndSpeed: 185,
  houndLungeSpeed: 330,
  houndHealth: 2,
  houndBiteDamage: 12,
  houndBiteCooldown: 1.0,
  houndChaseRange: 330,
  houndBiteRange: 56,
  houndFireRepelRadius: 148, // a lit fire's glow they refuse to enter
  houndsNight1: 2,
  houndsNight2: 3,

  // Building. The campfire is the night's answer; the palisade is its wall;
  // the Beacon is the win, and it only rises on the old stone circle.
  campfireFuelSeconds: 75,
  campfireMaxFuel: 120,
  stokeFuelSeconds: 30,
  campfireLightRadius: 150,
  palisadeRadius: 24,
  beaconBuildRange: 110,
  beaconWinSeconds: 2.5,

  // Crafting recipes: what each build costs.
  recipes: {
    campfire: { wood: 3, stone: 2, label: 'Campfire', key: '1' },
    palisade: { wood: 2, label: 'Palisade', key: '2' },
    beacon: { wood: 10, stone: 6, flint: 2, label: 'Beacon', key: '3' },
    snare: { wood: 2, fang: 1, label: 'Snare', key: '4' },
  },

  // A snare holds one hound fast so a single swing finishes it.
  snareRadius: 42,
  snareHoldSeconds: 6,

  // Weather on the Ashen Coast: drifting ash, and gusts that bend the trees.
  ashParticles: 90,
  gustEverySeconds: 22,
  gustDurationSeconds: 6,

  // Look. All art is drawn from these colours — no image files anywhere.
  colors: {
    grass: '#5d7a3c',
    grassDry: '#7d8446',
    sand: '#c2a878',
    waterDeep: '#1d4e5f',
    waterShallow: '#2e6f7e',
    pine: '#2f5230',
    pineSnow: '#3d6b3a',
    rock: '#8a8d90',
    rockDark: '#5f6266',
    berryBush: '#3f6b2f',
    berry: '#c0392b',
    flint: '#b8c4cc',
    fireCore: '#ffd166',
    fireMid: '#ef8354',
    fireEdge: '#bc4b1f',
    beaconStone: '#9aa0a6',
    hudPanel: 'rgba(12, 18, 14, 0.72)',
    hudText: '#f2e8d5',
    hudDim: '#b9ac93',
    danger: '#e74c3c',
    gold: '#f0b429',
  },
};
