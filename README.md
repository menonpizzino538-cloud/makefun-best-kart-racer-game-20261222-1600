# Sunpetal Kart Carnival

![competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/menonpizzino538-cloud/makefun-best-kart-racer-game-20261222-1600/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/menonpizzino538-cloud/makefun-best-kart-racer-game-20261222-1600/reward.svg)

A bright single-screen kart racer: eight karts, three laps around the
Sunpetal festival circuit, item boxes, boost pads and banana peels.
You start 4th on the grid in front of the grandstand — first across
the chequered line after lap 3 takes the Sunpetal Cup.

Built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any
static server). Click **START RACE** or press Enter, watch the start
lights, and go on green.

- **Drive:** W A S D or arrow keys
- **Mouse steering:** hold the mouse button and your kart drives
  toward the pointer (great on a trackpad)
- **Use item:** Space (or Shift)
- **Pause:** P or Esc · **Restart:** R · **Sound:** M
- **Buttons:** click START RACE / RACE AGAIN with the mouse

## The race

- **7 rivals** — Mango, Bubbles, Clover, Violet, Peach, Bolt and
  Cocoa — each with their own racing line, corner braking and item
  habits. The pack rubber-bands gently, so a race is never decided
  on lap 1.
- **Item boxes** (the floating `?` cubes) roll a roulette that stops
  on one of three items, weighted by your position: leaders mostly
  get **BANANA** peels to drop behind them, the back of the pack
  gets **TURBO** rocket boosts, and anyone can draw a **SHIELD**
  bubble that eats one banana spin.
- **Boost pads** — orange chevrons on corner exits — give a free
  burst of speed if you take the brave line.
- **Grass is slow, kerbs are fine.** Drifting through fast corners
  leaves skid marks; hitting a peel without a shield spins you out.
- **HUD:** live position, lap counter, race clock, best lap, item
  slot, speedometer, full standings and a minimap with every kart.
  Lap calls, a final-lap banner and a wrong-way warning keep you
  oriented, and the finish screen shows the full classification
  with times and confetti.

## Tech

Plain HTML + Canvas 2D with ES modules under `game/src/`:

- `track.js` — the Catmull-Rom circuit, centre-line sampling,
  curvature data and seeded scenery placement
- `karts.js` — roster, arcade physics, AI drivers, collisions
- `items.js` — item boxes, boost pads, banana peels, item effects
- `render.js` — every pixel: track, grandstand, tents, pond, karts,
  HUD, title / countdown / results screens
- `audio.js` — synthesized WebAudio sound effects (no audio files)
- `main.js` — input, race state machine, lap timing, screenshot
  staging (`?shot=start|race|item|finish`)

No libraries, no images, no web fonts and no network requests: the
game plays fully offline, and every kart, tree and grandstand is
drawn with canvas paths.
