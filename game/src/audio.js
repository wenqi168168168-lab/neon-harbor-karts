// Procedural WebAudio: engine hum that follows speed, countdown beeps,
// item roulette, boost whoosh, spin-out slide and a finish fanfare.
// Created on the first user gesture; M mutes. No audio files.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // engine: two detuned saws through a lowpass, pitch tracks speed
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter); this.engineOsc2.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
    this.engineGain.gain.setTargetAtTime(this.muted || !racing ? 0 : 0.045 + speedRatio * 0.05, t, 0.08);
  }

  tone(freq, dur, type = 'sine', vol = 0.18, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.15, freq = 1200, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }

  countBeep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.16); }
  coin() { this.tone(1320, 0.09, 'sine', 0.14); this.tone(1760, 0.16, 'sine', 0.12, 0.07); }
  itemBox() { [660, 880, 1100].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.16, i * 0.07)); }
  rouletteTick() { this.tone(990, 0.04, 'square', 0.05); }
  itemReady() { this.tone(1175, 0.12, 'triangle', 0.18); this.tone(1568, 0.22, 'triangle', 0.16, 0.09); }
  boost() { this.noise(0.55, 0.2, 700); this.tone(220, 0.5, 'sawtooth', 0.08, 0, 660); }
  driftBoost(level) { this.noise(0.4, 0.16, 900 + level * 500); this.tone(330 + level * 160, 0.35, 'triangle', 0.14, 0, 880 + level * 220); }
  hit() { this.noise(0.3, 0.28, 300); this.tone(160, 0.35, 'square', 0.16, 0, 60); }
  spinOut() { this.tone(700, 0.7, 'sawtooth', 0.12, 0, 120); this.noise(0.6, 0.12, 1600); }
  shieldPop() { this.tone(520, 0.2, 'sine', 0.18, 0, 1040); }
  bubbleLaunch() { this.tone(480, 0.3, 'sine', 0.16, 0, 1250); }
  lap() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16, i * 0.1)); }
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.2, i * 0.16));
    this.noise(0.8, 0.06, 4000, 0.2);
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
