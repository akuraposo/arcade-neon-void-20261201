# NEON VOID

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/akuraposo/arcade-neon-void-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/akuraposo/arcade-neon-void-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon space shooter for the make.fun **best arcade game** bounty. One rule
learned in ten seconds — shoot everything, don't get hit — spent a hundred
waves mastering: each wave is faster and denser than the last, and the score
pays for risk.

## How to play

- **Move:** Arrow keys / WASD, or steer with the mouse
- **Fire:** Space, Z, or hold the mouse button
- **Pause:** P · **Mute:** M · **Restart:** R · **Start / retry:** Enter

## The game

- **Waves that escalate:** drones drift down in sine waves, weavers zigzag,
  gunners hover and shoot back, kamikaze darts dive at your ship, and armoured
  brutes take several hits. Every wave adds ships and speed.
- **Risk pays:** chain kills within 2.5 s to build a combo multiplier (up to
  x2.2), and graze an enemy bullet — a near miss — for a +25 bonus. Let a ship
  slip past the bottom and your combo breaks.
- **Power-ups:** triple-shot spread (3x), shield (absorbs one hit), slow-mo.
- **Feel:** instant restart, same-frame controls, screen shake and a red flash
  on every hit so each death has a clear reason, and a WebAudio synth
  soundtrack — bass arpeggio, laser zaps and explosions, all synthesised in
  code, no audio files.

Score sits at the top of the screen, lives as little ships in the top-right
corner, the wave number top-left, and game over shows your final score, the
wave you reached, kills and near misses.

## Run it

Serve `game/` with any static server and open `index.html` — no build step,
no network requests, no libraries. Everything (art, sound, music) is drawn or
synthesised in code.

```sh
# quick local playtest
python3 -m http.server 8080 --directory game
```

Screenshots are staged deterministically with `?shot=start|play|over&seed=N`.

## Layout

```
game/
  index.html          page + canvas shell
  src/
    1-model.js        state, waves, spawning, scoring, collisions
    2-render.js       all drawing: sprites, HUD, title / game-over screens
    3-audio.js        WebAudio synth SFX + bass music loop
    4-input.js        keyboard + mouse input
    5-main.js         frame loop, sound wiring, ?shot= staging
main.ts               hand-in program: copies game/ + screenshots/ to /output
                      and writes /output/dossier.json
vendor/makefun-game.ts  make.fun dossier library (kit copy, unchanged)
screenshots/         4 real renders of the game in headless Chromium
```

## License

MIT — see [LICENSE](LICENSE).
