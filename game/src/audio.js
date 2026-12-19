// audio.js — everything is synthesised: a gamelan-ish pentatonic pluck for
// gates and menus, a puttering engine, and monsoon wind noise. No audio files.

const PELOG = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;
  let noteIndex = 0;

  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(master);
    windSource.start();
    return true;
  }

  // A struck bronze key: bright partials, long shimmering decay.
  function gamelanNote(frequency, when, volume) {
    if (!ctx) return;
    for (const [ratio, gain] of [[1, 1], [2.76, 0.45], [5.4, 0.16]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency * ratio;
      const env = ctx.createGain();
      env.gain.setValueAtTime(volume * gain, when);
      env.gain.exponentialRampToValueAtTime(0.0001, when + 1.6);
      osc.connect(env).connect(master);
      osc.start(when);
      osc.stop(when + 1.7);
    }
  }

  return {
    unlock() { ensureContext(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    isMuted() { return muted; },
    gateChime(centred) {
      if (!ensureContext()) return;
      const now = ctx.currentTime;
      gamelanNote(PELOG[noteIndex % PELOG.length], now, 0.22);
      if (centred > 0.7) gamelanNote(PELOG[(noteIndex + 4) % PELOG.length], now + 0.09, 0.18);
      noteIndex++;
    },
    cargoThud() {
      if (!ensureContext()) return;
      gamelanNote(130.8, ctx.currentTime, 0.3);
      gamelanNote(196.0, ctx.currentTime + 0.12, 0.22);
    },
    fanfare() {
      if (!ensureContext()) return;
      const now = ctx.currentTime;
      [0, 2, 4, 7, 4, 7].forEach((step, i) => gamelanNote(PELOG[step], now + i * 0.16, 0.24));
    },
    stallBuzz() {
      if (!ensureContext()) return;
      gamelanNote(110, ctx.currentTime, 0.12);
    },
    updateEngine(throttle, speed, flying) {
      if (!ctx || !engineOsc) return;
      const now = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + throttle * 95, now, 0.1);
      engineGain.gain.setTargetAtTime(flying ? 0.015 + throttle * 0.05 : 0, now, 0.15);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speed / 900) : 0, now, 0.2);
    },
  };
}
