// 3-audio.js — NEON VOID sound: everything is synthesised with WebAudio
// oscillators and noise, no audio files. A tiny bass arpeggio loops as the
// game's own music; every effect is one short function.

export class NeonAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.master = null;
  }

  // Must be called from a user gesture (key/click) — browsers block audio before that.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() { this.tone(880, 0.08, 'square', 0.06, 220); }
  enemyShoot() { this.tone(320, 0.12, 'sawtooth', 0.05, 140); }
  explode() { this.noise(0.35, 0.3, 900); this.tone(120, 0.3, 'triangle', 0.2, 40); }
  playerHit() { this.noise(0.5, 0.35, 700); this.tone(220, 0.5, 'sawtooth', 0.2, 50); }
  powerup() { this.tone(523, 0.1, 'sine', 0.16); setTimeout(() => this.tone(784, 0.14, 'sine', 0.16), 90); }
  nearMiss() { this.tone(1568, 0.07, 'sine', 0.08); }
  waveStart() {
    this.tone(392, 0.12, 'square', 0.12);
    setTimeout(() => this.tone(523, 0.12, 'square', 0.12), 110);
    setTimeout(() => this.tone(659, 0.2, 'square', 0.12), 220);
  }
  gameOver() {
    [392, 311, 233, 175].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.18), i * 180));
  }

  // Music: a dark synth bass arpeggio, one step every 170 ms.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [55, 55, 82.4, 55, 65.4, 55, 98, 73.4];
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const f = bass[this.musicStep % bass.length];
      this.tone(f, 0.16, 'sawtooth', 0.05);
      if (this.musicStep % 4 === 2) this.tone(f * 4, 0.1, 'sine', 0.03);
      this.musicStep++;
    }, 170);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
