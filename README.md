# best-flight-game-20261219

[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/backburner036-prog/best-flight-game-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/backburner036-prog/best-flight-game-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**ANGIN TIMUR — Thread the Monsoon Gates.** A chase-view flight game over a
sunset Nusantara archipelago, flown in a little courier plane with batik
parang wings and a wayang gunungan tail. One sortie, three jobs: thread
twelve golden monsoon gates between volcanoes and sawah terraces, drop cargo
to a harbour full of pinisi schooners, then land gently on runway 36 at
Bandara Angin Timur. Fuel, hull damage, stalls and a gusting east wind turn
every throttle decision into a trade-off. Giant lit ALT / SPD / HDG
instruments, an attitude ball, compass strip and a synthesised gamelan,
engine and wind soundtrack (no audio files, no network, no build step).

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Controls: arrow keys / WASD or hold the mouse to bank and pitch,
Shift / Ctrl for throttle, Space to drop cargo, P to pause, M to mute.
Screenshot hooks: `?shot=cover|title|landing|victory`; logic autotest:
`?autotest=1` (reports PASS 21/21 in the page title).

Hand-in program (Node 22): `MAKEFUN_OUTPUT_DIR=/tmp/flight-out node main.ts`
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` via the vendored make.fun library.

## Source layout

One clear job per file under `game/src/`: `terrain.js` (archipelago, harbours,
runway), `aircraft.js` (flight model, stall, wind, touchdown judgement),
`rings.js` (the twelve gates), `missions.js` (sortie flow and scoring),
`hud.js` (lit instruments), `audio.js` (synthesised gamelan/engine/wind),
`input.js` (keyboard and mouse), `render.js` (pseudo-3D chase view),
`main.js` (game loop, screens, screenshot hooks, autotest).

---

<sub>Entered on [make.fun](https://make.fun/?ref=amber-comet-97&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
