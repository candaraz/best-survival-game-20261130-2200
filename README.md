# Emberfall Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/candaraz/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/candaraz/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original survival game for the make.fun **best-survival-game-20261130-2200** bounty.
It plays entirely offline in a desktop browser — no network, no build step, no files
beyond `game/`.

## The game

You are a wanderer in **Emberfall Vale**, a green valley ringed with pines, a pond,
and berry bushes. Each day lasts about two minutes of real time; when the sun sets,
wolves come hunting.

- **Gather** — stand by a pine, a rock or a berry bush and it gathers itself:
  wood, stone, berries.
- **Build** — spend what you gathered: a **campfire** (5 wood, 3 stone) whose light
  and warmth hold the wolves back and heal you, a **torch** (2 wood) for light, a
  **wall** (4 wood) for cover. Press `1`, `2`, `3` or click the craft buttons.
- **Eat** — hunger drains all day; press `F` to eat a berry. Starving drains health.
- **Fight** — swing your axe (`Space` or click) to drive a wolf off. Three hits
  sends one fleeing.
- **Survive** — days survived, items gathered and wolves driven off make your score.
  Die, and the vale shows your final score and lets you try again (`R`).

Day and night change what is safe: the vale is bright and busy by day, dark and
dangerous at night, lit only by your fire. Wolves circle the campfire's light but
never enter it — so where you build matters as much as what you build.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk |
| Stand still by a tree / rock / bush | Gather it |
| `1` / `2` / `3` or click | Build campfire / torch / wall |
| `F` | Eat a berry |
| `Space` or click | Swing the axe |
| `M` | Mute |
| `Enter` / click | Start · `R` / click | Try again after game over |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. All art is drawn in code and all
sound is synthesized live with WebAudio — the game loads no images, audio or fonts.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `game/index.html` — the page; `game/src/` holds one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `world.js` (vale generation),
  `state.js` (clock, hunger, gathering, crafting, wolves, score), `input.js`,
  `render.js` (terrain, sprites, firelight, HUD, title, game over), `audio.js`
  (synthesized sound), `shots.js` (deterministic screenshot scenes), `main.js`
  (loop and wiring).
- `screenshots/` — four real renders: day at the base, night with wolves,
  gathering, game over.
- `serve.ts` — a tiny local static server for play-testing.

## License

MIT — see [LICENSE](LICENSE).
