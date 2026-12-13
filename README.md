# When the Mountain Calls — an ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/htyo00/when-the-mountain-calls/rank.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/htyo00/when-the-mountain-calls/reward.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser ASCII roguelike, built for the [make.fun bounty "When the Mountain Calls: The ASCII Roguelike"](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

One adventurer, shown as `@`, crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest — recover a relic, break a curse, or drive out a beast — and a true clue points the way. The gear found in the pass gates the danger: rope for the chasm, a lantern for the dark, a cloak for the cold. Walk back after the quest is done and the pass has changed behind you. Death ends the run, and the run reports its outcome and its score.

Every region has its own terrain — pine forest, switchbacks, cut steps, the echoing hollow, chasm gravel, mine timbers, shrine pillars, snowfields, summit rock — named on the map and lit by your torchlight. Stone golems grind through the high regions, slow and certain; mist wraiths drift through the rock of the hollow and the deep. Clear springs restore health once each, an objective compass always points at the quest (or home), and resting mends you slowly while the foes of the pass keep moving.

## The tactical choice

Every ordinary foe of the pass bars the way with a real choice, not just a boss:

- **FIGHT** — steel it out; your odds depend on your sword and the foe.
- **SNEAK** — slip past quietly; boots help, failure means it strikes first.
- **USE ITEM** — a torch drives off wolves and mites, a ration distracts any foe.
- **RETREAT** — fall back two steps for two turns, and it stays in your way.

Each option costs something different, and the odds are shown before you choose.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Move with arrows, WASD, HJKL, or YUBN diagonals (numpad works too). `E` uses things (read the carved stone, take the relic, ring the bell). `X` eats a ration (+5 HP). `.` waits and rests. `R` starts a new seed. `?seed=123456` in the URL picks a run; `?shot=cover|encounter|return|end&seed=N` stages one screenshot scene from the real rules.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` + `game/style.css` — the page.
- `game/src/rng.js` — seeded randomness (mulberry32).
- `game/src/data.js` — regions, foes, gear, quests.
- `game/src/pass.js` — the seeded pass generator and the changed-pass regeneration.
- `game/src/encounter.js` — the four encounter choices and their odds.
- `game/src/game.js` — turns, movement, the quest, death and victory.
- `game/src/render.js` — canvas drawing: map, panel, log, overlays.
- `game/src/shots.js` — screenshot scenes played forward by an autopilot.
- `game/src/main.js` — boot and keyboard input.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged.

Art is original ASCII drawn by the game's own code; no external assets, no network requests.
