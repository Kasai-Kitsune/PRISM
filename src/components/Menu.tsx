import { Icon } from './Icons';

interface Props {
  best: number;
  sound: boolean;
  music: boolean;
  haptics: boolean;
  onPlay: () => void;
  onDaily: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleHaptics: () => void;
}

const GEM = [
  { col: 2, row: 1, color: 1 },
  { col: 1, row: 2, color: 3 },
  { col: 2, row: 2, color: 4 },
  { col: 3, row: 2, color: 0 },
  { col: 2, row: 3, color: 2 },
];

export function Menu({
  best,
  sound,
  music,
  haptics,
  onPlay,
  onDaily,
  onToggleSound,
  onToggleMusic,
  onToggleHaptics,
}: Props) {
  const date = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <main className="menu">
      <div className="menu-hero">
        <div className="gem" aria-hidden="true">
          {GEM.map((tile, i) => (
            <span
              key={i}
              className={`tile c${tile.color}`}
              style={{
                gridColumn: tile.col,
                gridRow: tile.row,
                animationDelay: `${i * 0.07}s`,
              }}
            />
          ))}
        </div>
        <h1 className="wordmark">prism</h1>
        <p className="tagline">A block puzzle with a fair deal.</p>
      </div>

      <div className="menu-actions">
        <button type="button" className="btn btn-primary" onClick={onPlay}>
          Play
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDaily}>
          Seeded run
          <span className="btn-aside">{date}</span>
        </button>
        <p className="menu-best">
          Best <b>{best.toLocaleString()}</b>
        </p>
      </div>

      <div className="menu-foot">
        <ul className="promises">
          <li>
            <span className="pip" /> No ads. No timers. No internet.
          </li>
          <li>
            <span className="pip" /> Every deal has a play.
          </li>
          <li>
            <span className="pip" /> Turn a block when you need to.
          </li>
        </ul>
        <div className="menu-toggles">
          <button
            type="button"
            className="toggle"
            onClick={onToggleSound}
            aria-pressed={sound}
            aria-label={sound ? 'Sound on' : 'Sound off'}
          >
            <Icon name={sound ? 'sound' : 'mute'} size={16} />
            {sound ? 'Sound' : 'Muted'}
          </button>
          <button
            type="button"
            className="toggle"
            onClick={onToggleMusic}
            aria-pressed={music}
            aria-label={music ? 'Music on' : 'Music off'}
          >
            <Icon name={music ? 'music' : 'musicOff'} size={16} />
            {music ? 'Music' : 'Muted'}
          </button>
          <button
            type="button"
            className="toggle"
            onClick={onToggleHaptics}
            aria-pressed={haptics}
            aria-label={haptics ? 'Vibration on' : 'Vibration off'}
          >
            <Icon name="haptic" size={16} />
            {haptics ? 'Feel' : 'Still'}
          </button>
        </div>
      </div>
    </main>
  );
}
