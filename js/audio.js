/* Crimson Perimeter — tiny synthesized WebAudio sound engine (no audio assets). */
(() => {
  'use strict';
  let ctx = null, master = null, muted = false, noiseBuf = null;
  let lastAt = {};
  let amb = null, mixPan = 0;
  let ambProfile = { active: true, paused: false, rain: 0, snow: 0, sea: 0.75, battle: 0 };
  function makeNoise() {
    if (!ctx) return null;
    if (noiseBuf) return noiseBuf;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }
  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.2;
        if (ctx.createDynamicsCompressor) {
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4;
          comp.attack.value = 0.006; comp.release.value = 0.24;
          master.connect(comp); comp.connect(ctx.destination);
        } else {
          master.connect(ctx.destination);
        }
        buildAmbience();
        applyAmbience(0.5);
      } catch (_err) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function connectOut(node) {
    if (mixPan && ctx && ctx.createStereoPanner) {
      try {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, mixPan));
        node.connect(p); p.connect(master);
        return;
      } catch (_err) { /* fall through */ }
    }
    node.connect(master);
  }

  function makeAmbSource(filterType, freq, q, seconds) {
    const src = ctx.createBufferSource();
    const len = Math.floor(ctx.sampleRate * (seconds || 2.4));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const dat = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dat[i] = Math.random() * 2 - 1;
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter); filter.connect(gain); gain.connect(master); src.start();
    return { src, filter, gain };
  }

  function buildAmbience() {
    if (!ctx || amb) return;
    try {
      amb = {
        wind: makeAmbSource('bandpass', 360, 0.42),
        sea: makeAmbSource('bandpass', 560, 0.55),
        rain: makeAmbSource('bandpass', 2400, 0.35),
        snow: makeAmbSource('highpass', 4400, 0.35),
        battle: makeAmbSource('lowpass', 95, 0.5),
      };
    } catch (_err) { amb = null; }
  }

  function ambSet(param, value, tc) {
    if (!ctx) return;
    try { param.setTargetAtTime(value, ctx.currentTime, tc == null ? 0.5 : tc); } catch (_err) { param.value = value; }
  }

  function applyAmbience(tc) {
    if (!ctx || !amb) return;
    const p = ambProfile;
    const active = p.active ? 1 : 0.25;
    const quiet = p.paused ? 0.45 : 1;
    ambSet(amb.wind.gain.gain, 0.038 * active * quiet, tc);
    ambSet(amb.sea.gain.gain, 0.07 * (p.sea || 0) * active * quiet * (0.68 + 0.32 * Math.sin(performance.now() / 1700)), tc);
    ambSet(amb.rain.gain.gain, 0.085 * (p.rain || 0) * active * quiet, tc);
    ambSet(amb.snow.gain.gain, 0.02 * (p.snow || 0) * active * quiet, tc);
    ambSet(amb.battle.gain.gain, 0.13 * (p.battle || 0) * active, tc);
    ambSet(amb.wind.filter.frequency, (p.battle || 0) > 0.55 ? 300 : 380, tc);
    ambSet(amb.rain.filter.frequency, 2300 + 500 * (p.rain || 0), tc);
  }

  function ambience(profile) {
    if (profile && typeof profile === 'object') ambProfile = Object.assign({}, ambProfile, profile);
    applyAmbience(0.45);
  }

  function tone(freq, endFreq, dur, type, vol, delay) {
    const c = ensure();
    if (!c || !master) return;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol == null ? 0.12 : vol), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); connectOut(g);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, vol, filterType, freq, q, delay) {
    const c = ensure();
    if (!c || !master) return;
    const t = c.currentTime + (delay || 0);
    const src = c.createBufferSource();
    src.buffer = makeNoise();
    const f = c.createBiquadFilter();
    f.type = filterType || 'bandpass';
    f.frequency.setValueAtTime(freq || 1200, t);
    f.Q.value = q || 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol == null ? 0.12 : vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); connectOut(g);
    src.start(t); src.stop(t + dur + 0.03);
  }
  function throttle(name, ms) {
    const now = performance.now();
    if (now - (lastAt[name] || 0) < ms) return false;
    lastAt[name] = now;
    return true;
  }
  const sfx = function (name, opts) {
    opts = opts || {};
    const c = ensure();
    if (!c) return;
    const vol = opts.vol == null ? 1 : opts.vol;
    mixPan = opts.pan == null ? 0 : Math.max(-1, Math.min(1, opts.pan));
    switch (name) {
      case 'click': tone(520, 380, 0.045, 'square', 0.06 * vol); break;
      case 'select': tone(660, 880, 0.055, 'triangle', 0.09 * vol); break;
      case 'move': tone(360, 440, 0.05, 'triangle', 0.06 * vol); break;
      case 'deny': tone(190, 130, 0.12, 'square', 0.1 * vol); break;
      case 'build': tone(280, 520, 0.11, 'triangle', 0.09 * vol); break;
      case 'ready': tone(620, 880, 0.09, 'triangle', 0.11 * vol); tone(880, 1100, 0.12, 'triangle', 0.08 * vol, 0.09); break;
      case 'rifle':
        if (!throttle('rifle', 42)) break;
        noise(0.055, 0.055 * vol, 'bandpass', 2100, 0.7); tone(300, 120, 0.04, 'square', 0.035 * vol); break;
      case 'rocket':
        if (!throttle('rocket', 90)) break;
        noise(0.16, 0.07 * vol, 'bandpass', 900, 1.2); tone(220, 90, 0.15, 'sawtooth', 0.045 * vol); break;
      case 'cannon':
        if (!throttle('cannon', 70)) break;
        noise(0.15, 0.12 * vol, 'lowpass', 420, 1); tone(130, 45, 0.16, 'sawtooth', 0.08 * vol); break;
      case 'boom':
        if (!throttle('boom', 55)) break;
        noise(0.32, 0.16 * vol, 'lowpass', 320, 0.9); tone(95, 32, 0.3, 'sine', 0.1 * vol); break;
      case 'bigboom':
        noise(0.7, 0.24 * vol, 'lowpass', 240, 0.8); tone(75, 26, 0.65, 'sine', 0.18 * vol); noise(0.45, 0.1 * vol, 'bandpass', 900, 0.8, 0.05); break;
      case 'alert':
        tone(740, 740, 0.12, 'square', 0.07 * vol); tone(740, 740, 0.12, 'square', 0.07 * vol, 0.19); tone(560, 560, 0.16, 'square', 0.06 * vol, 0.38); break;
      case 'victory':
        [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.28, 'triangle', 0.13 * vol, i * 0.14)); break;
      case 'defeat':
        [330, 262, 196, 147].forEach((f, i) => tone(f, f * 0.9, 0.36, 'sawtooth', 0.09 * vol, i * 0.17)); break;
      case 'wave':
        [220, 294, 220, 294].forEach((f, i) => tone(f, f, 0.14, 'square', 0.055 * vol, i * 0.15)); break;
      case 'harvest':
        if (!throttle('harvest', 120)) break;
        tone(860, 1040, 0.045, 'triangle', 0.045 * vol); break;
      case 'comms':
        if (!throttle('comms', 130)) break;
        tone(1180, 1320, 0.035, 'square', 0.028 * vol); tone(900, 1040, 0.05, 'sine', 0.04 * vol, 0.055); break;
      case 'alarm':
        if (!throttle('alarm', 900)) break;
        tone(620, 620, 0.13, 'square', 0.06 * vol); tone(470, 470, 0.16, 'square', 0.055 * vol, 0.17); break;
      case 'beam':
        if (!throttle('beam', 70)) break;
        noise(0.2, 0.1 * vol, 'bandpass', 2600, 2.2); tone(1500, 420, 0.22, 'sawtooth', 0.055 * vol); tone(2400, 900, 0.14, 'sine', 0.05 * vol); break;
      case 'flame':
        if (!throttle('flame', 55)) break;
        noise(0.2, 0.085 * vol, 'lowpass', 700, 0.7); noise(0.07, 0.035 * vol, 'bandpass', 1700, 1); break;
      case 'thunder':
        if (!throttle('thunder', 120)) break;
        noise(0.6, 0.2 * vol, 'lowpass', 180, 0.7); tone(74, 34, 0.55, 'sine', 0.12 * vol); tone(900, 180, 0.16, 'sawtooth', 0.045 * vol); break;
      case 'orbital':
        noise(1.1, 0.26 * vol, 'lowpass', 260, 0.8); noise(0.7, 0.12 * vol, 'bandpass', 3000, 1.4); tone(1800, 120, 0.9, 'sine', 0.1 * vol); tone(90, 28, 0.9, 'sine', 0.2 * vol, 0.05); tone(2400, 600, 0.5, 'triangle', 0.05 * vol, 0.1); break;
      case 'superready':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.09 * vol, i * 0.11)); noise(0.35, 0.05 * vol, 'bandpass', 2600, 0.8, 0.05); break;
      case 'promote':
        tone(660, 880, 0.1, 'triangle', 0.09 * vol); tone(880, 1320, 0.16, 'triangle', 0.1 * vol, 0.1); break;
      case 'sell':
        [880, 740, 620, 494].forEach((f, i) => tone(f, f * 0.92, 0.12, 'square', 0.055 * vol, i * 0.06)); break;
      case 'reinforce':
        [392, 523, 659].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.08 * vol, i * 0.12)); break;
      case 'naval':
        if (!throttle('naval', 95)) break;
        noise(0.22, 0.14 * vol, 'lowpass', 520, 0.9); tone(150, 52, 0.25, 'sawtooth', 0.08 * vol); noise(0.35, 0.05 * vol, 'bandpass', 900, 0.7, 0.05); break;
      case 'airgun':
        if (!throttle('airgun', 50)) break;
        noise(0.06, 0.06 * vol, 'bandpass', 3000, 0.7); tone(520, 230, 0.045, 'square', 0.03 * vol); break;
      case 'bomb':
        if (!throttle('bomb', 100)) break;
        noise(0.16, 0.08 * vol, 'bandpass', 700, 1.1); tone(320, 120, 0.12, 'sawtooth', 0.035 * vol); break;
      case 'splash':
        if (!throttle('splash', 90)) break;
        noise(0.55, 0.17 * vol, 'lowpass', 900, 0.6); noise(0.35, 0.1 * vol, 'bandpass', 2400, 0.9, 0.05); tone(190, 70, 0.3, 'sine', 0.06 * vol); break;
      case 'flak':
        if (!throttle('flak', 60)) break;
        noise(0.14, 0.12 * vol, 'bandpass', 1200, 0.8); tone(170, 65, 0.12, 'square', 0.05 * vol); break;
      case 'thud':
        if (!throttle('thud', 50)) break;
        noise(0.08, 0.08 * vol, 'lowpass', 380, 0.8); tone(95, 50, 0.1, 'sine', 0.05 * vol); break;
      default: break;
    }
    mixPan = 0;
  };
  function setMuted(v) { muted = !!v; if (master) master.gain.value = muted ? 0 : 0.2; }
  // A small original field-command soundtrack: sparse bass pulse, snare and a minor motif.
  let musicTimer = null, musicGain = null, musicStep = 0, musicOn = false;
  const BASS = [55, 55, 65.41, 55, 49, 49, 58.27, 49, 55, 55, 65.41, 73.42, 65.41, 61.74, 55, 49];
  const PENT = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
  function musicTick() {
    if (!musicOn) return;
    const c = ensure();
    if (!c || !musicGain) return;
    const step = musicStep++ % 16;
    const t = c.currentTime;
    // kick / pulse
    if (step % 4 === 0) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
      g.gain.setValueAtTime(0.075, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.3);
    }
    // bass
    if (step % 2 === 0) {
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = BASS[step];
      f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.026, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      o.connect(f); f.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.4);
    }
    // hi-hat / rim
    if (step % 4 === 2) {
      const src = c.createBufferSource(); src.buffer = makeNoise();
      const f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'highpass'; f.frequency.value = 5200;
      g.gain.setValueAtTime(0.02, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      src.connect(f); f.connect(g); g.connect(musicGain); src.start(t); src.stop(t + 0.08);
    }
    // sparse motif every 4 bars
    if (step === 0 || step === 6 || step === 10) {
      const f0 = PENT[(musicStep + (step === 10 ? 2 : 0)) % PENT.length];
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f0, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.016, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.8);
    }
  }
  function startMusic() {
    if (musicOn || muted) return;
    const c = ensure();
    if (!c) return;
    if (!musicGain) { musicGain = c.createGain(); musicGain.gain.value = 0.42; musicGain.connect(master); }
    musicOn = true; musicStep = 0;
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = setInterval(musicTick, 235);
  }
  function stopMusic() { musicOn = false; if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
  window.CP = window.CP || {};
  window.CP.audio = { ensure, sfx, setMuted, ambience, startMusic, stopMusic };
})();
