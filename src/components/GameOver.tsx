import { useState } from 'react';
import { seedLabel } from '../game/engine';
import { Icon } from './Icons';
import { useDialog } from '../hooks/useDialog';

interface Props {
  score: number;
  best: number;
  lines: number;
  bestStreak: number;
  moves: number;
  undos: number;
  seed: number;
  daily: boolean;
  newBest: boolean;
  onRestart: () => void;
  onUndo: () => void;
  onQuit: () => void;
}

export function GameOver({
  score,
  best,
  lines,
  bestStreak,
  moves,
  undos,
  seed,
  daily,
  newBest,
  onRestart,
  onUndo,
  onQuit,
}: Props) {
  const [copied, setCopied] = useState(false);
  const sheetRef = useDialog<HTMLDivElement>();

  const share = async () => {
    const text = `PRISM · ${score.toLocaleString()} points · ×${bestStreak} combo · seed ${seedLabel(seed)}${daily ? ' (seeded)' : ''}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Run over. ${score.toLocaleString()} points. ${lines} lines cleared. Best combo ×${bestStreak}.`}
    >
      <div className="sheet" ref={sheetRef} tabIndex={-1}>
        <p className="eyebrow">run over</p>
        <div className="over-score">{score.toLocaleString()}</div>
        {newBest ? (
          <p className="new-best">
            <Icon name="diamond" size={10} /> new best
          </p>
        ) : (
          <p className="over-best">best {best.toLocaleString()}</p>
        )}

        <div className="stat-row">
          <div className="stat">
            <b>{lines}</b>
            <span>lines</span>
          </div>
          <div className="stat">
            <b>×{bestStreak}</b>
            <span>combo</span>
          </div>
          <div className="stat">
            <b>{moves}</b>
            <span>moves</span>
          </div>
        </div>

        <div className="sheet-actions">
          <button type="button" className="btn btn-primary" onClick={onRestart}>
            Play again
          </button>
          {undos > 0 && (
            <button type="button" className="btn btn-ghost" onClick={onUndo}>
              <Icon name="undo" size={16} /> Undo last move
              <span className="btn-aside">{undos} left</span>
            </button>
          )}
          <div className="sheet-links">
            <button type="button" className="link" onClick={share} aria-live="polite">
              <Icon name="share" size={14} /> {copied ? 'Copied' : 'Copy result'}
            </button>
            <span className="link-dot">·</span>
            <button type="button" className="link" onClick={onQuit}>
              Main menu
            </button>
          </div>
        </div>

        <p className="seed-line">
          seed {seedLabel(seed)}
          {daily ? ' · seeded run' : ''}
        </p>
      </div>
    </div>
  );
}
