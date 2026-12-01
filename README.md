[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/afrzh11/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/afrzh11/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall Vale

A survival game in one valley, built for the [make.fun bounty](https://make.fun/bounty/best-survival-game-20261130-2200) — *Make the best survival game*.

Gather by day, build a campfire, and live through three dawns. By day you chop wood, crack stone and pick berries across the meadow and around the pond. At dusk the light goes, wolves slip out of the trees, and only firelight keeps them back. Eat to stay fed, keep your health up by the fire, and raise a fence wall around your camp. Survive three dawns and the valley is yours.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with `node serve.ts` and open http://localhost:8080). No network requests, no build step — every file the game loads lives under `game/`.

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E (hold) | Gather the nearest tree, rock or berry bush |
| Space / click | Swing the axe (attack wolves, or chop what is near) |
| 1 | Build a campfire — 5 wood, 3 stone |
| 2 | Build a fence — 4 wood |
| Q | Eat a berry (+12 hunger) |
| F | Eat meat (+22 hunger) |
| Enter | Begin / continue |
| R | Try again after falling |

Health drains when you starve or a wolf bites you; standing by a lit campfire heals you and drives wolves back. Berry bushes regrow. Wolves drop meat. The day counter, clock and day/night bar sit at the top of the screen; your inventory sits at the bottom.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code, staged by `game/src/shots.js` (`?shot=start|gather|night|shelter&seed=1`): dawn on the title screen, gathering at midday, a night at the campfire with wolves closing in, and the fenced camp on day three.

## Handing it in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from the vendored `vendor/makefun-game.ts` (the kit's copy, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
