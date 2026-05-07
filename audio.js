// audio.js — Web Audio API 合成音效（零外部依赖）
class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _osc(freq, type, duration, vol = 0.15) {
    if (this.muted || !this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + duration);
  }

  move() {
    this._osc(200, 'square', 0.05, 0.08);
  }

  rotate() {
    this._osc(600, 'sine', 0.08, 0.1);
  }

  softDrop() {
    this._osc(150, 'square', 0.03, 0.06);
  }

  hardDrop() {
    if (this.muted || !this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, this.ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 0.15);
    g.gain.setValueAtTime(0.2, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + 0.2);
  }

  clear(lines) {
    if (this.muted || !this.ctx) return;
    const baseFreq = 400;
    for (let i = 0; i < lines; i++) {
      const freq = baseFreq + i * 100;
      setTimeout(() => this._osc(freq, 'sine', 0.15, 0.12), i * 60);
    }
  }

  tetris() {
    if (this.muted || !this.ctx) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this._osc(f, 'sine', 0.25, 0.15), i * 80);
    });
  }

  combo() {
    this._osc(800, 'triangle', 0.1, 0.1);
    setTimeout(() => this._osc(1000, 'triangle', 0.1, 0.1), 50);
  }

  levelUp() {
    if (this.muted || !this.ctx) return;
    this._osc(440, 'sine', 0.15, 0.12);
    setTimeout(() => this._osc(554, 'sine', 0.15, 0.12), 100);
    setTimeout(() => this._osc(659, 'sine', 0.2, 0.15), 200);
  }

  gameOver() {
    if (this.muted || !this.ctx) return;
    const notes = [440, 370, 330, 262];
    notes.forEach((f, i) => {
      setTimeout(() => this._osc(f, 'sawtooth', 0.3, 0.1), i * 150);
    });
  }

  achievement() {
    if (this.muted || !this.ctx) return;
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this._osc(f, 'sine', 0.12, 0.1), i * 70);
    });
  }
}

window.AudioManager = AudioManager;
