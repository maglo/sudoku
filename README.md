# Sudoku

Offline-capable Sudoku for iPhone (and any browser). Served with GitHub Pages at
https://maglo.github.io/sudoku/

Install: open the URL in Safari → Share → Add to Home Screen. Open it once while online;
after that it starts in airplane mode. Progress and history are stored on the device.

History (clock button): every board played, with best time and attempts per board, filter on
solved/unsolved, and "Spela" to retry any board. Share a board as a link like
`https://maglo.github.io/sudoku/#medel-1234`: the board is fully defined by level + number.

Updating: change the files and bump `VERSION` in `sw.js`, otherwise phones keep the old copy.

Development: see `CLAUDE.md`. `npm install && npm run check && npm test` runs the same checks as CI.
