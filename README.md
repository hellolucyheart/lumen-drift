# lumen-drift

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hellolucyheart/lumen-drift/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hellolucyheart/lumen-drift/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Lumen Drift** is an original arcade game: you are a glow-moth drifting through a dark cavern, eating golden spores and dodging falling embers. One rule learned in ten seconds — collect the light, dodge the fire — and a hundred rounds to master: spores build a combo that multiplies every point, grazing an ember (a close shave, no touch) pays a bonus that grows with every consecutive graze in the chain, and every 25 seconds a new wave falls in a new pattern — rain, stream, fan, spiral — faster and denser than the last. Ward, Magnet and Slow-Time power-ups drop from the sky; three lives, then the light fades, and R flies you again instantly.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no installs, no network — the game is plain static files and runs entirely offline. Node 22 and a browser are all it needs.

## Controls

- **Move:** WASD / arrow keys, or steer with the mouse
- **Start / restart:** Enter or click (R restarts instantly, even mid-flight)
- **Pause:** P or Esc · **Mute:** M

## What is inside

- `game/` — the game itself: `index.html` and one JavaScript file per job under `src/` — `config.js` (field, tuning, palette), `random.js` (seeded RNG), `input.js` (keyboard + mouse, edge-triggered), `audio.js` (synthesized WebAudio sounds, no audio files), `world.js` (the rules: moth, spores, embers, waves, combo, graze, power-ups), `render.js` (cavern sky, sprites, HUD, title and game-over screens), `shots.js` (the staged scenes the screenshots were taken from) and `main.js` (the fixed-step loop and the screens).
- `main.ts` — the program that hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library.
- `screenshots/` — four real renders of the game running: the title, a mid-wave chase with a combo running, a graze paying off, and the game-over screen with the final score.

---

<sub>Entered on [make.fun](https://make.fun/?ref=68wvraae&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
