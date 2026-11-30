# Y2K DIGITAL PLAYGROUND

**千禧年数字玩具宇宙** — an original, offline single-page toy arcade inspired by early-2000s futurism. Author: 查娜.

## Run

No build step, package install, CDN, external font, image, or audio file is required.

- Double-click `index.html` to run directly.
- Or serve the repository root and open the template subpath:

```bash
python3 -m http.server 8000
```

Then visit `http://127.0.0.1:8000/sites/y2k-digital-playground/`.

## Source map

| File | Purpose | Edit here for |
| --- | --- | --- |
| `index.html` | Entry point, page copy, HUD labels, toy cards, inline SVG symbol library | Static text, card order, SVG icons, page metadata |
| `styles.css` | Theme tokens, layout, glass/chrome treatment, animations, responsive rules | Colors, typography, spacing, breakpoints, visual theme |
| `config.js` | Editable content and tuning exposed as `window.Y2K_CONFIG` | Mode names, guide/help copy, DROP goal/types, COLLECT goal/time, MARBLE target positions |
| `game.js` | Canvas rendering, input, fixed-step loop, physics, collisions, game state | Interaction behavior, physics constants, rendering, spawning, scoring |
| `preview/cover.png` | Gallery cover only; not a runtime dependency | Regenerate only when the visual design changes |
| `preview/video.mp4` | Gallery preview only; not a runtime dependency | Regenerate only when the demonstrated behavior changes |

## Change the theme

Open `styles.css` and edit the custom properties in `:root` near the top of the file. The main palette, ink, line, glass, mint, lilac, and shadow tokens are centralized there. Layout and responsive overrides are grouped below the token block.

## Change content

- Edit static landing-page and HUD copy in `index.html`.
- Edit `config.js` for mode labels, status messages, guide text, detailed help text, and tuning values.
- Keep `modeOrder` keys aligned with the `modes`, `guide`, and `help` objects.

Useful tuning values in `config.js`:

- `tuning.dropGoal` — DROP completion score.
- `tuning.dropTypes` — falling toy values, radii, and spawn weights.
- `tuning.collectGoal` / `tuning.collectTime` — COLLECT target and timer.
- `tuning.marbleTargets` — normalized MARBLE crystal positions.

## Change assets

The current build has no external runtime assets. If adding local images, fonts, audio, models, or data:

1. Place them in `assets/` inside this template directory.
2. Reference them with relative paths such as `./assets/example.png`.
3. Do not reference `preview/`, absolute local paths, temporary URLs, or private storage.
4. Record third-party source and license in this README.
5. Keep runtime assets separate from gallery preview files.

## Change interaction

Open `game.js`. Major sections are marked with comments:

- MARBLE: `initMarble`, `launchMarble`, `updateMarble`, `drawMarble`
- MAZE: `generateMaze`, `requestMazeMove`, `updateMaze`, `drawMaze`
- DROP: `initDrop`, `spawnDropItem`, `updateDrop`, `drawDrop`
- COLLECT: `initCollect`, `updateCollect`, `drawCollect`
- Shared input, HUD, completion, resize, and main-loop code follows the mode sections.

The simulation uses a fixed 60 Hz step and Canvas 2D. No framework or transpiler is used.

## Play

| Mode | Mechanism | Controls |
| --- | --- | --- |
| MARBLE | Slingshot marble physics. Collect all five crystals. | Drag the marble backward and release; drag the bottom tray sideways to reposition; arrow keys adjust aim/power; Space launches. |
| MAZE | Find the exit in a newly generated transparent maze. Optional crystals add score. | Arrow keys / WASD, click a direction, swipe, or the on-screen D-pad. The marble auto-runs to the wall after each direction choice. |
| DROP | Catch falling digital toys, build combos, and avoid glitch shards. Reach 3000 points to complete the longer level. | Move the mouse, drag, A/D, arrow keys, or the on-screen arrows. |
| COLLECT | Guide a magnetic ball and collect 12 toys before time runs out. | Drag or move the pointer; arrow keys / WASD also work. |

The HUD `提示` button shows the current mode's controls in the objective bar and status line without covering or pausing the game. The bottom mode navigation appears only after entering a toy and switches directly into the selected mode.

`P` / `Esc` pauses or resumes. `R` restarts the current mode. Sound is synthesized in the browser and stays off until enabled.

## Dependencies and limitations

- Modern browser with Canvas 2D and Web Audio support.
- No Node.js, npm, network access, backend, account, or storage is required at runtime.
- Target compatibility: Chrome, Edge, and Safari recent two major versions; mobile touch is supported.
- Audio requires a user gesture before it can start.
- The gallery preview files are documentation assets and are not loaded by the game.

## Preview assets

- `preview/cover.png` — 1600×900 landing-page cover.
- `preview/video.mp4` — 13.9-second silent H.264 gameplay preview, 1280×720, faststart.

The preview assets are unchanged by the source-layout refactor because the visual design and demonstrated behavior are unchanged.

## Validation

From the repository root:

```bash
test -f scripts/validate-catalog.py
python3 scripts/validate-catalog.py
```

For a browser smoke test, serve the repository root and open `/sites/y2k-digital-playground/`; check that `styles.css`, `config.js`, and `game.js` load successfully and that all four modes remain playable.

## Verification performed

- Served the repository root and opened `/sites/y2k-digital-playground/` in Chrome.
- Confirmed `styles.css`, `config.js`, and `game.js` load with HTTP 200 and no console errors.
- Compared the refactored build with PR head `de59614`: static layout screenshots are pixel-identical with Canvas animation hidden; extracted CSS and game logic match after config extraction.
- Exercised MARBLE tray drag and launch, MAZE auto-run, DROP 3000-point HUD, COLLECT 12-toy HUD, and the non-blocking hint button.
- Confirmed a 390×844 viewport has no horizontal overflow.
- Temporarily changed `--mint` in `styles.css`, reloaded, observed the computed color change, then restored it; the temporary edit is not part of the commit.
- Opened `index.html` through `file://` and confirmed the stylesheet, config, and game runtime load.
- Ran `python3 scripts/validate-catalog.py` with bundled Python: exit `0`, one `ffprobe` unavailable WARN.

## License and attribution

All visuals, game mechanics, and synthesized audio are original to this project. No third-party runtime assets, fonts, data, or Skills were used. Final publication licensing is confirmed by the author.
