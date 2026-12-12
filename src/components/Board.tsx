import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { N, type Board as BoardState } from '../game/engine';

export interface Preview {
  cells: number[];
  clears: number[];
  color: number;
  points: number;
}

export interface Aim {
  left: number;
  top: number;
  points: number;
}

interface Props {
  board: BoardState;
  preview: Preview | null;
  aim: Aim | null;
  heat: number;
  hot: boolean;
  gridRef: RefObject<HTMLDivElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerLeave: () => void;
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerCancel: () => void;
  cursor: { x: number; y: number };
  cursorVisible: boolean;
  onCursorPlace: () => void;
  onFocus: () => void;
  onBlur: () => void;
}

export function Board({
  board,
  preview,
  aim,
  heat,
  hot,
  gridRef,
  canvasRef,
  onPointerDown,
  onPointerMove,
  onPointerLeave,
  onPointerUp,
  onPointerCancel,
  cursor,
  cursorVisible,
  onCursorPlace,
  onFocus,
  onBlur,
}: Props) {
  const ghost = new Set(preview && preview.cells.length > 0 ? preview.cells : []);
  const sweep = new Set(preview ? preview.clears : []);

  return (
    <div
      className={`frame${hot ? ' is-hot' : ''}`}
      style={{ '--heat': heat } as CSSProperties}
    >
      <div
        className="grid"
        ref={gridRef}
        role="group"
        tabIndex={0}
        aria-label={`Board, ${board.filter((c) => c !== null).length} of ${N * N} cells filled. Arrow keys aim, Enter places.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onFocus={onFocus}
        onBlur={onBlur}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onCursorPlace();
          }
        }}
      >
        {board.map((cell, i) => {
          const ghosted = ghost.has(i);
          const swept = sweep.has(i);
          return (
            <div
              key={i}
              className={`cell${ghosted ? ' is-ghost' : ''}${swept ? ' is-sweep' : ''}${
                cursorVisible && cursor.y * N + cursor.x === i ? ' is-cursor' : ''
              }`}
            >
              {cell !== null && <span className={`tile tile-fill c${cell}`} />}
              {ghosted && preview && <span className={`ghost c${preview.color}`} />}
              {swept && <span className="sweep" />}
            </div>
          );
        })}
        {aim && (
          <div className="aim-chip" style={{ left: aim.left, top: aim.top }}>
            +{aim.points.toLocaleString()}
          </div>
        )}
        <canvas ref={canvasRef} className="fx" aria-hidden="true" />
      </div>
    </div>
  );
}
