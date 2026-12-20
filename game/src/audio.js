'use strict';
/* BANDA NUTMEG RUN 1936 — audio.js
   Procedural WebAudio: twin-engine drone tied to throttle, wind rush tied
   to airspeed, gold-ring chime, water splash, radio blip, thunder crack
   and stall horn. Starts only after the first user gesture, M mutes, and
   screenshot mode never makes a sound. No audio files, no network. */

const AudioEngine = {
  ctx: null, master: null, engineOsc: null, engineOsc2: null, engineGain: null,
  windGain: null, muted: false, started: false,
  start() {
    if (this.started || (typeof SHOT_MODE !== 'undefined' && SHOT_MODE)) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    const mkOsc = (type, freq) => {
      const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq; return o;
    };
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    this.engineOsc = mkOsc('sawtooth', 74);
    this.engineOsc2 = mkOsc('square', 37);
    this.engineOsc.connect(lp); this.engineOsc2.connect(lp);
    lp.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    const noiseLen = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0.0;
    noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
    this.started = true;
  },
  updateFlightSound(throttle, speedKmh, flying) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 52 + throttle * 66 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.12);
    this.engineOsc2.frequency.setTargetAtTime(rpm / 2, t, 0.12);
    this.engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.2);
    this.windGain.gain.setTargetAtTime(flying ? clampNum(speedKmh / 260, 0, 1) * 0.055 : 0, t, 0.25);
  },
  tone(freq, durS, type, gain, slideTo) {
    if (!this.started || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + durS);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + durS);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + durS + 0.02);
  },
  ringChime() { this.tone(1318, 0.32, 'sine', 0.14); this.tone(1975, 0.42, 'sine', 0.09); },
  radioBlip() { this.tone(880, 0.09, 'square', 0.045); setTimeout(() => this.tone(1174, 0.09, 'square', 0.04), 110); },
  stallHorn() { this.tone(392, 0.22, 'square', 0.07); },
  splash(big) {
    if (!this.started || this.muted) return;
    const t = this.ctx.currentTime;
    const len = this.ctx.sampleRate * (big ? 0.9 : 0.45);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = big ? 700 : 1200;
    const g = this.ctx.createGain(); g.gain.value = big ? 0.3 : 0.16;
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(t);
  },
  thunder() { this.splash(true); this.tone(58, 1.1, 'sine', 0.2, 34); },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 'triangle', 0.13), i * 150)); },
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },
};
