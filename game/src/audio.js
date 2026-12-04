// Original synthesized sound: soft engine hum, scan pings, a discovery chime
// and low warning tones, all made with WebAudio oscillators. No audio files.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    try {
      this.ctx = new window.AudioContext();
      this.engine = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engine.type = 'sawtooth';
      this.engine.frequency.value = 52;
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      this.engine.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engine.start();
    } catch {
      this.ctx = null;
    }
  }

  setEngine(on) {
    if (!this.ctx || !this.engineGain) return;
    const target = on && !this.muted ? 0.035 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    if (this.engine) this.engine.frequency.setTargetAtTime(on ? 74 : 52, this.ctx.currentTime, 0.15);
  }

  tone(freq, seconds, type = 'sine', gain = 0.08, delay = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  scanPing(progress) { this.tone(520 + progress * 620, 0.09, 'sine', 0.045); }
  discovery() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.09, i * 0.09)); }
  sample() { [392, 587, 880].forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.085, i * 0.08)); }
  dock() { this.tone(220, 0.4, 'sine', 0.09, 0, 164); this.tone(440, 0.3, 'triangle', 0.06, 0.16); }
  alarm() { this.tone(196, 0.22, 'square', 0.05); this.tone(196, 0.22, 'square', 0.05, 0.28); }
  click() { this.tone(760, 0.05, 'triangle', 0.04); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.1, i * 0.14)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.09, i * 0.18)); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setEngine(false);
    return this.muted;
  }
}
