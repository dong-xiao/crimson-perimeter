/* Crimson Perimeter — tiny synthesized WebAudio sound engine (no audio assets). */
(() => {
  'use strict';
  let ctx = null, master = null, muted = false, noiseBuf = null;
  let lastAt = {};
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
        master.connect(ctx.destination);
      } catch (_err) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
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
    o.connect(g); g.connect(master);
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
    src.connect(f); f.connect(g); g.connect(master);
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
      default: break;
    }
  };
  function setMuted(v) { muted = !!v; if (master) master.gain.value = muted ? 0 : 0.2; }
  window.CP = window.CP || {};
  window.CP.audio = { ensure, sfx, setMuted };
})();
