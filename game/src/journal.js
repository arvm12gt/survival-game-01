// Emberkeep — the warden's tasks. A short quest chain turns the 3-minute arc
// into a readable plan: gather, build the fire, survive the first night, find
// flint, light the Beacon. Each task knows how to tell when it is done and how
// far along it is, so the HUD can show progress honestly.
export const QUESTS = [
  {
    id: 'wood',
    text: 'Gather Wood',
    goal: 4,
    progress: (g) => Math.min(g.stats.wood, 4),
    done: (g) => g.stats.wood >= 4,
  },
  {
    id: 'stone',
    text: 'Gather Stone',
    goal: 2,
    progress: (g) => Math.min(g.stats.stone, 2),
    done: (g) => g.stats.stone >= 2,
  },
  {
    id: 'fire',
    text: 'Build a Campfire',
    goal: 1,
    progress: (g) => (g.world.campfires.length > 0 ? 1 : 0),
    done: (g) => g.world.campfires.length > 0,
  },
  {
    id: 'night',
    text: 'Survive Night 1',
    goal: 1,
    progress: (g) => (g.day >= 2 ? 1 : 0),
    done: (g) => g.day >= 2,
  },
  {
    id: 'flint',
    text: 'Find Flint',
    goal: 2,
    progress: (g) => Math.min(g.stats.flint, 2),
    done: (g) => g.stats.flint >= 2,
  },
  {
    id: 'beacon',
    text: 'Light the Beacon',
    goal: 1,
    progress: (g) => (g.world.beacon?.lit ? 1 : 0),
    done: (g) => !!g.world.beacon?.lit,
  },
];

export function questsDone(game) {
  return QUESTS.filter((q) => q.done(game)).length;
}
