// Emberkeep — the Ashen Coast's weather. The sky is a system, not a backdrop:
// clear skies, ashfall that greys the world and slows the hounds, and gales
// that bend the pines. Ashfall also feeds the berry bushes — the island gives
// back what the sky takes.
import { CONFIG } from './config.js';

const C = CONFIG;

export function createWeather() {
  return {
    kind: 'clear', // clear | ashfall | gale
    timer: 26, // seconds until the next change
    duration: 0, // seconds left of the current event
    fog: 0, // 0..1, eased toward the event's target
  };
}

// Roll the weather forward. Returns an event line for the toast when the sky turns.
export function updateWeatherState(weather, world, dt, rng) {
  if (weather.duration > 0) {
    weather.duration -= dt;
    if (weather.duration <= 0) {
      weather.kind = 'clear';
      weather.timer = rng.range(24, 40);
      return 'The sky clears over the Ashen Coast';
    }
  } else {
    weather.timer -= dt;
    if (weather.timer <= 0) {
      const roll = rng.next();
      if (roll < 0.45) {
        weather.kind = 'ashfall';
        weather.duration = 12;
        // Ash feeds the bushes: every living bush regrows one berry.
        for (const b of world.bushes) if (b.hits < b.maxHits) b.hits += 1;
        return 'Ashfall — grey snow, and the bushes drink it in';
      }
      weather.kind = 'gale';
      weather.duration = 8;
      return 'A gale comes off the sea — hold your hat';
    }
  }
  const target = weather.kind === 'ashfall' ? 0.55 : weather.kind === 'gale' ? 0.12 : 0;
  weather.fog += (target - weather.fog) * Math.min(1, dt * 0.8);
  return null;
}

// How fast the hounds run in this weather.
export function houndSpeedFactor(weather) {
  return weather.kind === 'ashfall' ? 0.8 : 1;
}
