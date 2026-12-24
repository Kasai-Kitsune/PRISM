import { FAMILIES, type Pt, type Shape } from './shapes';

export const N = 8;
export const SIZE = N * N;
export const GAP = 4;

export type Board = (number | null)[];
export interface Rng {
  (): number;
  /** Current generator state, for saving and restoring a run. */
  state: number;
}

export interface Piece {
  uid: number;
  family: string;
  color: number;
  w: number;
  h: number;
  size: number;
  cells: Pt[];
}

export interface ScoreBonus {
  key: 'mass' | 'cross' | 'mono' | 'perfect';
  label: string;
  points: number;
}

export interface MoveResult {
  board: Board;
  placed: number[];
  cleared: number[];
  rows: number[];
  cols: number[];
  lines: number;
  streak: number;
  placePoints: number;
  clearPoints: number;
  perfect: boolean;
  points: number;
  /** Combo rate applied to the line score, from 1 to 4. */
  multiplier: number;
  bonuses: ScoreBonus[];
  /** Name of the best bonus in this move, for the score popup. */
  bonus: string | null;
}

export interface Deal {
  pieces: Piece[];
  /** How many of the three pieces fit at the moment the deal is made. */
  fit: number;
}

/** Jewel palette. The CSS tile classes mirror these exact hex values. */
export const COLORS = ['#FF5C7E', '#FFB13B', '#35DFA0', '#3FC6FF', '#A97BFF'];

let uidCounter = 1;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  const rng = function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  } as Rng;
  Object.defineProperty(rng, 'state', {
    get: () => a,
    set: (value: number) => {
      a = value >>> 0;
    },
  });
  return rng;
}

export function randomSeed(): number {
  return (Math.random() * 4294967296) >>> 0;
}

export function dailySeed(date = new Date()): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function seedLabel(seed: number): string {
  return seed.toString(36).toUpperCase();
}

export function emptyBoard(): Board {
  return new Array<number | null>(SIZE).fill(null);
}

export function index(x: number, y: number): number {
  return y * N + x;
}

export function fitsAt(board: Board, cells: Pt[], ox: number, oy: number): boolean {
  for (const c of cells) {
    const x = c.x + ox;
    const y = c.y + oy;
    if (x < 0 || y < 0 || x >= N || y >= N) return false;
    if (board[y * N + x] !== null) return false;
  }
  return true;
}

export function makePiece(shape: Shape, color: number): Piece {
  return {
    uid: uidCounter++,
    family: shape.family,
    color: color % COLORS.length,
    w: shape.w,
    h: shape.h,
    size: shape.size,
    cells: shape.cells.map((c) => ({ ...c })),
  };
}

export function rotatePiece(piece: Piece): Piece {
  const cells = piece.cells.map((c) => ({ x: piece.h - 1 - c.y, y: c.x }));
  cells.sort((a, b) => a.y - b.y || a.x - b.x);
  return {
    ...piece,
    uid: uidCounter++,
    w: piece.h,
    h: piece.w,
    cells,
  };
}

/** True when a quarter turn changes the shape. */
export function rotates(piece: Piece): boolean {
  if (piece.w !== piece.h) return true;
  const turned = piece.cells
    .map((c) => ({ x: piece.h - 1 - c.y, y: c.x }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  return piece.cells.some((c, i) => c.x !== turned[i].x || c.y !== turned[i].y);
}

const LINE_POINTS = [0, 100, 300, 600, 1000];

/** Line score before combos: single 100, double 300, triple 600, quad 1000. */
export function lineBase(lines: number): number {
  if (lines <= 0) return 0;
  if (lines < LINE_POINTS.length) return LINE_POINTS[lines];
  return LINE_POINTS[LINE_POINTS.length - 1] + (lines - 4) * 400;
}

/** Each clear in a row raises the payout. It tops out at 4x. */
export function comboMultiplier(streak: number): number {
  return 1 + Math.min(Math.max(streak - 1, 0), 12) * 0.25;
}

/** A clear of two or more lines pays extra on top of the line score. */
export function massClearBonus(lines: number): number {
  if (lines < 2) return 0;
  if (lines === 2) return 150;
  if (lines === 3) return 400;
  if (lines === 4) return 800;
  return 1200 + (lines - 5) * 300;
}

function massClearLabel(lines: number): string {
  if (lines === 2) return 'double clear';
  if (lines === 3) return 'triple clear';
  if (lines === 4) return 'quad clear';
  return `${lines}-line clear`;
}

/** Applies a placement and every full row/column at once. */
export function resolveMove(
  board: Board,
  piece: Piece,
  ox: number,
  oy: number,
  streak: number,
): MoveResult | null {
  if (!fitsAt(board, piece.cells, ox, oy)) return null;

  const next = board.slice();
  const placed: number[] = [];
  for (const c of piece.cells) {
    const i = index(c.x + ox, c.y + oy);
    next[i] = piece.color;
    placed.push(i);
  }

  const rows: number[] = [];
  const cols: number[] = [];
  for (let y = 0; y < N; y++) {
    let full = true;
    for (let x = 0; x < N; x++) {
      if (next[y * N + x] === null) {
        full = false;
        break;
      }
    }
    if (full) rows.push(y);
  }
  for (let x = 0; x < N; x++) {
    let full = true;
    for (let y = 0; y < N; y++) {
      if (next[y * N + x] === null) {
        full = false;
        break;
      }
    }
    if (full) cols.push(x);
  }

  const sweep = new Set<number>();
  for (const y of rows) for (let x = 0; x < N; x++) sweep.add(y * N + x);
  for (const x of cols) for (let y = 0; y < N; y++) sweep.add(y * N + x);
  const cleared = [...sweep].sort((a, b) => a - b);
  const clearedColors = cleared.map((i) => next[i] ?? 0);
  for (const i of cleared) next[i] = null;

  const lines = rows.length + cols.length;
  const nextStreak = lines > 0 ? streak + 1 : 0;
  const multiplier = comboMultiplier(nextStreak);
  const placePoints = piece.size * 2;
  const perfect = lines > 0 && next.every((v) => v === null);

  const bonuses: ScoreBonus[] = [];
  const mass = massClearBonus(lines);
  if (mass > 0) bonuses.push({ key: 'mass', label: massClearLabel(lines), points: mass });
  const cross =
    rows.length > 0 && cols.length > 0 ? 250 * Math.min(rows.length, cols.length) : 0;
  if (cross > 0) bonuses.push({ key: 'cross', label: 'cross clear', points: cross });
  const mono =
    lines > 0 && clearedColors.every((color) => color === clearedColors[0]) ? 200 : 0;
  if (mono > 0) bonuses.push({ key: 'mono', label: 'mono clear', points: mono });
  const perfectBonus = perfect ? 1500 : 0;
  if (perfect) bonuses.push({ key: 'perfect', label: 'perfect clear', points: perfectBonus });

  const clearPoints =
    lines > 0 ? Math.round(lineBase(lines) * multiplier) + mass + cross + mono : 0;
  // The perfect clear leads the popup when it happens; otherwise show the
  // biggest bonus of the move.
  const top =
    bonuses.find((bonus) => bonus.key === 'perfect') ??
    bonuses.slice().sort((a, b) => b.points - a.points)[0] ??
    null;

  return {
    board: next,
    placed,
    cleared,
    rows,
    cols,
    lines,
    streak: nextStreak,
    placePoints,
    clearPoints,
    perfect,
    points: placePoints + clearPoints + perfectBonus,
    multiplier,
    bonuses,
    bonus: top?.label ?? null,
  };
}

export function anyPlacement(board: Board, pieces: Piece[]): boolean {
  for (const piece of pieces) {
    for (let oy = 0; oy <= N - piece.h; oy++) {
      for (let ox = 0; ox <= N - piece.w; ox++) {
        if (fitsAt(board, piece.cells, ox, oy)) return true;
      }
    }
  }
  return false;
}

/** Share of the board with a block on it, from 0 to 1. */
export function boardFill(board: Board): number {
  let filled = 0;
  for (const cell of board) if (cell !== null) filled += 1;
  return filled / SIZE;
}

/** Above this fill the music rises even if a safe move is still open. */
export const DANGER_FILL = 0.62;

/**
 * True when the run is under pressure: the board is at least 62% full, or a
 * legal move now would leave no room for a block still in the tray. This is a
 * warning, not a game-over signal, so the music rises before the final move.
 */
export function dangerState(board: Board, tray: (Piece | null)[]): boolean {
  const pieces = tray.filter((piece): piece is Piece => piece !== null);
  if (pieces.length === 0) return false;
  if (boardFill(board) >= DANGER_FILL) return true;
  if (pieces.length === 1) return false; // a fresh, playable deal follows

  for (const piece of pieces) {
    const rest = pieces.filter((other) => other !== piece);
    for (let oy = 0; oy <= N - piece.h; oy++) {
      for (let ox = 0; ox <= N - piece.w; ox++) {
        if (!fitsAt(board, piece.cells, ox, oy)) continue;
        const after = resolveMove(board, piece, ox, oy, 0);
        if (after && !anyPlacement(after.board, rest)) return true;
      }
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/*  Deal engine                                                        */
/* ------------------------------------------------------------------ */

interface Placement {
  x: number;
  y: number;
  lines: number;
  tight: number;
}

function rowColCounts(board: Board): { rows: number[]; cols: number[] } {
  const rows = new Array<number>(N).fill(0);
  const cols = new Array<number>(N).fill(0);
  for (let i = 0; i < SIZE; i++) {
    if (board[i] !== null) {
      rows[(i / N) | 0]++;
      cols[i % N]++;
    }
  }
  return { rows, cols };
}

/**
 * Every legal placement, with the number of lines it would clear and a
 * "tightness" score (lower = hugs existing blocks and walls).
 */
function placements(board: Board, piece: Piece): Placement[] {
  const { rows, cols } = rowColCounts(board);
  const out: Placement[] = [];
  for (let oy = 0; oy <= N - piece.h; oy++) {
    for (let ox = 0; ox <= N - piece.w; ox++) {
      if (!fitsAt(board, piece.cells, ox, oy)) continue;

      const rowDelta = new Map<number, number>();
      const colDelta = new Map<number, number>();
      const occupied = new Set<number>();
      for (const c of piece.cells) {
        const x = c.x + ox;
        const y = c.y + oy;
        rowDelta.set(y, (rowDelta.get(y) ?? 0) + 1);
        colDelta.set(x, (colDelta.get(x) ?? 0) + 1);
        occupied.add(y * N + x);
      }
      let lines = 0;
      rowDelta.forEach((v, y) => {
        if (rows[y] + v >= N) lines++;
      });
      colDelta.forEach((v, x) => {
        if (cols[x] + v >= N) lines++;
      });

      let tight = 0;
      for (const c of piece.cells) {
        const x = c.x + ox;
        const y = c.y + oy;
        const neighbours: [number, number][] = [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ];
        for (const [nx, ny] of neighbours) {
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) {
            tight -= 1; // walls are good
            continue;
          }
          const ni = ny * N + nx;
          if (occupied.has(ni)) continue;
          if (board[ni] === null) tight += 1;
          else tight -= 1;
        }
      }
      out.push({ x: ox, y: oy, lines, tight });
    }
  }
  return out;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function targetCells(fill: number): number {
  return 3.1 + 3.1 * (1 - fill);
}

function pickFamily(rng: Rng, fill: number, used: Set<string>): Shape[] {
  const target = targetCells(fill);
  const weights: number[] = [];
  let total = 0;
  for (const family of FAMILIES) {
    const size = family[0].size;
    let w = Math.exp(-Math.abs(size - target) / 1.8);
    if (size >= 8) w *= fill > 0.45 ? 0.06 : 0.6;
    if (size <= 2) w *= 0.7 + fill * 1.9;
    if (size === 3) w *= 1 + fill * 0.5;
    if (used.has(family[0].family)) w *= 0.35;
    weights.push(w);
    total += w;
  }
  let r = rng() * total;
  for (let i = 0; i < FAMILIES.length; i++) {
    r -= weights[i];
    if (r <= 0) return FAMILIES[i];
  }
  return FAMILIES[0];
}

function colorTriple(rng: Rng): number[] {
  return shuffle([0, 1, 2, 3, 4], rng).slice(0, 3);
}

function sampleShapes(rng: Rng, fill: number, first: boolean): Shape[] | null {
  const used = new Set<string>();
  const shapes: Shape[] = [];
  for (let k = 0; k < 3; k++) {
    const family = pickFamily(rng, fill, used);
    const shape = family[Math.floor(rng() * family.length)];
    shapes.push(shape);
    used.add(shape.family);
  }

  const total = shapes.reduce((sum, s) => sum + s.size, 0);
  if (total > 22) return null;
  if (fill > 0.6 && total > 15) return null;
  if (fill > 0.68 && !shapes.some((s) => s.size <= 3)) return null;
  if (first && shapes.some((s) => s.size >= 8)) return null;
  if (shapes.every((s) => s.family === shapes[0].family)) return null;
  return shapes;
}

interface Evaluation {
  fit: number;
  open: number;
  score: number;
}

/**
 * Scores a hand. A hand is only legal if at least one piece fits. Beyond that
 * we reward hands that keep the run alive one move deeper, hands that offer an
 * immediate clear when the board is crowded, colour variety, and a sensible
 * average size for the current fill level.
 */
function evaluateDeal(
  board: Board,
  pieces: Piece[],
  fill: number,
  rng: Rng,
  streak: number,
): Evaluation {
  let fit = 0;
  let open = 0;
  let safe = 0;
  let trials = 0;

  for (const piece of pieces) {
    const options = placements(board, piece);
    if (options.length === 0) continue;
    fit++;
    if (options.some((p) => p.lines > 0)) open++;

    options.sort((a, b) => b.lines - a.lines || a.tight - b.tight);

    // Judge the hand by the three most natural moves for this piece.
    for (const option of options.slice(0, 3)) {
      const after = resolveMove(board, piece, option.x, option.y, 0);
      if (!after) continue;
      trials++;

      const rest = pieces.filter((p) => p !== piece);
      if (anyPlacement(after.board, rest)) safe += 1;

      // Look one deal ahead with a proxy piece sampled for this board.
      if (fill > 0.3) {
        const futureShapes = sampleShapes(rng, fill, false);
        if (futureShapes) {
          const future = futureShapes.slice(0, 1).map((s) => makePiece(s, 0));
          if (anyPlacement(after.board, future)) safe += 0.5;
        }
      }
    }
  }

  const safeRatio = trials > 0 ? safe / (trials * 1.5) : 0;
  const average = pieces.reduce((sum, p) => sum + p.size, 0) / pieces.length;
  const distinctColors = new Set(pieces.map((p) => p.color)).size;
  const relief = pieces.filter((p) => p.size <= 3).length;
  const crowded = fill > 0.66;

  let score =
    fit * 4 +
    safeRatio * 13 +
    open * (streak >= 2 ? 2.6 : 1.6) +
    distinctColors * 0.9 +
    relief * (crowded ? 1.8 : 0.2) -
    Math.abs(average - targetCells(fill)) * 0.45 +
    rng() * 0.9;

  if (fit === 3) score += 1.5;
  if (crowded && relief > 0) score += 1.2;

  return { fit, open, score };
}

function fallbackDeal(board: Board, rng: Rng): Piece[] {
  const pieces: Piece[] = [];
  const shuffled = shuffle(FAMILIES, rng);
  for (const family of shuffled) {
    const shape = family[Math.floor(rng() * family.length)];
    const candidate = makePiece(shape, Math.floor(rng() * COLORS.length));
    if (anyPlacement(board, [candidate])) {
      pieces.push(candidate);
      break;
    }
  }
  while (pieces.length < 3) {
    const family = FAMILIES[Math.floor(rng() * Math.min(6, FAMILIES.length))];
    const shape = family[Math.floor(rng() * family.length)];
    pieces.push(makePiece(shape, Math.floor(rng() * COLORS.length)));
  }
  return pieces;
}

/**
 * Builds a hand of three. Tries many candidates, keeps the best legal one.
 * `first` softens the opening hand so the run starts gently.
 */
export function generateDeal(
  board: Board,
  rng: Rng,
  options: { streak: number; first?: boolean },
): Deal {
  const fill = board.reduce<number>((count, cell) => (cell === null ? count : count + 1), 0) / SIZE;
  const first = options.first ?? false;

  let bestPieces: Piece[] | null = null;
  let bestScore = -Infinity;
  let bestFit = 0;

  for (let attempt = 0; attempt < 34; attempt++) {
    const shapes = sampleShapes(rng, fill, first);
    if (!shapes) continue;
    const palette = colorTriple(rng);
    const pieces = shapes.map((shape, i) => makePiece(shape, palette[i]));
    const result = evaluateDeal(board, pieces, fill, rng, options.streak);
    if (result.fit === 0) continue;
    if (result.score > bestScore) {
      bestScore = result.score;
      bestPieces = pieces;
      bestFit = result.fit;
    }
  }

  if (!bestPieces) {
    return { pieces: fallbackDeal(board, rng), fit: 0 };
  }

  return { pieces: bestPieces, fit: bestFit };
}
