// particles.js — 粒子特效系统
class Particle {
  constructor(x, y, color, opts = {}) {
    this.x = x;
    this.y = y;
    this.vx = opts.vx || (Math.random() - 0.5) * 6;
    this.vy = opts.vy || (Math.random() - 0.5) * 6 - 2;
    this.color = color;
    this.life = opts.life || 1.0;
    this.decay = opts.decay || 0.02 + Math.random() * 0.02;
    this.size = opts.size || 2 + Math.random() * 3;
    this.gravity = opts.gravity ?? 0.1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.life -= this.decay;
    this.size *= 0.98;
    return this.life > 0 && this.size > 0.3;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.restore();
  }
}

class Shockwave {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.radius = 5;
    this.maxRadius = 60;
    this.life = 1.0;
  }

  update() {
    this.radius += 4;
    this.life = 1 - this.radius / this.maxRadius;
    return this.life > 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.life * 0.6;
    ctx.strokeStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 15;
    ctx.lineWidth = 3 * this.life;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

class ParticleSystem {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
  }

  // 消行爆破
  emitLineClear(row, colCount, cellSize, offsetX, color) {
    for (let c = 0; c < colCount; c++) {
      const x = offsetX + c * cellSize + cellSize / 2;
      const y = row * cellSize + cellSize / 2;
      for (let i = 0; i < 3; i++) {
        this.particles.push(new Particle(x, y, color, {
          vx: (Math.random() - 0.5) * 10,
          vy: (Math.random() - 0.5) * 10 - 3,
          size: 2 + Math.random() * 4,
          decay: 0.015 + Math.random() * 0.01
        }));
      }
    }
  }

  // 硬降冲击
  emitHardDrop(x, y, cellSize, color) {
    const cx = x + cellSize / 2;
    const cy = y + cellSize / 2;
    this.shockwaves.push(new Shockwave(cx, cy, color));
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      this.particles.push(new Particle(cx, cy, color, {
        vx: Math.cos(angle) * (3 + Math.random() * 3),
        vy: Math.sin(angle) * (3 + Math.random() * 3) - 2,
        size: 2 + Math.random() * 2,
        decay: 0.03
      }));
    }
  }

  // 连击火花
  emitCombo(x, y, combo) {
    const colors = ['#ff0', '#f80', '#f00', '#f0f', '#0ff'];
    const count = Math.min(combo * 5, 30);
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(
        x + (Math.random() - 0.5) * 200,
        y + (Math.random() - 0.5) * 200,
        colors[i % colors.length],
        {
          vx: (Math.random() - 0.5) * 8,
          vy: (Math.random() - 0.5) * 8,
          size: 1 + Math.random() * 3,
          decay: 0.02,
          gravity: 0
        }
      ));
    }
  }

  // 星空背景粒子
  emitStars(width, height) {
    for (let i = 0; i < 50; i++) {
      this.particles.push(new Particle(
        Math.random() * width,
        Math.random() * height,
        `rgba(255,255,255,${0.3 + Math.random() * 0.4})`,
        {
          vx: (Math.random() - 0.5) * 0.3,
          vy: 0.1 + Math.random() * 0.3,
          size: 0.5 + Math.random() * 1.5,
          decay: 0.0005,
          gravity: 0
        }
      ));
    }
  }

  update() {
    this.particles = this.particles.filter(p => p.update());
    this.shockwaves = this.shockwaves.filter(s => s.update());
  }

  draw(ctx) {
    this.particles.forEach(p => p.draw(ctx));
    this.shockwaves.forEach(s => s.draw(ctx));
  }

  get active() {
    return this.particles.length > 0 || this.shockwaves.length > 0;
  }
}

window.ParticleSystem = ParticleSystem;
