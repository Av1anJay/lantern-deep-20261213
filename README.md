# lantern-deep-20261213

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Av1anJay/lantern-deep-20261213/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Av1anJay/lantern-deep-20261213/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Deep is a maze escape in three depths. Each depth is a fresh procedural maze — carved by recursive backtracking, then looped so you can slip past what hunts you — lit only by the lantern you carry. Find the sun-keys to unseal the gate, gather gems, and reach the way out while hooded sentinels patrol the dark and hunt when your light comes near. Your map fills in as you walk, a needle over your head points to the next objective, and every run is timed and step-counted against par. Three difficulties change hearts, sentinel speed and score multiplier; dashing burns lantern oil.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: WASD/arrows move · Shift dash · 1/2/3 difficulty · P pause · M mute · R new run. Add `?seed=7` for a repeatable deep.

## Layout

- `game/` — the static game (open `game/index.html` from any static server; no network, no build step)
- `game/src/` — one file per job: `config`, `maze` (generation + BFS pathfinding), `world` (simulation), `render`, `audio` (synth, no files), `main`, `random`
- `main.ts` — the make.fun hand-in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game (see `shots.json`)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
