export interface Pt {
  x: number;
  y: number;
}

export interface Shape {
  family: string;
  w: number;
  h: number;
  cells: Pt[];
  size: number;
}

/**
 * Polyomino family bases. Every family is expanded into its unique rotations
 * at load time, so a simple ASCII table gives the whole piece catalogue.
 */
const BASES: Record<string, string[]> = {
  dot: ['#'],
  duo: ['##'],
  trio: ['###'],
  line4: ['####'],
  line5: ['#####'],
  corner3: ['#.', '##'],
  square2: ['##', '##'],
  square3: ['###', '###', '###'],
  tee: ['###', '.#.'],
  ell: ['#..', '###'],
  jay: ['..#', '###'],
  ess: ['.##', '##.'],
  zed: ['##.', '.##'],
  bigEll: ['#..', '#..', '###'],
  penta: ['##', '##', '#.'],
  rect32: ['###', '###'],
  rect23: ['##', '##', '##'],
  cup: ['#.#', '###'],
};

function parse(rows: string[]): { cells: Pt[]; w: number; h: number } {
  const cells: Pt[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') cells.push({ x, y });
  });
  return { cells, w: rows[0].length, h: rows.length };
}

function rotateCW(cells: Pt[], h: number): Pt[] {
  return cells.map((c) => ({ x: h - 1 - c.y, y: c.x }));
}

function normalize(cells: Pt[]): { cells: Pt[]; w: number; h: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = 0;
  let maxY = 0;
  for (const c of cells) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x);
    maxY = Math.max(maxY, c.y);
  }
  const out = cells.map((c) => ({ x: c.x - minX, y: c.y - minY }));
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return { cells: out, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function keyOf(w: number, h: number, cells: Pt[]): string {
  return `${w}x${h}:${cells.map((c) => `${c.x},${c.y}`).join(';')}`;
}

export const FAMILIES: Shape[][] = [];

for (const [family, rows] of Object.entries(BASES)) {
  const rotations: Shape[] = [];
  const seen = new Set<string>();
  let current = normalize(parse(rows).cells);
  for (let r = 0; r < 4; r++) {
    const key = keyOf(current.w, current.h, current.cells);
    if (!seen.has(key)) {
      seen.add(key);
      rotations.push({
        family,
        w: current.w,
        h: current.h,
        cells: current.cells,
        size: current.cells.length,
      });
    }
    current = normalize(rotateCW(current.cells, current.h));
  }
  FAMILIES.push(rotations);
}
