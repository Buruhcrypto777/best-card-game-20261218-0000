// Procedural WebAudio: soft glasshouse ambience and tactile card sounds,
// synthesised live so the game ships no audio files and works fully offline.

export function createAudioDeck() {
  let ctx = null;
  let master = null;
  let muted = false;
  let ambientTimer = null;
  let ambientStep = 0;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  /** One enveloped oscillator note with an optional pitch glide. */
  function tone(freq, { type = 'sine', seconds = 0.18, gain = 0.16, slideTo = null, delay = 0 } = {}) {
    if (!ensureContext()) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + seconds);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  /** Filtered noise burst for card slides, thumps and leaf rustle. */
  function noise({ seconds = 0.12, gain = 0.1, from = 2400, to = 500, delay = 0 } = {}) {
    if (!ensureContext()) return;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), start + seconds);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
  }

  const sounds = {
    deal() { noise({ seconds: 0.09, gain: 0.06, from: 3200, to: 900 }); },
    select() { tone(660, { type: 'triangle', seconds: 0.07, gain: 0.07 }); },
    play() { noise({ seconds: 0.14, gain: 0.12, from: 1800, to: 300 }); tone(196, { type: 'triangle', seconds: 0.16, gain: 0.14, slideTo: 147 }); },
    attack() { noise({ seconds: 0.1, gain: 0.14, from: 900, to: 180 }); tone(140, { type: 'square', seconds: 0.1, gain: 0.06, slideTo: 80 }); },
    hurt() { tone(220, { type: 'sawtooth', seconds: 0.16, gain: 0.07, slideTo: 110 }); },
    heal() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'sine', seconds: 0.22, gain: 0.08, delay: i * 0.07 })); },
    ward() { tone(880, { type: 'sine', seconds: 0.2, gain: 0.08, slideTo: 1175 }); },
    death() { noise({ seconds: 0.25, gain: 0.1, from: 1200, to: 120 }); tone(98, { type: 'triangle', seconds: 0.3, gain: 0.12, slideTo: 55 }); },
    turn() { tone(392, { type: 'triangle', seconds: 0.12, gain: 0.08 }); tone(587, { type: 'triangle', seconds: 0.14, gain: 0.08, delay: 0.09 }); },
    draft() { [440, 554, 659, 880].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.2, gain: 0.09, delay: i * 0.08 })); },
    win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.42, gain: 0.12, delay: i * 0.13 })); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'sine', seconds: 0.45, gain: 0.11, delay: i * 0.17 })); },
    error() { tone(160, { type: 'square', seconds: 0.09, gain: 0.05 }); },
  };

  /** A slow pentatonic music-box loop under everything, kept very quiet. */
  function startAmbient() {
    if (ambientTimer || !ensureContext()) return;
    const scale = [262, 294, 330, 392, 440, 523, 587];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 2, 4, 6, 5, 4, 2];
    ambientTimer = setInterval(() => {
      if (muted || document.hidden) return;
      const freq = scale[pattern[ambientStep % pattern.length]];
      tone(freq, { type: 'sine', seconds: 1.6, gain: 0.028 });
      if (ambientStep % 4 === 0) tone(freq / 2, { type: 'triangle', seconds: 2.4, gain: 0.02 });
      ambientStep += 1;
    }, 1150);
  }

  return {
    play(name) {
      if (sounds[name]) sounds[name]();
    },
    unlock() {
      if (ensureContext()) startAmbient();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Silence everything when the tab hides, restore on return. */
    setSuspended(suspended) {
      if (!ctx) return;
      if (suspended && ctx.state === 'running') ctx.suspend();
      else if (!suspended && ctx.state === 'suspended') ctx.resume();
    },
  };
}
