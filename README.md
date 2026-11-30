# Emberkeep — Survive the Long Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/arvm12gt/survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/arvm12gt/survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

You are the last warden of a volcanic ash-island. Gather wood, stone, berries and flint by day, keep your campfire burning through the Gloomhound nights — the ash-grey hounds with ember eyes hunt only after dark and will not cross a fire's glow — and light the old Beacon on the stone circle before dawn of the third day, or the Long Night takes the island. A tight three-minute survival arc: two days, two nights, one Beacon.

## What you can see in the game

- Day/night cycle with a sun-and-moon clock dial, dusk warnings and a dawn deadline
- Health, hunger and stamina bars (hunger drains slower by a fire; a well-fed warden slowly mends)
- A six-slot inventory: Wood, Stone, Berry, Flint, Fang and Glowcap, with counts
- Gathering: pines, boulders, berry bushes, flint outcrops and glowing glowcap mushrooms, with a progress ring
- Building: Campfire (the night's answer), Palisade (stops hounds cold), Snare (holds one hound for a single swing), and the Beacon (the win, only on the stone circle)
- The threat: Gloomhounds that prowl, chase and lunge at night, circle your firelight, and bring an Alpha on night two — plus a red danger vignette when one closes in
- A warden's task list (six quests from first wood to the lit Beacon) with live progress
- A minimap of the whole island: campfires, hounds, the stone circle and you
- Weather on the Ashen Coast: drifting ash, gales that bend the pines, and ashfall that greys the world, slows the hounds and feeds the berry bushes
- Fireflies after dark, cloud shadows, a lantern glow, and procedural wind, chops, growls and a slow day/night melody — all sound is synthesized at run time, no audio files
- Score, day counter and a win/lose screen with your run's stats

## How to play

- **WASD / arrows** — move; **Shift** — sprint (drains stamina)
- **E** (hold) or **hold the mouse** — gather beside a tree, rock, bush or mushroom
- **Click / Space** — swing the hatchet (two hits drop a hound)
- **1 / 2 / 3 / 4** or click the build bar — Campfire (3 Wood, 2 Stone), Palisade (2 Wood), Beacon (10 Wood, 6 Stone, 2 Flint, on the stone circle), Snare (2 Wood, 1 Fang)
- **Q** — eat a Berry (+30 hunger); **F** — stoke a campfire with 1 Wood; **G** — scatter a Glowcap for a small safe light
- **P** — pause; **M** — mute; **R** — play again after the run ends

## Notes

- Static files only: open `game/index.html` in a desktop browser, no network requests, no build step.
- Screenshots: `1-cover.jpg` is a dusk frame from day 2 (camp built, fire lit, hounds at the glow); `2-night.jpg` is night 1 under the moon; `3-gather.jpg` is a morning chop on day 1; `4-playtest.jpg` is a live play-test frame (campfire built by real key presses, verified 16/16 interactive checks with a clean console).
- `?shot=cover|night|gather` opens the same deterministic mid-play states the screenshots were taken from; `?selftest=1` runs the game's own checks in the browser.
