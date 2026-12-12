import { COLORS, GAP, N } from '../game/engine';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
}

interface Flash {
  x: number;
  y: number;
  life: number;
  max: number;
  radius: number;
  color: string;
}

/**
 * A small canvas particle system that sits over the board. Particles use
 * additive blending so clear bursts glow like light, not confetti.
 */
export class Fx {
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private flashes: Flash[] = [];
  private raf = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private observer: ResizeObserver;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private cellCenter(index: number): { x: number; y: number; cell: number } {
    const cell = (this.width - GAP * (N - 1)) / N;
    const pitch = cell + GAP;
    const x = (index % N) * pitch + cell / 2;
    const y = Math.floor(index / N) * pitch + cell / 2;
    return { x, y, cell };
  }

  burst(cells: number[], colors: number[], power: number): void {
    for (let k = 0; k < cells.length; k++) {
      const { x, y, cell } = this.cellCenter(cells[k]);
      const color = COLORS[colors[k] ?? 0] ?? COLORS[0];
      const count = 6;
      for (let j = 0; j < count; j++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (60 + Math.random() * 230) * Math.min(1.6, power);
        this.particles.push({
          x: x + (Math.random() - 0.5) * cell * 0.5,
          y: y + (Math.random() - 0.5) * cell * 0.5,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 80,
          life: 0,
          max: 0.42 + Math.random() * 0.5,
          size: 1.5 + Math.random() * 3.4,
          color,
          gravity: 660,
        });
      }
      this.flashes.push({
        x,
        y,
        life: 0,
        max: 0.34 + Math.random() * 0.14,
        radius: cell * (0.9 + Math.random() * 0.5),
        color,
      });
    }
    this.start();
  }

  dust(cells: number[], colorIndex: number): void {
    const color = COLORS[colorIndex] ?? COLORS[0];
    for (const index of cells) {
      const { x, y, cell } = this.cellCenter(index);
      for (let j = 0; j < 2; j++) {
        const angle = Math.random() * Math.PI * 2;
        this.particles.push({
          x: x + (Math.random() - 0.5) * cell * 0.8,
          y: y + cell * 0.35,
          vx: Math.cos(angle) * 26,
          vy: -20 - Math.random() * 40,
          life: 0,
          max: 0.22 + Math.random() * 0.16,
          size: 1 + Math.random() * 1.8,
          color,
          gravity: 220,
        });
      }
    }
    this.start();
  }

  private start(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = 'lighter';

    for (const f of this.flashes) {
      f.life += dt;
      const t = Math.min(1, f.life / f.max);
      const r = f.radius * (0.3 + t * 0.9);
      const alpha = (1 - t) * 0.68;
      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, Math.max(1, r));
      grad.addColorStop(0, f.color);
      grad.addColorStop(0.45, f.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.99;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = p.life / p.max;
      if (t >= 1) continue;
      const alpha = 1 - t;
      const size = p.size * (1 - t * 0.55);
      ctx.globalAlpha = alpha * 0.22;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fill();
    }

    this.flashes = this.flashes.filter((f) => f.life < f.max);
    this.particles = this.particles.filter((p) => p.life < p.max);

    if (this.flashes.length === 0 && this.particles.length === 0) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      this.raf = 0;
      return;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  destroy(): void {
    this.observer.disconnect();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.particles = [];
    this.flashes = [];
  }
}
