import type { Piece } from '../game/engine';

interface Props {
  piece: Piece;
  unit: number;
  gap?: number;
  className?: string;
}

/** Draws a piece as a set of jewel tiles at an exact unit size. */
export function PieceView({ piece, unit, gap = 3, className = '' }: Props) {
  const width = piece.w * unit + (piece.w - 1) * gap;
  const height = piece.h * unit + (piece.h - 1) * gap;
  const radius = Math.max(4, unit * 0.26);
  return (
    <div className={`pv ${className}`} style={{ width, height }} aria-hidden="true">
      {piece.cells.map((cell, i) => (
        <span
          key={`${piece.uid}-${i}`}
          className={`tile c${piece.color}`}
          style={{
            left: cell.x * (unit + gap),
            top: cell.y * (unit + gap),
            width: unit,
            height: unit,
            borderRadius: radius,
          }}
        />
      ))}
    </div>
  );
}
