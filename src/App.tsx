import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  GAP,
  N,
  anyPlacement,
  dangerState,
  fitsAt,
  resolveMove,
  type Piece,
} from './game/engine';
import { useGame } from './game/useGame';
import { Sfx } from './audio/sfx';
import { Music, type Theme } from './audio/music';
import { Fx } from './fx/Fx';
import { Board, type Aim, type Preview } from './components/Board';
import { Tray } from './components/Tray';
import { Menu } from './components/Menu';
import { GameOver } from './components/GameOver';
import { Pause } from './components/Pause';
import { PieceView } from './components/PieceView';
import { Score } from './components/Score';
import { Icon } from './components/Icons';

interface DragState {
  index: number;
  piece: Piece;
  pointerId: number;
  startX: number;
  startY: number;
  clientX: number;
  clientY: number;
  ox: number | null;
  oy: number | null;
  valid: boolean;
  moved: boolean;
  wasSelected: boolean;
}

interface Geometry {
  rect: DOMRect;
  cell: number;
  pitch: number;
}

interface FloatState {
  id: number;
  points: number;
  streak: number;
  bonus: string | null;
  multiplier: number;
}

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return fallback;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    /* ignore */
  }
}

function readTheme(): Theme {
  try {
    return localStorage.getItem('prism.theme') === 'B' ? 'B' : 'A';
  } catch {
    return 'A';
  }
}

function writeTheme(theme: Theme): void {
  try {
    localStorage.setItem('prism.theme', theme);
  } catch {
    /* ignore */
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function dragLift(cell: number): number {
  return Math.min(84, cell * 1.15 + 24);
}

function comboWord(streak: number): string {
  if (streak >= 8) return 'prismatic';
  if (streak >= 5) return 'radiant';
  if (streak >= 4) return 'brilliant';
  if (streak >= 3) return 'clean';
  return 'nice';
}

export default function App() {
  const sfxRef = useRef<Sfx | null>(null);
  if (!sfxRef.current) sfxRef.current = new Sfx();
  const sfx = sfxRef.current;

  const musicRef = useRef<Music | null>(null);
  if (!musicRef.current) musicRef.current = new Music();
  const music = musicRef.current;

  const [sound, setSound] = useState(() => readFlag('prism.sound', true));
  const [musicOn, setMusicOn] = useState(() => readFlag('prism.music', true));
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [haptics, setHaptics] = useState(() => readFlag('prism.haptics', true));
  const [seen, setSeen] = useState(() => readFlag('prism.seen', false));
  const [float, setFloat] = useState<FloatState | null>(null);
  const [flash, setFlash] = useState(0);
  const [hover, setHover] = useState<{ ox: number; oy: number } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [cell, setCell] = useState(38);
  const [cursor, setCursor] = useState({ x: 3, y: 3 });
  const [cursorActive, setCursorActive] = useState(false);
  const [boardFocused, setBoardFocused] = useState(false);
  const [announce, setAnnounce] = useState('');

  const gridRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shakerRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<Fx | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const boardPress = useRef<number | null>(null);
  const geomRef = useRef<Geometry | null>(null);
  const moveRaf = useRef(0);
  const pendingMove = useRef<{ x: number; y: number } | null>(null);
  const shakeRaf = useRef(0);
  const floatSeq = useRef(0);
  const flashTimer = useRef(0);
  const previousLines = useRef(0);

  const buzz = (pattern: number | number[]) => {
    if (!haptics) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      /* unsupported */
    }
  };

  const shake = (power: number) => {
    if (reducedMotion()) return;
    const el = shakerRef.current;
    if (!el) return;
    cancelAnimationFrame(shakeRaf.current);
    const start = performance.now();
    const duration = 280;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const amp = Math.pow(1 - p, 2) * 7 * power;
      el.style.transform = `translate3d(${(Math.random() * 2 - 1) * amp}px, ${
        (Math.random() * 2 - 1) * amp
      }px, 0) rotate(${(Math.random() * 2 - 1) * amp * 0.05}deg)`;
      if (p < 1) shakeRaf.current = requestAnimationFrame(tick);
      else el.style.transform = '';
    };
    shakeRaf.current = requestAnimationFrame(tick);
  };

  const game = useGame({
    onStart: () => {
      sfx.unlock();
      sfx.start();
      music.unlock();
    },
    onPlace: (cells, color) => {
      sfx.place(color);
      buzz(8);
      if (!reducedMotion()) fxRef.current?.dust(cells, color);
      setSeen(true);
      setHover(null);
    },
    onClear: ({ cells, colors, points, streak, lines, bonus, multiplier }) => {
      sfx.clear(streak, lines);
      buzz([0, 12, 26, 12]);
      if (!reducedMotion()) {
        fxRef.current?.fracture(cells, colors, lines >= 2 ? 1.6 : 1.1);
        fxRef.current?.burst(cells, colors, lines >= 2 ? 1.6 : 1.1);
      }
      shake(lines >= 2 ? 1.6 : 0.7);
      setFloat({ id: ++floatSeq.current, points, streak, bonus, multiplier });
      setFlash(1);
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(0), 380);
    },
    onPerfect: () => {
      sfx.perfect();
      shake(2);
    },
    onInvalid: () => {
      sfx.invalid();
      buzz(18);
    },
    onRotate: () => {
      sfx.rotate();
      buzz(6);
    },
    onUndo: () => {
      sfx.undo();
      buzz(6);
    },
    onToken: () => sfx.token(),
    onGameOver: () => {
      sfx.over();
      buzz([0, 26, 60, 30]);
    },
  });

  const live = game.status !== 'menu';
  const heat = Math.max(flash, Math.min(1, game.streak / 8));
  const hot = game.streak >= 3;
  // Recomputed only when the board or the tray changes, not on every pointer frame.
  const blocked = useMemo(
    () =>
      game.tray.map((piece) => (piece ? !anyPlacement(game.board, [piece]) : false)),
    [game.board, game.tray],
  );
  const danger = useMemo(
    () =>
      (game.status === 'playing' || game.status === 'paused') &&
      dangerState(game.board, game.tray),
    [game.status, game.board, game.tray],
  );
  // The pause track plays on the main menu and while the pause menu is open.
  const pauseTrack = game.status === 'menu' || game.status === 'paused';

  useEffect(() => {
    sfx.setEnabled(sound);
    writeFlag('prism.sound', sound);
  }, [sound, sfx]);

  useEffect(() => {
    music.setTheme(theme);
    writeTheme(theme);
  }, [theme, music]);

  useEffect(() => {
    music.setEnabled(musicOn);
    writeFlag('prism.music', musicOn);
  }, [musicOn, music]);

  useEffect(() => {
    music.setDanger(danger);
  }, [danger, music]);

  useEffect(() => {
    music.setPaused(pauseTrack);
  }, [pauseTrack, music]);

  useEffect(() => () => music.destroy(), [music]);

  useEffect(() => {
    writeFlag('prism.haptics', haptics);
  }, [haptics]);

  useEffect(() => {
    writeFlag('prism.seen', seen);
  }, [seen]);

  useEffect(() => {
    if (!float) return;
    const timer = window.setTimeout(() => setFloat(null), 1150);
    return () => window.clearTimeout(timer);
  }, [float]);

  useEffect(() => {
    if (!live) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const instance = new Fx(canvas);
    fxRef.current = instance;
    return () => {
      instance.destroy();
      if (fxRef.current === instance) fxRef.current = null;
    };
  }, [live]);

  useEffect(() => {
    if (!live) return;
    const grid = gridRef.current;
    if (!grid) return;
    const update = () => {
      geomRef.current = null;
      const width = grid.getBoundingClientRect().width;
      if (width > 0) setCell((width - GAP * (N - 1)) / N);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [live]);

  useEffect(() => {
    setHover(null);
  }, [game.selected, game.dealId, game.rot]);

  useEffect(() => {
    const clear = () => {
      geomRef.current = null;
    };
    window.addEventListener('resize', clear);
    window.addEventListener('orientationchange', clear);
    return () => {
      window.removeEventListener('resize', clear);
      window.removeEventListener('orientationchange', clear);
    };
  }, []);

  useEffect(
    () => () => {
      cancelAnimationFrame(shakeRaf.current);
      cancelAnimationFrame(moveRaf.current);
      window.clearTimeout(flashTimer.current);
    },
    [],
  );

  useEffect(() => {
    const gained = game.lines - previousLines.current;
    if (gained > 0) {
      setAnnounce(
        `${gained} line${gained === 1 ? '' : 's'} cleared. Score ${game.score.toLocaleString()}.`,
      );
    }
    previousLines.current = game.lines;
  }, [game.lines, game.score]);

  useEffect(() => {
    if (!drag) return;
    const release = (event: PointerEvent) => {
      if (dragRef.current && event.pointerId === dragRef.current.pointerId) {
        stopMoveLoop();
        dragRef.current = null;
        setDrag(null);
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [drag !== null]);

  useEffect(() => {
    const release = (event: PointerEvent) => {
      if (boardPress.current === event.pointerId) boardPress.current = null;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, []);

  const onKey = (event: KeyboardEvent) => {
    // A key press is a gesture too, so the menu track can start without a click.
    music.unlock();
    if (event.key === 'Escape') {
      if (event.repeat) return;
      if (game.status === 'playing') game.pause();
      else if (game.status === 'paused') game.resume();
      return;
    }
    if (game.status !== 'playing') return;
    sfx.unlock();
    if (event.key === '1' || event.key === '2' || event.key === '3') {
      const index = Number(event.key) - 1;
      // Select, never toggle: pressing the number again must keep the block.
      if (game.tray[index] && game.selected !== index) game.select(index);
      setCursorActive(true);
      gridRef.current?.focus({ preventScroll: true });
    } else if (
      event.key === 'ArrowUp' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight'
    ) {
      if (game.selected === null) return;
      event.preventDefault();
      moveCursor(
        event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0,
        event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0,
      );
    } else if (event.key.toLowerCase() === 'r') {
      if (event.repeat) return;
      game.rotateSelected();
    } else if (
      event.key.toLowerCase() === 'u' ||
      ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z')
    ) {
      event.preventDefault();
      if (event.repeat) return;
      game.undo();
    }
  };

  // Keep one listener for the life of the app; the latest handler lives in a ref.
  const keyRef = useRef(onKey);
  useEffect(() => {
    keyRef.current = onKey;
  });
  useEffect(() => {
    const handler = (event: KeyboardEvent) => keyRef.current(event);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* Cache the grid geometry for the length of a gesture. Reading it on every
     pointer move forces a layout, which is the main drag cost on phones. */
  const measure = (): Geometry | null => {
    if (geomRef.current) return geomRef.current;
    const grid = gridRef.current;
    if (!grid) return null;
    const rect = grid.getBoundingClientRect();
    if (rect.width === 0) return null;
    const size = (rect.width - GAP * (N - 1)) / N;
    geomRef.current = { rect, cell: size, pitch: size + GAP };
    return geomRef.current;
  };

  const targetFor = (
    clientX: number,
    clientY: number,
    piece: Piece,
    mode: 'drag' | 'tap',
  ): { ox: number; oy: number; valid: boolean } | null => {
    const metrics = measure();
    if (!metrics) return null;
    const { rect, cell: size, pitch } = metrics;

    if (mode === 'drag') {
      const far =
        clientX < rect.left - size * 2.5 ||
        clientX > rect.right + size * 2.5 ||
        clientY < rect.top - size * 5 ||
        clientY > rect.bottom + size * 2.5;
      if (far) return null;
    }

    let ox: number;
    let oy: number;
    if (mode === 'drag') {
      const pixelW = piece.w * size + (piece.w - 1) * GAP;
      const pixelH = piece.h * size + (piece.h - 1) * GAP;
      ox = Math.round((clientX - pixelW / 2 - rect.left) / pitch);
      oy = Math.round((clientY - pixelH - dragLift(size) - rect.top) / pitch);
    } else {
      const cx = Math.floor((clientX - rect.left) / pitch);
      const cy = Math.floor((clientY - rect.top) / pitch);
      if (cx < 0 || cy < 0 || cx >= N || cy >= N) return null;
      ox = cx - Math.floor((piece.w - 1) / 2);
      oy = cy - Math.floor((piece.h - 1) / 2);
    }

    return snapAnchor(piece, ox, oy);
  };

  const snapAnchor = (piece: Piece, rawX: number, rawY: number) => {
    const maxX = N - piece.w;
    const maxY = N - piece.h;
    const ox = clamp(rawX, 0, maxX);
    const oy = clamp(rawY, 0, maxY);

    if (fitsAt(game.board, piece.cells, ox, oy)) return { ox, oy, valid: true };

    const offsets: [number, number][] = [
      [0, -1],
      [-1, 0],
      [1, 0],
      [0, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [dx, dy] of offsets) {
      const nx = clamp(ox + dx, 0, maxX);
      const ny = clamp(oy + dy, 0, maxY);
      if (fitsAt(game.board, piece.cells, nx, ny)) return { ox: nx, oy: ny, valid: true };
    }
    return { ox, oy, valid: false };
  };

  const anchorForCell = (piece: Piece, cx: number, cy: number) =>
    snapAnchor(piece, cx - Math.floor((piece.w - 1) / 2), cy - Math.floor((piece.h - 1) / 2));

  const applyDrag = (next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  /* One update per animation frame. A 120 Hz touch screen can send several
     pointer moves per frame, and each one used to re-render the whole app. */
  const flushMove = () => {
    moveRaf.current = 0;
    const current = dragRef.current;
    const point = pendingMove.current;
    if (!current || !point) return;
    const moved =
      current.moved ||
      Math.hypot(point.x - current.startX, point.y - current.startY) > 7;
    if (!moved) return;
    const target = targetFor(point.x, point.y, current.piece, 'drag');
    applyDrag({
      ...current,
      moved: true,
      clientX: point.x,
      clientY: point.y,
      ox: target?.ox ?? null,
      oy: target?.oy ?? null,
      valid: target?.valid ?? false,
    });
  };

  const onSlotPointerDown = (index: number, event: ReactPointerEvent<HTMLDivElement>) => {
    if (game.status !== 'playing' || !event.isPrimary || event.button !== 0) return;
    const piece = game.tray[index];
    if (!piece) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const wasSelected = game.selected === index;
    if (!wasSelected) game.select(index);
    setHover(null);
    setCursorActive(false);
    applyDrag({
      index,
      piece,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      clientX: event.clientX,
      clientY: event.clientY,
      ox: null,
      oy: null,
      valid: false,
      moved: false,
      wasSelected,
    });
    sfx.unlock();
    sfx.pickup();
  };

  const onSlotPointerMove = (index: number, event: ReactPointerEvent<HTMLDivElement>) => {
    const current = dragRef.current;
    if (!current || current.index !== index || event.pointerId !== current.pointerId) return;
    pendingMove.current = { x: event.clientX, y: event.clientY };
    if (moveRaf.current) return;
    moveRaf.current = requestAnimationFrame(flushMove);
  };

  const stopMoveLoop = () => {
    if (moveRaf.current) {
      cancelAnimationFrame(moveRaf.current);
      moveRaf.current = 0;
    }
    pendingMove.current = null;
  };

  const onSlotPointerUp = (index: number, event: ReactPointerEvent<HTMLDivElement>) => {
    const current = dragRef.current;
    if (!current || current.index !== index || event.pointerId !== current.pointerId) return;
    stopMoveLoop();
    const moved =
      current.moved ||
      Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 7;
    applyDrag(null);
    if (!moved) {
      if (current.wasSelected) game.select(null);
      return;
    }
    const target = targetFor(event.clientX, event.clientY, current.piece, 'drag');
    if (target && target.valid) {
      game.place(index, target.ox, target.oy);
    } else if (target) {
      sfx.invalid();
    }
  };

  const onSlotPointerCancel = (index: number, event: ReactPointerEvent<HTMLDivElement>) => {
    const current = dragRef.current;
    if (!current || current.index !== index || event.pointerId !== current.pointerId) return;
    stopMoveLoop();
    applyDrag(null);
  };

  const onBoardPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    if (dragRef.current || game.selected === null) return;
    setCursorActive(false);
    const piece = game.tray[game.selected];
    if (!piece) return;
    boardPress.current = event.pointerId;
    setHover(targetFor(event.clientX, event.clientY, piece, 'tap'));
  };

  const onBoardPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary) return;
    if (dragRef.current || game.selected === null) return;
    setCursorActive(false);
    const piece = game.tray[game.selected];
    if (!piece) return;
    setHover(targetFor(event.clientX, event.clientY, piece, 'tap'));
  };

  const onBoardPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    const pressed = boardPress.current === event.pointerId;
    boardPress.current = null;
    if (!pressed || dragRef.current || game.selected === null) return;
    const piece = game.tray[game.selected];
    if (!piece) return;
    const target = targetFor(event.clientX, event.clientY, piece, 'tap');
    if (target && target.valid) {
      game.place(game.selected, target.ox, target.oy);
      setHover(null);
    } else if (target) {
      sfx.invalid();
    }
  };

  const moveCursor = (dx: number, dy: number) => {
    setCursorActive(true);
    setCursor((current) => ({
      x: clamp(current.x + dx, 0, N - 1),
      y: clamp(current.y + dy, 0, N - 1),
    }));
  };

  const placeAtCursor = () => {
    if (game.status !== 'playing' || game.selected === null) return;
    const piece = game.tray[game.selected];
    if (!piece) return;
    sfx.unlock();
    const target = anchorForCell(piece, cursor.x, cursor.y);
    if (target.valid) game.place(game.selected, target.ox, target.oy);
    else sfx.invalid();
  };

  useEffect(() => {
    if (!cursorActive || !boardFocused || game.selected === null) return;
    const piece = game.tray[game.selected];
    if (!piece) return;
    const target = anchorForCell(piece, cursor.x, cursor.y);
    setHover(target.valid ? { ox: target.ox, oy: target.oy } : null);
  }, [
    cursorActive,
    boardFocused,
    cursor.x,
    cursor.y,
    game.selected,
    game.board,
    game.tray,
    game.rot,
  ]);

  const activePiece: Piece | null =
    drag?.piece ??
    (game.selected !== null ? (game.tray[game.selected] ?? null) : null);
  const anchor =
    drag && drag.ox !== null && drag.oy !== null
      ? { ox: drag.ox, oy: drag.oy }
      : !drag
        ? hover
        : null;

  let preview: Preview | null = null;
  if (activePiece && anchor) {
    const result = resolveMove(game.board, activePiece, anchor.ox, anchor.oy, game.streak);
    if (result) {
      preview = {
        cells: result.placed,
        clears: result.cleared,
        color: activePiece.color,
        points: result.points,
      };
    }
  }

  let aim: Aim | null = null;
  if (preview && preview.clears.length > 0 && activePiece && anchor) {
    const pitch = cell + GAP;
    const pieceWidth = activePiece.w * cell + (activePiece.w - 1) * GAP;
    const boardWidth = N * cell + (N - 1) * GAP;
    aim = {
      left: clamp(anchor.ox * pitch + pieceWidth / 2, 34, boardWidth - 34),
      top: clamp(anchor.oy * pitch - 16, 4, boardWidth - 22),
      points: preview.points,
    };
  }

  const selectFromTrayKey = (index: number) => {
    if (game.status !== 'playing') return;
    const piece = game.tray[index];
    if (!piece) return;
    if (game.selected !== index) game.select(index);
    setCursorActive(true);
    gridRef.current?.focus({ preventScroll: true });
  };

  const handleRestart = () => game.restart();
  const handleQuit = () => game.quit();

  /* Start or stop in the click itself. iOS only opens the media element from
     a gesture; waiting for the effect can lose that permission. */
  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    music.setEnabled(next);
  };

  const chooseTheme = (next: Theme) => {
    setTheme(next);
    music.setTheme(next);
  };

  return (
    <div
      className="app"
      onPointerDown={() => {
        sfx.unlock();
        music.unlock();
      }}
    >
      <div className="ambient" aria-hidden="true">
        <div className="glow g1" />
        <div className="glow g2" />
        <div className="glow g3" />
        <div className="grain" />
      </div>

      {game.status === 'menu' ? (
        <Menu
          best={game.best}
          sound={sound}
          music={musicOn}
          haptics={haptics}
          onPlay={() => game.start()}
          onDaily={() => game.startDaily()}
          onToggleSound={() => setSound((v) => !v)}
          onToggleMusic={toggleMusic}
          onToggleHaptics={() => setHaptics((v) => !v)}
        />
      ) : (
        <div className="game">
          <header className="bar">
            <div className="brand">
              prism<span className="brand-mark">◆</span>
            </div>
            <div className="bar-actions">
              <button
                type="button"
                className="icon-btn"
                aria-label={sound ? 'Mute sound effects' : 'Unmute sound effects'}
                aria-pressed={sound}
                onClick={() => setSound((v) => !v)}
              >
                <Icon name={sound ? 'sound' : 'mute'} size={19} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={musicOn ? 'Mute music' : 'Unmute music'}
                aria-pressed={musicOn}
                onClick={toggleMusic}
              >
                <Icon name={musicOn ? 'music' : 'musicOff'} size={19} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={haptics ? 'Turn off vibration' : 'Turn on vibration'}
                aria-pressed={haptics}
                onClick={() => setHaptics((v) => !v)}
              >
                <Icon name="haptic" size={19} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Pause"
                onClick={game.pause}
              >
                <Icon name="pause" size={18} />
              </button>
            </div>
          </header>

          <section className="readout">
            <div>
              <p className="eyebrow">score</p>
              <Score value={game.score} />
            </div>
            <div className="readout-side">
              <p className="best">
                best <b>{game.best.toLocaleString()}</b>
              </p>
              <p className={`combo${game.streak >= 2 ? ' is-hot' : ''}`}>
                <b>×{game.streak}</b> combo
              </p>
            </div>
          </section>
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>

          <div className="board-wrap">
            <div className="shaker" ref={shakerRef}>
              <Board
                board={game.board}
                preview={preview}
                aim={aim}
                heat={heat}
                hot={hot}
                gridRef={gridRef}
                canvasRef={canvasRef}
                onPointerDown={onBoardPointerDown}
                onPointerMove={onBoardPointerMove}
                onPointerLeave={() => setHover(null)}
                onPointerUp={onBoardPointerUp}
                onPointerCancel={() => setHover(null)}
                cursor={cursor}
                cursorVisible={cursorActive && boardFocused && game.selected !== null}
                onCursorPlace={placeAtCursor}
                onFocus={() => setBoardFocused(true)}
                onBlur={() => {
                  setBoardFocused(false);
                  setCursorActive(false);
                }}
              />
            </div>
            {float && (
              <div className="float" key={float.id} aria-hidden="true">
                <div className="float-points">+{float.points.toLocaleString()}</div>
                {float.streak >= 2 && (
                  <div className="float-word">{comboWord(float.streak)}</div>
                )}
                {(float.bonus || float.streak >= 2) && (
                  <div className="float-bonus">
                    {float.bonus}
                    {float.streak >= 2
                      ? `${float.bonus ? ' · ' : 'combo '}×${float.multiplier
                          .toFixed(2)
                          .replace(/\.?0+$/, '')}`
                      : ''}
                  </div>
                )}
              </div>
            )}
          </div>

          <Tray
            key={game.dealId}
            tray={game.tray}
            selected={game.selected}
            rot={game.rot}
            blocked={blocked}
            dragIndex={drag?.index ?? null}
            onPointerDown={onSlotPointerDown}
            onPointerMove={onSlotPointerMove}
            onPointerUp={onSlotPointerUp}
            onPointerCancel={onSlotPointerCancel}
            onRotate={game.rotateSelected}
            onSelect={selectFromTrayKey}
          />

          <div className={`fairline${seen ? '' : ' is-hint'}`}>
            {seen ? (
              <>
                <span className="dot" /> every deal has a play
              </>
            ) : (
              <>drag a block · or select it and tap</>
            )}
          </div>

          <footer className="dock">
            <button
              type="button"
              className="tool"
              onClick={game.undo}
              disabled={!game.canUndo}
              aria-label={`Undo last move, ${game.undos} left`}
            >
              <Icon name="undo" size={15} />
              undo
              <em key={`undo-${game.undos}`}>{game.undos}</em>
            </button>
            <button
              type="button"
              className="tool"
              onClick={game.rotateSelected}
              disabled={!game.canRotate}
              aria-label={`Turn the selected block, ${game.rot} ${
                game.rot === 1 ? 'turn' : 'turns'
              } left`}
            >
              <Icon name="rotate" size={15} />
              turn
              <em key={`rot-${game.rot}`} className="pop">
                {game.rot}
              </em>
            </button>
          </footer>
        </div>
      )}

      {drag && drag.moved && (
        <div
          className={`drag${drag.valid ? '' : ' is-invalid'}`}
          style={{
            transform: `translate3d(${
              drag.clientX - (drag.piece.w * cell + (drag.piece.w - 1) * GAP) / 2
            }px, ${
              drag.clientY -
              (drag.piece.h * cell + (drag.piece.h - 1) * GAP) -
              dragLift(cell)
            }px, 0)`,
          }}
        >
          <PieceView piece={drag.piece} unit={cell} gap={GAP} />
        </div>
      )}

      {game.status === 'over' && (
        <GameOver
          score={game.score}
          best={game.best}
          lines={game.lines}
          bestStreak={game.bestStreak}
          moves={game.moves}
          undos={game.undos}
          seed={game.seed}
          daily={game.daily}
          newBest={game.score > game.bestAtStart}
          onRestart={handleRestart}
          onUndo={game.undo}
          onQuit={handleQuit}
        />
      )}

      {game.status === 'paused' && (
        <Pause
          sound={sound}
          music={musicOn}
          haptics={haptics}
          theme={theme}
          onResume={game.resume}
          onRestart={handleRestart}
          onQuit={handleQuit}
          onToggleSound={() => setSound((v) => !v)}
          onToggleMusic={toggleMusic}
          onToggleHaptics={() => setHaptics((v) => !v)}
          onTheme={chooseTheme}
        />
      )}
    </div>
  );
}
