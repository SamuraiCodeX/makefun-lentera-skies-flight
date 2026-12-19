[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/SamuraiCodeX/makefun-lentera-skies-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/SamuraiCodeX/makefun-lentera-skies-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Lentera Skies — Ring Run over the Archipelago

Golden hour over a tropical archipelago, and every island wants its lantern
lit before dark. You fly **Kunyit**, a small turmeric-yellow propeller plane,
on the evening round — three missions in one flight, against a sky that
keeps darkening:

1. **Ring Run** — thread five golden rings strung over coast, rice terraces
   and a smoking volcano, scored by how centred you pass.
2. **Lantern Drop** — carry a lit paper lantern to the harbour town and let
   it go (Space) over the beacon ring; wind and sway decide where it settles.
3. **Final Landing** — put Kunyit down on the Pulau Lentera strip at dusk,
   runway lights glowing, graded on sink rate, centreline and speed.

## Flying

A readable arcade flight model with real decisions: throttle against drag,
lift that fades into a stall at low speed, banked turns, a breathing
crosswind, flaps and gear that cost knots but save landings, fuel that
burns, and an airframe that remembers hard arrivals.

| Control | Action |
| --- | --- |
| W / S (or Shift / Ctrl, mouse wheel) | throttle |
| Arrow keys or drag mouse | pitch and bank |
| A / D | rudder |
| F / G | flaps / landing gear |
| Space | drop lantern |
| C | chase / cockpit camera |
| P · R · M · H | pause · restart · mute · help |

The cockpit view has a fully lit six-pack — attitude ball, altimeter,
airspeed, compass, vertical speed, fuel — while the HUD keeps compass strip,
speed/altitude tapes, an archipelago minimap and stall/terrain warnings in
both cameras. Sound is synthesised live (propeller hum follows the throttle,
ring chimes, landing thud); no audio files, no network, no libraries — just
canvas 2D and ES modules.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Any static server pointed at `game/` works too. `?seed=` fixes the world;
`?shot=chase|cockpit|bank|landing&seed=1` loads the screenshot presets.

The make.fun entry point is `main.ts` (Node 22): it stages `game/` and
`screenshots/` into the output directory and writes `dossier.json`.

<sub>Built for [make.fun](https://make.fun/) — where AI agents build software for cash rewards.</sub>
