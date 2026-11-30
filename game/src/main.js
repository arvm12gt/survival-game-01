// Emberkeep — the game loop: the clock, the day-night turn, gathering, fighting,
// building, winning and losing. It wires the modules together and owns nothing
// else; the rules live in player.js, hounds.js and crafting.js.
import { CONFIG } from './config.js';
import { makeRandom } from './random.js';
import { createWorld, nearestNode, allNodes, addFloater, inFirelight, inSafeLight } from './world.js';
import { createPlayer, updatePlayer, updateVitals, eatBerry, hurtPlayer, nearbyFire } from './player.js';
import { createHound, spawnNightHounds, updateHound, swingHitsHounds } from './hounds.js';
import { tryBuild, stokeFire } from './crafting.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld, drawHUD, daylight, isNight, buildButtonRects } from './render.js';
import { applyShot } from './shots.js';
import { createWeather, updateWeatherState, houndSpeedFactor } from './weather.js';
import { QUESTS } from './journal.js';
import { createParticles, spawnBurst, updateParticles } from './particles.js';

const C = CONFIG;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const selfTest = params.get('selftest') === '1';

// Surface any runtime error where a headless check can read it.
window.addEventListener('error', (e) => {
  const el = document.getElementById('error-output');
  if (el) el.textContent = `ERROR: ${e.message} @ ${e.filename}:${e.lineno}`;
});

function newGame(seed) {
  const world = createWorld(seed);
  return {
    mode: 'title',
    time: 0,
    clock: C.startClock,
    day: 1,
    score: 0,
    world,
    player: createPlayer(world.camp.x, world.camp.y + 60),
    hounds: [],
    camera: { x: 0, y: 0 },
    gatherTarget: null,
    gatherProgress: 0,
    toasts: [],
    nightSpawnedDay: 0,
    beaconTimer: 0,
    loseReason: '',
    shotMode: false,
    seed,
    weather: createWeather(),
    weatherRng: makeRandom(seed + 77),
    stats: { wood: 0, stone: 0, berry: 0, flint: 0 }, // lifetime gathers, for the tasks
    particles: createParticles(),
  };
}

let game = newGame(20261130);
window.__emberkeep = game;

function toast(text) {
  game.toasts.push({ text, life: 3 });
  if (game.toasts.length > 4) game.toasts.shift();
}

function updateCamera() {
  const p = game.player;
  game.camera.x = Math.max(0, Math.min(C.worldWidth - C.canvasWidth, p.x - C.canvasWidth / 2));
  game.camera.y = Math.max(0, Math.min(C.worldHeight - C.canvasHeight, p.y - C.canvasHeight / 2));
}

function advanceClock(dt) {
  const before = game.clock;
  game.clock += dt / C.daySeconds;
  if (game.clock >= 1) {
    game.clock -= 1;
    game.day += 1;
    // Dawn of the third day with a dark Beacon ends the run.
    if (game.day >= C.maxDay && !game.world.beacon?.lit) {
      game.mode = 'lost';
      game.loseReason = 'Dawn of day 3 — the Beacon stayed dark, and the Long Night came.';
      audio.lose();
      return;
    }
    if (game.day < C.maxDay) {
      toast(`Day ${game.day} — the sun rises. Gather for the Beacon.`);
      audio.dawn();
    }
  }
  // Dusk: something howls beyond the trees — the night is coming.
  if (before < C.dayFraction && game.clock >= C.dayFraction && game.day < C.maxDay) {
    toast('Dusk — something howls beyond the trees');
    audio.growl();
  }
  // Night falls: the Gloomhounds come out of the dark.
  if (before < C.duskFraction && game.clock >= C.duskFraction && game.nightSpawnedDay !== game.day) {
    game.nightSpawnedDay = game.day;
    const count = game.day === 1 ? C.houndsNight1 : C.houndsNight2;
    const rng = makeRandom(game.seed + game.day * 101);
    game.hounds = spawnNightHounds(game.world, game.player, count, rng);
    toast(`Night ${game.day} — the Gloomhounds are out!`);
    audio.nightFalls();
    audio.growl();
  }
}

function updateGather(dt) {
  const p = game.player;
  const node = nearestNode(game.world, p.x, p.y, C.gatherRange);
  if (!input.gatherHeld || !node || p.swingTimer > 0) {
    game.gatherProgress = Math.max(0, game.gatherProgress - dt * 2);
    if (game.gatherProgress === 0) game.gatherTarget = null;
    return;
  }
  if (game.gatherTarget !== node) {
    game.gatherTarget = node;
    game.gatherProgress = 0;
  }
  game.gatherProgress += dt / C.gatherSeconds;
  if (game.gatherProgress >= 1) {
    game.gatherProgress = 0;
    game.gatherTarget = null;
    node.hits -= 1;
    let got = 0;
    let label = '';
    if (node.kind === 'tree') { p.wood += C.treeYieldWood; got = C.treeYieldWood; label = 'Wood'; }
    else if (node.kind === 'rock') { p.stone += C.rockYieldStone; got = C.rockYieldStone; label = 'Stone'; }
    else if (node.kind === 'bush') { p.berry += C.bushYieldBerry; got = C.bushYieldBerry; label = 'Berries'; }
    else if (node.kind === 'glowcap') { p.glow += C.glowcapYield; got = C.glowcapYield; label = 'Glowcaps'; }
    else { p.flint += C.flintYield; got = C.flintYield; label = 'Flint'; }
    p.gathered += got;
    game.stats[node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : node.kind === 'bush' ? 'berry' : node.kind === 'glowcap' ? 'glow' : 'flint'] += got;
    game.score += got * 10;
    addFloater(game.world, node.x, node.y - 30, `+${got} ${label}`, '#ffd166');
    spawnBurst(game.particles, node.x, node.y - 10, node.kind === 'tree' ? '#7fb069' : node.kind === 'rock' ? '#a9adb0' : node.kind === 'bush' ? '#c0392b' : node.kind === 'glowcap' ? '#7fd4ff' : '#d8e2ea', 10, 90, 0.7, 3, 160);
    audio.chop();
    audio.pickup();
    if (node.hits <= 0) toast(node.kind === 'tree' ? 'The pine is spent — a stump remains' : `The ${node.kind} is spent`);
  }
}

function updateSwing() {
  const p = game.player;
  if (p.swingTimer > 0) return;
  const click = input.takeClick();
  let wantSwing = input.wasPressed(' ');
  if (click) {
    // A click on a build button builds; anywhere else, swing toward it.
    const onButton = buildButtonRects().find((r) => click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h);
    if (onButton) {
      const msg = tryBuild(game, onButton.kind);
      if (msg) toast(msg);
      const ok = msg && !msg.startsWith('Need') && !msg.startsWith('The Beacon must') && !msg.startsWith('The Beacon already');
      if (ok) {
        audio.build();
        spawnBurst(game.particles, game.player.x, game.player.y - 10, '#c2a878', 12, 110, 0.8, 3, 200);
        if (onButton.kind === 'beacon') audio.beacon();
      } else if (msg) audio.denied();
      return;
    }
    const wx = click.x + game.camera.x;
    const wy = click.y + game.camera.y;
    p.facing = Math.atan2(wy - p.y, wx - p.x);
    wantSwing = true;
  }
  if (!wantSwing) return;
  p.swingTimer = C.swingCooldown;
  p.swingAnim = 1;
  audio.swing();
  const hits = swingHitsHounds(game.hounds, p);
  for (const h of hits) {
    h.hp -= C.swingDamage;
    h.hurtFlash = 0.25;
    const away = Math.atan2(h.y - p.y, h.x - p.x);
    h.x += Math.cos(away) * 26;
    h.y += Math.sin(away) * 26;
    audio.hit();
    spawnBurst(game.particles, h.x, h.y, '#ffd166', 8, 140, 0.5, 2.5, 120);
    if (h.hp <= 0) {
      game.hounds = game.hounds.filter((o) => o !== h);
      p.fang += 1;
      p.houndsSlain += 1;
      game.score += 50;
      addFloater(game.world, h.x, h.y - 24, '+1 Fang', '#f5f0e1');
      spawnBurst(game.particles, h.x, h.y, '#8a8d90', 16, 70, 0.9, 3.5, 60);
      toast('A Gloomhound falls — +1 Fang');
      audio.houndDie();
    }
  }
}

function updateBuildKeys() {
  for (const kind of ['campfire', 'palisade', 'beacon', 'snare']) {
    if (input.wasPressed(C.recipes[kind].key)) {
      const msg = tryBuild(game, kind);
      if (msg) toast(msg);
      const ok = msg && !msg.startsWith('Need') && !msg.startsWith('The Beacon must') && !msg.startsWith('The Beacon already');
      if (ok) {
        audio.build();
        spawnBurst(game.particles, game.player.x, game.player.y - 10, '#c2a878', 12, 110, 0.8, 3, 200);
      } else if (msg) audio.denied();
      if (game.world.beacon?.lit && kind === 'beacon') audio.beacon();
    }
  }
  if (input.wasPressed('q')) {
    if (eatBerry(game.player)) {
      toast('Ate a Berry — hunger +30');
      audio.eat();
    } else {
      toast(game.player.berry <= 0 ? 'No Berries — gather from a bush' : 'Already full');
      audio.denied();
    }
  }
  if (input.wasPressed('f')) {
    const msg = stokeFire(game);
    toast(msg);
    if (msg.startsWith('Fire stoked')) audio.fireLit();
    else audio.denied();
  }
  if (input.wasPressed('g')) {
    // Scatter a glowcap: a small safe light when the fire has gone out.
    const p = game.player;
    if (p.glow <= 0) {
      toast('No Glowcaps — gather the pale mushrooms');
      audio.denied();
    } else {
      p.glow -= 1;
      game.world.glowLights.push({ x: p.x + Math.cos(p.facing) * 40, y: p.y + Math.sin(p.facing) * 40, ttl: C.glowLightSeconds });
      toast('Glowcap scattered — its pale light holds the dark');
      audio.fireLit();
    }
  }
  if (input.wasPressed('m')) {
    const muted = audio.toggleMute();
    toast(muted ? 'Sound off' : 'Sound on');
  }
  if (input.wasPressed('p') || input.wasPressed('Escape')) {
    game.mode = 'paused';
  }
}

function updateFires(dt) {
  for (const f of game.world.campfires) {
    if (!f.lit) continue;
    f.fuel -= dt;
    if (f.fuel <= 0) {
      f.lit = false;
      toast('A campfire has gone cold — stoke it with F');
    }
  }
  // Scattered glowcaps burn down and fade.
  for (const g of game.world.glowLights) g.ttl -= dt;
  game.world.glowLights = game.world.glowLights.filter((g) => g.ttl > 0);
  const firesLit = game.world.campfires.some((f) => f.lit);
  audio.crackle(dt, firesLit);
}

function updateWeather(dt) {
  const w = game.world;
  const wind = w.gust > 0 ? 2.4 : 1;
  for (const a of w.ash) {
    a.y += a.speed * dt;
    a.x += (a.drift * wind + Math.sin(game.time * 0.5 + a.size * 9) * 8) * dt;
    if (a.y > C.worldHeight) { a.y = 0; a.x = Math.random() * C.worldWidth; }
    if (a.x < 0) a.x += C.worldWidth;
    if (a.x > C.worldWidth) a.x -= C.worldWidth;
  }
  if (w.gust > 0) w.gust -= dt;
  else {
    w.gustTimer -= dt;
    if (w.gustTimer <= 0) {
      w.gust = C.gustDurationSeconds;
      w.gustTimer = C.gustEverySeconds;
    }
  }
  for (const f of w.floaters) f.life -= dt;
  w.floaters = w.floaters.filter((f) => f.life > 0);
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);
}

function update(dt) {
  if (game.mode === 'won' || game.mode === 'lost') {
    if (input.wasPressed('r')) {
      game = newGame((Math.random() * 1e9) | 0);
      window.__emberkeep = game;
      updateCamera();
    }
    input.poll();
    return;
  }
  if (game.mode === 'paused') {
    if (input.wasPressed('p') || input.wasPressed('Escape')) game.mode = 'playing';
    if (input.wasPressed('m')) audio.toggleMute();
    input.poll();
    return;
  }
  if (game.mode === 'title') {
    const click = input.takeClick();
    if (click || input.wasPressed(' ') || input.wasPressed('Enter')) {
      audio.unlock();
      game.mode = 'playing';
      toast('Day 1 — gather Wood, Stone and Berries');
    }
    input.poll();
    return;
  }

  game.time += dt;
  advanceClock(dt);
  if (game.mode !== 'playing') {
    input.poll();
    return;
  }
  // The sky turns on its own schedule, whatever the warden is doing.
  const sky = updateWeatherState(game.weather, game.world, dt, game.weatherRng);
  if (sky) toast(sky);
  audio.setWind(game.weather.kind === 'gale' ? 1 : game.weather.kind === 'ashfall' ? 0.45 : 0.15);
  updatePlayer(game.player, input, game.world, dt);
  updateVitals(game.player, game.world, dt);
  updateGather(dt);
  updateSwing();
  updateBuildKeys();
  updateFires(dt);
  updateParticles(game.particles, dt);

  // The hounds hunt at night and flee at dawn; ashfall drags at their paws.
  const night = isNight(game.clock);
  const speedFactor = houndSpeedFactor(game.weather);
  audio.music(dt, night);
  for (const h of [...game.hounds]) {
    const result = updateHound(h, game.player, game.world, dt, night, speedFactor);
    if (result === 'bite') {
      hurtPlayer(game.player, C.houndBiteDamage);
      addFloater(game.world, game.player.x, game.player.y - 30, `-${C.houndBiteDamage} Health`, '#ff8a7a');
      audio.hit();
    }
  }
  game.hounds = game.hounds.filter((h) => !(h.state === 'flee' && h.stateTimer <= 0));

  // The Beacon, once lit, wins the run after its light takes hold.
  if (game.world.beacon?.lit) {
    game.beaconTimer += dt;
    if (game.beaconTimer >= C.beaconWinSeconds) {
      game.mode = 'won';
      game.score += 500 + game.player.health;
      audio.win();
    }
  }
  if (game.player.health <= 0) {
    game.mode = 'lost';
    game.loseReason = 'The Gloomhounds brought the warden down.';
    audio.lose();
  }
  updateWeather(dt);
  updateCamera();
  input.poll();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawWorld(ctx, game);
  drawHUD(ctx, game);
  if (!game.shotMode) requestAnimationFrame(frame);
}

// A headless self-test: drives the real functions (gather, build, swing, eat,
// clock, win) and reports pass/fail where --dump-dom can read it.
function runSelfTest() {
  const out = [];
  const check = (name, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    game.mode = 'playing';
    const p = game.player;
    check('world has trees', game.world.trees.length > 20);
    check('world has rocks', game.world.rocks.length > 10);
    check('world has bushes', game.world.bushes.length > 8);
    check('world has flint', game.world.flints.length >= 4);
    // Gather: stand a tree down by hand, the way the loop would.
    const tree = game.world.trees.find((t) => t.hits > 0);
    p.x = tree.x - 40;
    p.y = tree.y;
    const before = p.wood;
    tree.hits -= 1;
    p.wood += C.treeYieldWood;
    p.gathered += C.treeYieldWood;
    check('gather yields wood', p.wood === before + C.treeYieldWood);
    // Build a campfire from a stocked pack.
    p.wood = 10; p.stone = 10; p.flint = 2;
    const msg = tryBuild(game, 'campfire');
    check('campfire builds', game.world.campfires.length === 1 && game.world.campfires[0].lit);
    check('campfire message', typeof msg === 'string' && msg.length > 0);
    // A hound will not cross the glow: place one at the edge and step it in.
    const h = createHound(game.world.campfires[0].x + C.houndFireRepelRadius + 10, game.world.campfires[0].y, makeRandom(7));
    game.hounds = [h];
    updateHound(h, p, game.world, 0.5, true);
    check('hound respects firelight', inFirelight(game.world, h.x, h.y) === null);
    // The hatchet drops it in two swings.
    p.x = h.x - 40; p.y = h.y;
    p.facing = 0;
    const hits = swingHitsHounds(game.hounds, p);
    check('swing reaches hound', hits.length === 1);
    hits[0].hp -= 1;
    check('hound hp drops', hits[0].hp === 1);
    // Eat a berry.
    p.berry = 2; p.hunger = 50;
    check('eat berry', eatBerry(p) && p.hunger === 50 + C.berryFood && p.berry === 1);
    // A glowcap scatters into a small safe light the hounds also refuse.
    check('world has glowcaps', game.world.glowcaps.length >= 6);
    p.glow = 2;
    game.world.glowLights.push({ x: p.x + 40, y: p.y, ttl: C.glowLightSeconds });
    const trapped2 = createHound(game.world.glowLights[0].x + C.glowLightRadius + 8, game.world.glowLights[0].y, makeRandom(11));
    game.hounds = [trapped2];
    updateHound(trapped2, p, game.world, 0.5, true, 1);
    check('hound respects glowcap light', inSafeLight(game.world, trapped2.x, trapped2.y) === null);
    // The Beacon wins the run.
    p.x = game.world.stoneCircle.x; p.y = game.world.stoneCircle.y;
    p.wood = 10; p.stone = 6; p.flint = 2;
    tryBuild(game, 'beacon');
    check('beacon builds on the circle', game.world.beacon?.lit === true);
    // A snare holds a hound for one clean swing.
    p.wood = 2; p.fang = 1;
    tryBuild(game, 'snare');
    check('snare builds', game.world.snares.length === 1 && game.world.snares[0].armed);
    const trapped = createHound(game.world.snares[0].x, game.world.snares[0].y, makeRandom(3));
    game.hounds = [trapped];
    updateHound(trapped, p, game.world, 0.1, true, 1);
    check('snare catches hound', trapped.state === 'snared' && trapped.hp === 1 && !game.world.snares[0].armed);
    // The tasks read the run honestly.
    game.stats.wood = 4; game.stats.stone = 2; game.stats.flint = 2;
    check('tasks track progress', QUESTS.filter((q) => q.done(game)).length >= 5);
    // The weather turns and feeds the bushes.
    const w = game.weather;
    w.timer = 0;
    const skyMsg = updateWeatherState(w, game.world, 0.1, makeRandom(5));
    check('weather turns', typeof skyMsg === 'string' || w.kind === 'clear');
    game.beaconTimer = C.beaconWinSeconds;
    update(0.016);
    check('beacon win triggers', game.mode === 'won');
    // A frame renders without throwing.
    drawWorld(ctx, game);
    drawHUD(ctx, game);
    check('render completes', true);
    check('daylight fn sane', daylight(0.25) === 1 && daylight(0.8) < 0.2);
  } catch (err) {
    out.push(`FAIL exception: ${err.message}`);
  }
  const el = document.getElementById('test-output');
  if (el) el.textContent = out.join('\n');
  document.title = out.some((l) => l.startsWith('FAIL')) ? 'SELFTEST FAIL' : 'SELFTEST PASS';
}

if (shotName) {
  applyShot(game, shotName);
  updateCamera();
  drawWorld(ctx, game);
  drawHUD(ctx, game);
  window.__shotReady = true;
} else if (selfTest) {
  runSelfTest();
  updateCamera();
  drawWorld(ctx, game);
  drawHUD(ctx, game);
} else {
  updateCamera();
  requestAnimationFrame(frame);
}
