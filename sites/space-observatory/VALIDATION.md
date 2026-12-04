# Validation Record

Validated on 2026-11-29 against PR #14 head `32a72a14903297eb78b8aaeba6ec72adb6b10a19`.

## Source integrity and scope

- Started from a clean extraction of the latest PR head, not an older local snapshot.
- Refactor is limited to `sites/03/`; the repository catalog entry did not need changes.
- Diff against the original head: 20 changed/new paths, all under `sites/03/`.
- Runtime package size after refactor: about 7.46 MiB.
- `preview/cover.png` and `preview/video.mp4` are unchanged.

## JavaScript syntax

```text
node --check js/config.js      -> exit 0
node --check js/physics.js     -> exit 0
node --check js/webgl-utils.js -> exit 0
node --check js/shaders.js     -> exit 0
node --check js/renderer.js    -> exit 0
node --check js/app.js         -> exit 0
```

## Clean-copy browser acceptance

A candidate-only copy was created from the original head and overlaid with the changed `sites/03/` files. It was served from the repository subpath:

```text
http://127.0.0.1:8004/sites/03/
```

Browser: Windows Edge headless with SwiftShader. Final run used a fresh browser profile and disabled cache.

Results:

- WebGL initialized; title and entry structure preserved.
- Universe mode: 12 galaxy dock items.
- Solar mode: 8 bodies including the Sun; Earth selected with orbital readout `1.000 AU`.
- Galaxy index: 12 rows and 12 travel buttons.
- Gallery: 8 cards, 0 travel buttons, 8 science-annotation buttons.
- All 8 runtime gallery images decoded from local `assets/gallery/` paths.
- Science annotation dialog opened with 4 sections.
- No external requests and no runtime/console errors in the final clean-profile run.

## Original versus refactored comparison

- Both versions report the same title and canvas size at the same viewport.
- Core interactions and content counts match.
- Screenshot comparison showed matching layout and UI regions; small canvas pixel differences come from particle/animation sampling time rather than source changes.
- Stable UI-region mean absolute pixel difference was below 3/255 in the sampled top and bottom regions.

## Temporary edit verification

Following `README.md`, the candidate copy's theme variable was temporarily changed:

```diff
- --bg: #050505;
+ --bg: #101820;
```

Browser reload reported:

```text
--bg: #101820
body background: rgb(16, 24, 32)
```

The change was reverted. SHA-256 of the candidate `styles.css` matches the editable source exactly, confirming no temporary theme edit remains.

## Mobile layout

- Viewport: 390 × 844.
- Document scroll width: 390 px.
- Gallery grid: 2 columns.
- All 8 cards remained available.

## Repository validator

Run from the clean candidate repository root with `ffprobe` available:

```text
python scripts/validate-catalog.py
catalog.json OK: 1 scenes, 1 templates, 0 warning(s)
EXIT_CODE=0
```

The validator checked catalog paths, PNG signature, MP4 atom order, H.264 codec, audio-stream absence, duration, and recommended file sizes.

## Media

- Cover: 1280 × 720 PNG, 813,985 bytes.
- Video: 1280 × 720, H.264 High, yuv420p, 30 fps, 12.5 seconds, no audio, faststart, 2,878,887 bytes.

## Remaining manual review

- Safari on macOS / iOS was not available in this Windows environment and should be checked on a real target device before final publication.
