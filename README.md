<p align="center">
  <a href="https://glitch-type.vercel.app"><img src=".github/brand/banner.png" alt="GLITCH_TYPE: a neon typing arcade in your browser, with Shift the keycap pangolin" width="100%" /></a>
</p>

# glitch_type

A neon, glitch-themed typing trainer with arcade game modes. No login, no database: everything runs in your browser and your progress is saved locally.

## Modes

- **Black Hole**: letter and word asteroids pour out of a black hole. Type them to shoot them down. Play the Campaign (20 levels) or Endless survival.
- **Repair Protocol**: a transmission has been corrupted. Type the words to repair it before the corruption reaches 100% (Survival), or against the clock (Timed).
- **Daily Challenge**: the same seeded round for everyone, every day.
- **Lessons**: row-by-row drills with an on-screen finger guide.
- **Stats**: WPM history, personal bests, a weak-key heatmap and achievements.

Pick a mode with the **claw machine** on the start screen: move with **A / D**, drop with **S** (or Space), pull back up with **W**. Arrow keys work too, or just click a crate.

Words and passages are available in **English** and **Bahasa Indonesia**.

## Meet Shift

<img src=".github/brand/shift.gif" alt="Shift the pangolin catching a letter with its tongue, typing on its own keycaps and curling into a ball" width="496" />

Shift is glitch_type's mascot: a pixel-art pangolin whose scales are keycaps (that's the left Shift key on its back). It lives in the claw machine on the home screen and keeps you company in every game.

- **Grab it with the claw.** It curls into a ball of keys, gets carried up, then wriggles free and drops back in.
- **Click it.** Each click escalates: a hop, a curl, a roll, a popped keycap, a sulk, and finally a full glitch and reboot.
- **Drag and throw it.** It bounces off the glass and lands dizzy.
- **Type.** Correct keys press the caps on its back, typos knock one off, and streaks make it celebrate.
- **Leave it alone.** It catches stray letters with its tongue, stretches, sniffs around, and falls asleep after 30 seconds.

Shift can be turned off in Settings. Its logo form, the curled-up ball with ⇧ on top, is the site's icon.

## Development

```bash
npm install
npm run dev      # start dev server
npm run build    # type-check + production build into dist/
```

Shift has a playground at `/mascot.html` while the dev server runs. The logo, icons, share images and the gif above are all rendered from Shift's sprite: with the dev server running, `python scripts/brand.py http://localhost:5173` regenerates them (needs Playwright for Python and Pillow).

Built with Vite + TypeScript (no framework), Canvas 2D, Web Audio and [matter-js](https://brm.io/matter-js/) for the claw machine physics.
