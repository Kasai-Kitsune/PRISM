import { Icon } from './Icons';
import { useDialog } from '../hooks/useDialog';
import type { Theme } from '../audio/music';

interface Props {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  theme: Theme;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleHaptics: () => void;
  onTheme: (theme: Theme) => void;
}

export function Pause({
  sound,
  music,
  haptics,
  theme,
  onResume,
  onRestart,
  onQuit,
  onToggleSound,
  onToggleMusic,
  onToggleHaptics,
  onTheme,
}: Props) {
  const sheetRef = useDialog<HTMLDivElement>();
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Paused, game options">
      <div className="sheet" ref={sheetRef} tabIndex={-1}>
        <p className="eyebrow">paused</p>
        <h2 className="sheet-title">Take your time.</h2>

        <div className="rules">
          <p>Drag a block onto the grid. You can also tap a block, then tap a cell.</p>
          <p>Fill a row or a column to clear it. Clears in a row build your combo multiplier.</p>
          <p>Big clears, cross clears and one-colour clears pay bonus points.</p>
          <p>The music rises when the board is crowded or a move could end the run. A turn token rotates the selected block.</p>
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
              onClick={onToggleMusic}
              aria-pressed={music}
            >
              <Icon name={music ? 'music' : 'musicOff'} size={16} /> {music ? 'Music on' : 'Music off'}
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
          <div className="theme-picker">
            <p className="eyebrow">theme</p>
            <div className="theme-options" role="group" aria-label="Music theme">
              {(['A', 'B'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className="theme-option"
                  aria-pressed={theme === option}
                  onClick={() => onTheme(option)}
                >
                  Theme-{option}
                </button>
              ))}
            </div>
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
