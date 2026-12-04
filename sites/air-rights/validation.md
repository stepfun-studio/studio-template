# Validation — Air Rights / Bar-headed Goose

Updated: 2026-11-29. The supplied `00-original` files were treated as read-only. All build work was done in a separate workspace; the deliverable is `Air-Rights-Delivery/`.

## Tested

### Deterministic application checks

Commands: `node scripts/rebuild.cjs`, `node scripts/export.cjs`, `node scripts/test.cjs` — **passed**.

- Complete guided route reaches `bell`; simulated completion time: **69.84 s**.
- Visited: start, entry, step, turn, end, drive, detour, detour2, detour3, observe, lift, upper, bridgeEnd, corner, up, wait, across, back, back2, down, side, low, brake, bell.
- Closed passage blocks the drive; the bell cannot be reached early.
- The upper route cannot be reached before riding the lift.
- The upper bridge must be aligned before the stair route opens.
- The bridge control aligns directly with Crossing instead of cycling through guessed stops.
- Runway crossing is blocked while the aircraft is occupied, during takeoff, and when fewer than 7 seconds remain.
- An unsafe crossing is queued and starts only when the next full safe window opens.
- The next aircraft cycle reopens a full crossing window.
- An unaligned rotor lock is queued and engages only when the dial aligns.
- Restart clears passage, lift, bridge, crossing/lock queues, rotor lock, and finished state.
- Aircraft geometry samples: **0 architecture clearance hits**.
- Result data: `validation/simulation.json`.

### Real offline browser checks

Command: `python scripts/browser_validate.py` — **passed** in Chrome **158.0.8127.88**, headless, WebGL through SwiftShader.

- Opened `index.html` directly through `file://` with the browser context set to offline.
- **0 remote requests** and **0 page errors**.
- Opening view showed the full valley at camera distance `57` with follow disabled.
- **Start journey** switched to a third-person follow camera at distance `20`, centered on the goose.
- Physically clicked the first floor ring at viewport coordinates `(795.1, 303.4)`; it opened **The folded passage** with a Rule and Ready status.
- Clicked the visible **Auto walk full route** button, confirmed `auto=true`, clicked **Stop auto walk**, and confirmed `auto=false`.
- Restarted auto walk and ran it to the bell; `finished=true`, `locked=true`, `crossed=true`, location `bell`.
- Confirmed the ending card appears.
- Clicked **Play again**; location returned to `start` and all mechanism, queue, and finished flags reset.
- Pause/resume labels changed correctly.
- Confirmed the delivered HTML contains no CJK interface text.
- Evidence: `validation/browser.json` and screenshots `00-opening-scene.png` through `04-after-reset.png`, including `02-auto-walk.png`.

Command: `python scripts/gate_ui_validate.py` — **passed**.

- Follow toggle changes correctly between `Follow goose: Off` and `Follow goose: On`.
- Before riding the lift, the upper bridge control reports: `Ride the lift to reach this control.`
- The bell reports: `The rotor blocks the last bridge. Disengage the windmill and lock the aligned blade first.`
- Evidence: `validation/gate-ui.json`, `validation/05-gate-blocked.png`.

### Visual and model checks

- Opening screenshot reviewed: the full valley is visible before the game starts.
- Follow-camera screenshot reviewed: the goose is centered in third person and the route ahead remains readable.
- Puzzle markers use larger rings, brighter dots, outer halos, objective light beams, `fog:false`, `depthTest:false`, and render orders 98–101. They are visible through architecture, fog, and foreground geometry, and marker hit-testing no longer rejects occluded clicks.
- Objective panel, progress, target button, and toast remain readable without covering the main route.
- Location popover reviewed: title, plain-language goal, Rule, status, and action are visually separated.
- Lower architecture uses a height-fade shader plus additional low fog sheets so foundations dissolve into the valley haze.
- Goose detail added: tail feathers, six primaries per wing, layered covert feathers, flank feathers, bill seams, eye glints, and toe ridges.
- Small detail meshes do not cast shadows to reduce render cost.

### Blender checks

Command: run `blender/inspect_render_export.py` with Blender **5.0.0** — **completed with renders**.

- Imported the refined delivered `BarHeadedGoose.glb`; retained **78 objects / 70 meshes** and the `Goose` root hierarchy.
- Imported all three actions: `idle`, `walk`, `bell`.
- Evaluated foot geometry minimum Z: **0.00637 m** above the local origin (bevel thickness); no origin repositioning was applied.
- Bill geometry extends along local **+X**, matching the route tangent convention.
- Rendered orthographic side, front, and rear views plus representative idle/walk/bell frames.
- Imported the supplied Level and Bell scene snapshots for the bell-house derivative view. Bell.glb is zeroed at its local origin and was placed at its source scene coordinate for this derivative shot.
- Saved `blender/derivative.blend`.
- Exported `blender/BarHeadedGoose-derivative.glb`; the export retains the refined node hierarchy and `idle`, `walk`, `bell` actions.
- No concept art was assigned as a texture; no image textures were baked.
- Evidence: `blender/inspection.json`, `blender/contact-sheet.png`, individual PNG renders, and the Blender script.

## Warnings and limitations

- The bundled Three.js file emits its upstream deprecation notice for `build/three.min.js`. It remains functional offline.
- Headless SwiftShader emits GPU-stall warnings while screenshots are read back. These are test-environment performance warnings, not application errors.
- A sampled goose body-envelope clearance check reports **9 potential contacts** on five route segments (`entry-step`, `across-back`, `back2-down`, `low-side`). These are conservative samples at stairs/landings, not a full continuous collision proof. The browser route completes, but close-up manual review of those transitions is still recommended. Samples are listed in `validation/simulation.json`.
- The supplied character sheet was copied unchanged at the user's request. No new image was generated and no placeholder was substituted. See `character/README.md`.
- Blender frame ranges are import-scene values only. No unverified FPS is claimed for the GLB.
- Not tested: Safari, Firefox, mobile touch devices, physical GPU performance, audio output on speakers, and continuous collision along every possible camera/route interpolation sample.
- The application is a real-time WebGL experience. No video was used as a substitute.

## Key paths

- Entry: `index.html`
- Readable app: `scripts/app.js`
- Character generator: `scripts/goose.js`
- Character model: `BarHeadedGoose.glb`
- Original supplied sheet copy: `character/character-sheet.png`
- English guide: `README.md`
- Licenses: `licenses/THREE-LICENSE.txt`, `licenses/FONT-LICENSE.txt`
