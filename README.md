# PRISM

A block puzzle with a fair deal. Drop three blocks at a time onto an 8x8 grid, clear full rows and columns, and keep going as long as you can.

![PRISM](public/favicon.svg)

## Play

```bash
npm install
npm run dev
```

Then open http://localhost:3001.

## How to play

- You get three blocks at a time. Drag one onto the board, or select it and tap a cell.
- Fill a whole row or column to clear it. Clear two or more lines in one move for bigger points.
- Chain clears on back to back moves to build a combo multiplier.
- The run ends when none of your blocks fit anywhere.
- Every deal has at least one play. A dead board comes from earlier moves, not a bad draw.

You get 3 undos per run. You start with 1 turn and earn more for multi line and perfect clears, up to 5.

**Seeded run** gives everyone the same sequence for the day. The result screen shows a short seed, so you can share a board and compare scores.

## Controls

- Mouse or touch: drag, or pick a block and tap.
- Keys: `1` `2` `3` select a block, arrow keys aim, `Enter` or `Space` place, `R` turn, `U` or `Ctrl/Cmd+Z` undo, `Esc` pause.

## Settings

Sound, music and vibration toggle on the menu and in pause. Two music themes. The game follows your system's reduced motion setting and turns off extra effects when it is on.

## Build

```bash
npm run build     # typecheck and bundle
npm run preview   # serve the build
```

Built with React, TypeScript and Vite. No backend, no accounts, no network calls at runtime. Best score and settings stay in `localStorage`. Sound effects are made in the browser with the Web Audio API, and the two music tracks loop from `public/music`.

## License

MIT. See [LICENSE](LICENSE).
