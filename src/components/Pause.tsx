import { Icon } from './Icons';
import { useDialog } from '../hooks/useDialog';

interface Props {
  sound: boolean;
  haptics: boolean;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  onToggleSound: () => void;
  onToggleHaptics: () => void;
}

export function Pause({
  sound,
  haptics,
  onResume,
  onRestart,
  onQuit,
  onToggleSound,
  onToggleHaptics,
}: Props) {
  const sheetRef = useDialog<HTMLDivElement>();
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Paused, game options">
      <div className="sheet" ref={sheetRef} tabIndex={-1}>
        <p className="eyebrow">paused</p>
        <h2 className="sheet-title">Take your time.</h2>

        <div className="rules">
          <p>Drag a block onto the grid. You can also tap a block, then tap a cell.</p>
          <p>Fill a row or a column to clear it. Clears in a row build your combo.</p>
          <p>A turn token rotates the selected block. Undo takes back your last move.</p>
          <p>Every deal is built to have at least one play. The rest is yours.</p>
        </div>

        <div className="sheet-actions">
          <button type="button" className="btn btn-primary" onClick={onResume}>
            Resume
          </button>
          <div className="toggle-row">
            <button
              type="button"
              className="toggle"
              onClick={onToggleSound}
              aria-pressed={sound}
            >
              <Icon name={sound ? 'sound' : 'mute'} size={16} /> {sound ? 'Sound on' : 'Sound off'}
            </button>
            <button
              type="button"
              className="toggle"
              onClick={onToggleHaptics}
              aria-pressed={haptics}
            >
              <Icon name="haptic" size={16} /> {haptics ? 'Vibration on' : 'Vibration off'}
            </button>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onRestart}>
            Start over
          </button>
          <button type="button" className="link" onClick={onQuit}>
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}
