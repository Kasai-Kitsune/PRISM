import { useRef, useState } from 'react';
import {
  anyPlacement,
  dailySeed,
  emptyBoard,
  generateDeal,
  mulberry32,
  randomSeed,
  resolveMove,
  rotatePiece,
  rotates,
  type Board,
  type Piece,
  type Rng,
} from './engine';

export type Status = 'menu' | 'playing' | 'paused' | 'over';

interface Snapshot {
  board: Board;
  tray: (Piece | null)[];
  score: number;
  streak: number;
  bestStreak: number;
  lines: number;
  moves: number;
  rngState: number;
}

export interface GameState {
  status: Status;
  seed: number;
  daily: boolean;
  board: Board;
  tray: (Piece | null)[];
  score: number;
  best: number;
  bestAtStart: number;
  streak: number;
  bestStreak: number;
  lines: number;
  moves: number;
  rot: number;
  undos: number;
  selected: number | null;
  history: Snapshot[];
  dealId: number;
}

export interface ClearInfo {
  cells: number[];
  colors: number[];
  points: number;
  streak: number;
  lines: number;
  bonus: string | null;
  multiplier: number;
}

export interface GameEvents {
  onStart?: () => void;
  onPlace?: (cells: number[], color: number) => void;
  onClear?: (clear: ClearInfo) => void;
  onPerfect?: () => void;
  onInvalid?: () => void;
  onRotate?: () => void;
  onUndo?: () => void;
  onToken?: (count: number) => void;
  onGameOver?: (score: number, newBest: boolean) => void;
}

const BEST_KEY = 'prism.best.v1';
const UNDO_START = 3;
const ROT_MAX = 5;

export function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    /* storage can be unavailable */
  }
}

const EMPTY_STATE: GameState = {
  status: 'menu',
  seed: 0,
  daily: false,
  board: emptyBoard(),
  tray: [],
  score: 0,
  best: 0,
  bestAtStart: 0,
  streak: 0,
  bestStreak: 0,
  lines: 0,
  moves: 0,
  rot: 1,
  undos: UNDO_START,
  selected: null,
  history: [],
  dealId: 0,
};

export function useGame(events: GameEvents) {
  const [state, setState] = useState<GameState>(() => ({
    ...EMPTY_STATE,
    best: loadBest(),
  }));
  const ref = useRef(state);
  const eventRef = useRef(events);
  eventRef.current = events;
  const rng = useRef<Rng>(mulberry32(1));

  const commit = (next: GameState) => {
    ref.current = next;
    setState(next);
  };

  const start = (seed?: number, daily = false) => {
    const chosen = seed ?? randomSeed();
    rng.current = mulberry32(chosen);
    const board = emptyBoard();
    const deal = generateDeal(board, rng.current, { streak: 0, first: true });
    const best = loadBest();
    commit({
      ...EMPTY_STATE,
      status: 'playing',
      seed: chosen,
      daily,
      board,
      tray: deal.pieces,
      best,
      bestAtStart: best,
      dealId: 1,
    });
    eventRef.current.onStart?.();
  };

  const startDaily = () => start(dailySeed(), true);

  const select = (index: number | null) => {
    const s = ref.current;
    if (s.status !== 'playing') return;
    commit({ ...s, selected: index === null || s.selected === index ? null : index });
  };

  const place = (pieceIndex: number, ox: number, oy: number) => {
    const s = ref.current;
    if (s.status !== 'playing') return;
    const piece = s.tray[pieceIndex];
    if (!piece) return;

    const result = resolveMove(s.board, piece, ox, oy, s.streak);
    if (!result) {
      eventRef.current.onInvalid?.();
      return;
    }

    const tray = s.tray.slice();
    tray[pieceIndex] = null;

    const rngState = rng.current.state;
    let nextTray: (Piece | null)[] = tray;
    let dealId = s.dealId;
    if (tray.every((p) => p === null)) {
      nextTray = generateDeal(result.board, rng.current, { streak: result.streak }).pieces;
      dealId += 1;
    }

    const clearedColors = result.cleared.map((i) =>
      result.placed.includes(i) ? piece.color : (s.board[i] ?? 0),
    );
    const earned = (result.lines >= 3 ? 2 : result.lines >= 2 ? 1 : 0) + (result.perfect ? 1 : 0);
    const rot = Math.min(ROT_MAX, s.rot + earned);
    const score = s.score + result.points;
    const best = Math.max(s.best, score);
    const remaining = nextTray.filter((p): p is Piece => p !== null);
    const dead = !anyPlacement(result.board, remaining);
    const newBest = score > s.bestAtStart;

    if (score > s.best) saveBest(score);

    commit({
      ...s,
      board: result.board,
      tray: nextTray,
      score,
      best,
      streak: result.streak,
      bestStreak: Math.max(s.bestStreak, result.streak),
      lines: s.lines + result.lines,
      moves: s.moves + 1,
      rot,
      selected: null,
      dealId,
      status: dead ? 'over' : 'playing',
      history: [
        ...s.history,
        {
          board: s.board,
          tray: s.tray,
          score: s.score,
          streak: s.streak,
          bestStreak: s.bestStreak,
          lines: s.lines,
          moves: s.moves,
          rngState,
        },
      ].slice(-30),
    });

    eventRef.current.onPlace?.(result.placed, piece.color);
    if (result.lines > 0) {
      eventRef.current.onClear?.({
        cells: result.cleared,
        colors: clearedColors,
        points: result.points,
        streak: result.streak,
        lines: result.lines,
        bonus: result.bonus,
        multiplier: result.multiplier,
      });
    }
    if (result.perfect) eventRef.current.onPerfect?.();
    if (earned > 0) eventRef.current.onToken?.(earned);
    if (dead) eventRef.current.onGameOver?.(score, newBest);
  };

  const rotateSelected = (): boolean => {
    const s = ref.current;
    if (s.status !== 'playing' || s.selected === null || s.rot < 1) return false;
    const piece = s.tray[s.selected];
    if (!piece || !rotates(piece)) return false;
    const tray = s.tray.slice();
    tray[s.selected] = rotatePiece(piece);
    commit({ ...s, tray, rot: s.rot - 1 });
    eventRef.current.onRotate?.();
    return true;
  };

  const undo = () => {
    const s = ref.current;
    if (s.undos < 1 || s.history.length === 0) return;
    const { rngState, ...snap } = s.history[s.history.length - 1];
    rng.current.state = rngState;
    commit({
      ...s,
      ...snap,
      history: s.history.slice(0, -1),
      undos: s.undos - 1,
      status: 'playing',
      selected: null,
    });
    eventRef.current.onUndo?.();
  };

  const pause = () => {
    const s = ref.current;
    if (s.status !== 'playing') return;
    commit({ ...s, status: 'paused', selected: null });
  };

  const resume = () => {
    const s = ref.current;
    if (s.status !== 'paused') return;
    commit({ ...s, status: 'playing' });
  };

  const quit = () => {
    commit({ ...EMPTY_STATE, best: loadBest() });
  };

  const restart = () => start();

  const selectedPiece = state.selected === null ? null : (state.tray[state.selected] ?? null);

  return {
    ...state,
    start,
    startDaily,
    restart,
    select,
    place,
    rotateSelected,
    undo,
    pause,
    resume,
    quit,
    canUndo: state.undos > 0 && state.history.length > 0,
    canRotate: selectedPiece !== null && state.rot > 0 && rotates(selectedPiece),
  };
}
