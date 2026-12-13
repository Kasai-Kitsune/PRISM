import { COLORS, GAP, N } from '../game/engine';
import { fracturePattern, type Vec } from './fracture';
import amberUrl from '../assets/gems/Amber.png';
import cyanUrl from '../assets/gems/Cyan.png';
import mintUrl from '../assets/gems/Mint.png';
import roseUrl from '../assets/gems/Rose.png';
import violetUrl from '../assets/gems/Violet.png';

const GEM_URLS = [roseUrl, amberUrl, mintUrl, cyanUrl, violetUrl];
// Start the downloads with the app, so the first clear already has texture.
const gemImages: (HTMLImageElement | null)[] =
  typeof Image === 'undefined'
    ? GEM_URLS.map(() => null)
    : GEM_URLS.map((url) => {
        const image = new Image();
        image.src = url;
        return image;
      });

function gemImage(colorIndex: number): HTMLImageElement | null {
  const index = ((colorIndex % GEM_URLS.length) + GEM_URLS.length) % GEM_URLS.length;
  const image = gemImages[index];
  return image && image.complete && image.naturalWidth > 0 ? image : null;
}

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
  /** Unit-radius gradient at the origin, reused as the flash grows. */
  gradient: CanvasGradient;
}

interface ShardBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  life: number;
  max: number;
  /** Short hold that lets the crack pattern read before the shards move. */
  delay: number;
  cell: number;
  /** Shard centroid inside its source tile, in pixels from the tile's top left. */
  cx: number;
  cy: number;
  points: Vec[];
  fill: string;
  colorIndex: number;
}

interface CrackMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  max: number;
}

const MAX_PARTICLES = 700;
// A full-board clear makes at most 64 × 16 shards. Keep room for all of them,
// so a mass clear never loses part of a block.
const MAX_FRAGMENTS = 1200;

function trim(particles: Particle[]): void {
  if (particles.length > MAX_PARTICLES) {
    particles.splice(0, particles.length - MAX_PARTICLES);
  }
}

/**
 * A small canvas particle system that sits over the board. Clear flashes and
 * sparks use additive blending so they glow like light, while fractured gem
 * shards keep their texture and fall with gravity.
 */
export class Fx {
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private flashes: Flash[] = [];
  private shards: ShardBody[] = [];
  private cracks: CrackMark[] = [];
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
      const gradient = this.ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.45, color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      this.flashes.push({
        x,
        y,
        life: 0,
        max: 0.34 + Math.random() * 0.14,
        radius: cell * (0.9 + Math.random() * 0.5),
        gradient,
      });
    }
    trim(this.particles);
    this.start();
  }

  /**
   * Cuts every cleared block along a fresh procedural fracture network, then
   * sends the pieces down. The same lines show as a bright crack flash, so the
   * break reads before the shards separate.
   */
  fracture(cells: number[], colors: number[], power: number): void {
    if (cells.length === 0) return;

    for (let k = 0; k < cells.length; k++) {
      const index = cells[k];
      const { x, y, cell } = this.cellCenter(index);
      const colorIndex = colors[k] ?? 0;
      const fill = COLORS[colorIndex] ?? COLORS[0];
      const seed = ((Math.random() * 0xffffffff) ^ (index * 2654435761)) >>> 0;
      const pattern = fracturePattern(seed);
      const left = x - cell / 2;
      const top = y - cell / 2;

      for (const shard of pattern.shards) {
        const px = shard.centroid.x * cell;
        const py = shard.centroid.y * cell;
        const awayX = px - cell / 2;
        const awayY = py - cell / 2;
        const away = Math.hypot(awayX, awayY) || 1;
        const speed = (34 + Math.random() * 118) * Math.min(1.8, power);
        this.shards.push({
          x: left + px,
          y: top + py,
          vx: (awayX / away) * speed + (Math.random() - 0.5) * 85,
          vy: (awayY / away) * speed * 0.55 - 70 - Math.random() * 120,
          angle: 0,
          spin: (Math.random() - 0.5) * 10,
          life: 0,
          max: 0.74 + Math.random() * 0.38,
          delay: 0.1 + Math.random() * 0.06,
          cell,
          cx: px,
          cy: py,
          points: shard.points.map((point) => ({
            x: (point.x - shard.centroid.x) * cell,
            y: (point.y - shard.centroid.y) * cell,
          })),
          fill,
          colorIndex,
        });
      }

      for (const crack of pattern.cracks) {
        this.cracks.push({
          x1: left + crack.a.x * cell,
          y1: top + crack.a.y * cell,
          x2: left + crack.b.x * cell,
          y2: top + crack.b.y * cell,
          life: 0,
          max: 0.2 + Math.random() * 0.08,
        });
      }
    }

    if (this.shards.length > MAX_FRAGMENTS) {
      this.shards.splice(0, this.shards.length - MAX_FRAGMENTS);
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

  private trace(points: Vec[]): void {
    const ctx = this.ctx;
    ctx.beginPath();
    points.forEach((point, i) => {
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
  }

  private drawShards(): void {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    const overscan = 0.035;

    for (const shard of this.shards) {
      const t = shard.life / shard.max;
      if (t >= 1) continue;
      const alpha = t < 0.66 ? 1 : Math.max(0, 1 - (t - 0.66) / 0.34);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(shard.x, shard.y);
      ctx.rotate(shard.angle);

      this.trace(shard.points);
      ctx.fillStyle = shard.fill;
      ctx.fill();

      ctx.save();
      ctx.clip();
      const image = gemImage(shard.colorIndex);
      if (image) {
        ctx.drawImage(
          image,
          -shard.cx - shard.cell * overscan,
          -shard.cy - shard.cell * overscan,
          shard.cell * (1 + overscan * 2),
          shard.cell * (1 + overscan * 2),
        );
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(-shard.cx, -shard.cy, shard.cell, shard.cell * 0.5);
      }
      ctx.restore();

      this.trace(shard.points);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 244, 252, 0.36)';
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawCracks(): void {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const crack of this.cracks) {
      const t = crack.life / crack.max;
      if (t >= 1) continue;
      const alpha = 1 - t;
      ctx.beginPath();
      ctx.moveTo(crack.x1, crack.y1);
      ctx.lineTo(crack.x2, crack.y2);
      ctx.strokeStyle = `rgba(255, 214, 150, ${alpha * 0.28})`;
      ctx.lineWidth = 4.6;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 246, 224, ${alpha * 0.95})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.width, this.height);

    for (const shard of this.shards) {
      shard.life += dt;
      if (shard.life <= shard.delay) continue;
      const step = Math.min(dt, shard.life - shard.delay);
      shard.vy += 1050 * step;
      shard.vx *= 0.995;
      shard.x += shard.vx * step;
      shard.y += shard.vy * step;
      shard.angle += shard.spin * step;
    }
    for (const crack of this.cracks) crack.life += dt;

    this.drawShards();
    this.drawCracks();

    ctx.globalCompositeOperation = 'lighter';

    for (const f of this.flashes) {
      f.life += dt;
      const t = Math.min(1, f.life / f.max);
      const r = Math.max(1, f.radius * (0.3 + t * 0.9));
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(r, r);
      ctx.globalAlpha = (1 - t) * 0.68;
      ctx.fillStyle = f.gradient;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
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
    this.shards = this.shards.filter((s) => s.life < s.max);
    this.cracks = this.cracks.filter((c) => c.life < c.max);

    if (
      this.flashes.length === 0 &&
      this.particles.length === 0 &&
      this.shards.length === 0 &&
      this.cracks.length === 0
    ) {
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
    this.shards = [];
    this.cracks = [];
  }
}
