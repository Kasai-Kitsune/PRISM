import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { rotates, type Piece } from '../game/engine';
import { PieceView } from './PieceView';
import { Icon } from './Icons';

interface Props {
  tray: (Piece | null)[];
  selected: number | null;
  rot: number;
  blocked: boolean[];
  dragIndex: number | null;
  onPointerDown: (index: number, event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (index: number, event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (index: number, event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (index: number, event: ReactPointerEvent<HTMLDivElement>) => void;
  onRotate: () => void;
  onSelect: (index: number) => void;
}

export function Tray({
  tray,
  selected,
  rot,
  blocked,
  dragIndex,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onRotate,
  onSelect,
}: Props) {
  const trayRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 100, h: 66 });

  useEffect(() => {
    const el = trayRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBox({
          w: Math.max(48, (rect.width - 16) / 3 - 12),
          h: Math.max(38, rect.height - 6),
        });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Each block fills its own slot, so one long piece cannot shrink the hand.
  const unitFor = (piece: Piece) => {
    const byWidth = (box.w - (piece.w - 1) * 3) / piece.w;
    const byHeight = (box.h - (piece.h - 1) * 3) / piece.h;
    return Math.max(8, Math.min(26, Math.floor(Math.min(byWidth, byHeight))));
  };

  return (
    <div className="tray" ref={trayRef} aria-label="Your blocks">
      {tray.map((piece, index) => {
        const isSelected = selected === index;
        return (
          <div
            key={index}
            className={`slot${isSelected ? ' is-selected' : ''}${piece ? '' : ' is-empty'}`}
            style={{ animationDelay: `${index * 45}ms` }}
            role={piece ? 'button' : undefined}
            tabIndex={piece ? 0 : -1}
            aria-label={
              piece
                ? `Block ${index + 1}: ${piece.size} squares${blocked[index] ? ', no room' : ''}`
                : `Empty slot ${index + 1}`
            }
            onPointerDown={(event) => piece && onPointerDown(index, event)}
            onPointerMove={(event) => onPointerMove(index, event)}
            onPointerUp={(event) => onPointerUp(index, event)}
            onPointerCancel={(event) => onPointerCancel(index, event)}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (!piece || event.target !== event.currentTarget) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(index);
              }
            }}
          >
            {piece ? (
              <PieceView
                piece={piece}
                unit={unitFor(piece)}
                gap={3}
                className={`slot-piece${blocked[index] ? ' is-blocked' : ''}${
                  dragIndex === index ? ' is-dragging' : ''
                }`}
              />
            ) : (
              <span className="slot-empty" />
            )}
            {isSelected && rot > 0 && piece && rotates(piece) && (
              <button
                type="button"
                className="turn-btn"
                aria-label="Turn this block"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onRotate();
                }}
              >
                <Icon name="rotate" size={14} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
