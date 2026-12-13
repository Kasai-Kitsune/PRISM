import { mulberry32, type Rng } from '../game/engine';

export interface Vec {
  x: number;
  y: number;
}

export interface Shard {
  /** Polygon in unit square coordinates, ready to be scaled to a tile. */
  points: Vec[];
  centroid: Vec;
  area: number;
}

export interface Crack {
  a: Vec;
  b: Vec;
}

export interface Fracture {
  shards: Shard[];
  cracks: Crack[];
  /** Total crack length, measured in block sides. */
  coverage: number;
}

/**
 * The crack network must cross the block at least this many times its width:
 * 3.2 block sides is roughly 80% of the square's perimeter. Shards must also
 * spread across the face, so no one piece stays larger than a quarter.
 */
export const FRACTURE_COVERAGE = 3.2;
export const FRACTURE_MIN_SHARDS = 7;
export const FRACTURE_MAX_SHARDS = 16;

const MIN_SHARD_AREA = 0.012;
const MAX_SHARD_AREA = 0.26;

function polygonArea(points: Vec[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function polygonCentroid(points: Vec[]): Vec {
  let twice = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const cross = a.x * b.y - b.x * a.y;
    twice += cross;
    x += (a.x + b.x) * cross;
    y += (a.y + b.y) * cross;
  }
  if (Math.abs(twice) < 1e-9) {
    const mean = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
    return { x: mean.x / points.length, y: mean.y / points.length };
  }
  return { x: x / (3 * twice), y: y / (3 * twice) };
}

function perimeter(points: Vec[]): number {
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

function pointAtDistance(points: Vec[], distance: number): Vec {
  const total = perimeter(points);
  let left = ((distance % total) + total) % total;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= length) {
      const t = length === 0 ? 0 : left / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    left -= length;
  }
  return points[0];
}

function dedupe(points: Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const point of points) {
    const last = out[out.length - 1];
    if (last && Math.hypot(last.x - point.x, last.y - point.y) < 1e-7) continue;
    out.push(point);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (out.length > 1 && first && last && Math.hypot(first.x - last.x, first.y - last.y) < 1e-7) {
    out.pop();
  }
  return out;
}

/** Cuts a convex polygon in two along the line through a and b. */
function splitPolygon(points: Vec[], a: Vec, b: Vec): [Vec[], Vec[]] | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const side = (p: Vec) => dx * (p.y - a.y) - dy * (p.x - a.x);
  const left: Vec[] = [];
  const right: Vec[] = [];

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) left.push(p);
    else right.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      const cut = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
      left.push(cut);
      right.push(cut);
    }
  }

  const l = dedupe(left);
  const r = dedupe(right);
  if (l.length < 3 || r.length < 3) return null;
  if (polygonArea(l) < MIN_SHARD_AREA || polygonArea(r) < MIN_SHARD_AREA) return null;
  return [l, r];
}

function pickCut(points: Vec[], rng: Rng): [Vec, Vec] {
  const total = perimeter(points);
  const start = rng() * total;
  const span = total * (0.3 + rng() * 0.4);
  return [pointAtDistance(points, start), pointAtDistance(points, start + span)];
}

/**
 * Builds a fracture pattern for one block. Hidden cuts split the square into
 * irregular shards; the same segments become the visible cracks. The pattern
 * keeps cutting the largest shard until it reaches the coverage, shard-count
 * and spread rules, so every block breaks along a full network, not one line.
 */
export function fracturePattern(seed: number): Fracture {
  const rng = mulberry32(seed >>> 0);
  let pieces: Vec[][] = [
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
  ];
  const cracks: Crack[] = [];
  let coverage = 0;

  for (let guard = 0; guard < 200; guard++) {
    if (pieces.length >= FRACTURE_MAX_SHARDS) break;

    const areas = pieces.map(polygonArea);
    let largest = 0;
    for (let i = 1; i < areas.length; i++) {
      if (areas[i] > areas[largest]) largest = i;
    }

    const covered = coverage >= FRACTURE_COVERAGE;
    const spread = pieces.length >= FRACTURE_MIN_SHARDS && areas[largest] <= MAX_SHARD_AREA;
    if (covered && spread) break;
    if (areas[largest] < MIN_SHARD_AREA * 2) break;

    let split: [Vec[], Vec[]] | null = null;
    let cut: Crack | null = null;
    for (let tries = 0; tries < 24; tries++) {
      const [a, b] = pickCut(pieces[largest], rng);
      const result = splitPolygon(pieces[largest], a, b);
      if (!result) continue;
      split = result;
      cut = { a, b };
      break;
    }
    if (!split || !cut) break;

    pieces.splice(largest, 1, split[0], split[1]);
    cracks.push(cut);
    coverage += Math.hypot(cut.b.x - cut.a.x, cut.b.y - cut.a.y);
  }

  return {
    shards: pieces.map((points) => ({
      points,
      centroid: polygonCentroid(points),
      area: polygonArea(points),
    })),
    cracks,
    coverage,
  };
}
