// Emberkeep — every sound is synthesized at run time with the Web Audio API.
// No audio files are shipped; the island's wind, chops and howls are oscillators
// and filtered noise, built fresh on the first user gesture.
export function createAudio() {
  let ctx = null;
  let master = null;
  let crackleTimer = 0;
  let windGain = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;
  // A slow, sparse progression: bright by day, low and hollow at night.
  const dayChords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [146.8, 220, 293.7]];
  const nightChords = [[110, 164.8, 220], [98, 146.8, 196], [110, 130.8, 164.8], [82.4, 123.5, 164.8]];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    // Call on the first gesture so the browser unlocks audio.
    unlock() {
      if (ensure()) startWind();
    },

    // Mute or unmute everything at once; returns the new state.
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
    get muted() { return muted; },

    chop() { noiseBurst(0.09, 0.3, 500); tone(140, 0.08, 'triangle', 0.18, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.16, 990); },
    eat() { tone(420, 0.1, 'sine', 0.15, 300); tone(520, 0.12, 'sine', 0.12, 380); },
    swing() { noiseBurst(0.12, 0.14, 2400); },
    hit() { tone(220, 0.12, 'square', 0.16, 90); noiseBurst(0.08, 0.2, 700); },
    houndDie() { tone(300, 0.35, 'sawtooth', 0.14, 60); },
    growl() { tone(82, 0.7, 'sawtooth', 0.1, 55); tone(110, 0.7, 'sawtooth', 0.07, 70); },
    build() { tone(330, 0.1, 'triangle', 0.18); tone(495, 0.14, 'triangle', 0.16); },
    denied() { tone(180, 0.16, 'square', 0.12, 120); },
    fireLit() { noiseBurst(0.4, 0.2, 1400); tone(520, 0.3, 'sine', 0.1, 780); },
    nightFalls() { tone(196, 0.9, 'sine', 0.14, 98); tone(147, 1.1, 'sine', 0.1, 73); },
    dawn() { tone(392, 0.5, 'sine', 0.12, 587); tone(523, 0.6, 'sine', 0.1, 784); },
    beacon() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, 0.7, 'sine', 0.16), i * 140);
      });
    },
    win() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        setTimeout(() => tone(f, 0.9, 'triangle', 0.15), i * 160);
      });
    },
    lose() { tone(220, 1.4, 'sine', 0.14, 55); },

    // A soft crackle while a campfire burns — called by the loop, throttled here.
    crackle(dt, firesLit) {
      if (!firesLit || !ctx) return;
      crackleTimer -= dt;
      if (crackleTimer <= 0) {
        crackleTimer = 0.12 + Math.random() * 0.25;
        noiseBurst(0.05, 0.05, 1800);
      }
    },

    // The wind follows the weather: a low looped breath that rises in a gale.
    setWind(level) {
      if (windGain && ctx) windGain.gain.setTargetAtTime(0.02 + level * 0.1, ctx.currentTime, 0.6);
    },

    // One slow note at a time from the day or night progression, called by the
    // loop; quiet enough to sit under the wind.
    music(dt, night) {
      if (!ctx) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer = night ? 2.6 : 1.7;
      const chords = night ? nightChords : dayChords;
      const chord = chords[Math.floor(musicStep / 3) % chords.length];
      const note = chord[musicStep % 3];
      musicStep += 1;
      tone(note, 2.2, 'sine', 0.045);
      if (musicStep % 6 === 0) tone(note * 2, 1.4, 'triangle', 0.02);
    },
  };

  // A looped wash of filtered noise, started once the browser unlocks audio.
  function startWind() {
    if (windGain || !ctx) return;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    windGain = ctx.createGain();
    windGain.gain.value = 0.02;
    src.connect(filter);
    filter.connect(windGain);
    windGain.connect(master);
    src.start();
  }
}
