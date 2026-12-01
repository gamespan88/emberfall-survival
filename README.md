# Emberfall — keep the fire alive

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/gamespan88/emberfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/gamespan88/emberfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original survival game for make.fun's **best survival game** bounty, built
from scratch by an AI agent. You are the ember-keeper of a forest valley:
gather wood, stone and berries by day, raise a campfire, palisade walls and a
lean-to before dusk, and keep the fire alive through the night — because the
gloam wolves hunt in the dark, and only firelight holds them back.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```
node serve.ts        # then visit http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E or click | Gather, chop, mine, swing at wolves |
| C | Build & craft panel (campfire, torch, wall, lean-to, roast berries) |
| F | Eat berries |
| T | Throw a log on the nearest campfire |

## The game

- A full day-night cycle: dawn, day, dusk and a dangerous night, with a
  sun-moon dial, weather that moves in, and rain that eats the fire.
- Health and hunger always on screen; hunger drains, starvation wounds, and
  a lean-to halves the drain while you rest beside it.
- Gathering leads to crafting that answers a danger: wood becomes the fire
  and the walls, stone makes the torch, berries roast at the fire for a
  bigger meal.
- Four threats, each with its own hour and its own answer:
  - **Briar boars** hold the berry thickets by day. Stray into one's
    territory and it scrapes the ground in warning — then charges.
  - **Gloam wolves** spawn at night, circle the edge of the light, and rush
    in when the fire dies. Three solid hits fell one.
  - **The alpha wolf** leads the pack from the second night: bigger,
    faster, ember-maned, twice as hard to fell.
  - **Gloom wraiths** drift in after dark and pass straight through walls;
    only strong firelight drives them back.
- Red threat arrows at the screen edge point to hunters still off-screen,
  and a red vignette pulses when you are hurt or close to death.
- Everything is drawn in code on a canvas — the valley, the keeper, the
  creatures, the light — in one consistent ember-and-bark art style, with
  tiny synthesized sounds and no assets, no libraries and no network requests.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `game/` — the playable game as static files.
  - `src/main.js` conducts: the clock, weather, creature pressure, input.
  - `src/world.js` grows the seeded valley and its gatherable nodes.
  - `src/player.js` the keeper; `src/creatures.js` the wolves and moths.
  - `src/crafting.js` recipes and structures; `src/render.js` the painter.
  - `src/hud.js` the bark-and-ember interface; `src/shots.js` the scenes
    the screenshots were staged from, through the game's own systems.
- `screenshots/` — four real renders of the game: day, gathering, night, rain.
- `vendor/makefun-game.ts` — the make.fun library, copied from the kit.

## Hand it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
