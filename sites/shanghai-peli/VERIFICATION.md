# Submission verification

Nine-image cover refresh, 2026-11-19, based on upstream `main` at `7e227a55a11cf27ce557a4d2aedec050da53dfd6`. A new introductory collage precedes the ten original panels. All 21 artwork assets retain their original bytes. Local visual review is complete and the user explicitly approved submission ("好的兄弟 提pr吧").

## Catalog and static checks

Run from the repository root:

```sh
python3 scripts/validate-catalog.py
node --check sites/shanghai-peli/app.js
node --check sites/shanghai-peli/icons.js
ffprobe -v error -show_streams -show_format -of json sites/shanghai-peli/preview/video.mp4
ffmpeg -v error -i sites/shanghai-peli/preview/video.mp4 -f null -
```

- Catalog validator: exit 0, 6 scenes, 23 templates, 1 warning.
- The single warning also occurs on the unchanged upstream baseline: `step-studio` cover is 1,134,675 bytes, above the recommended 1 MiB. This PR does not alter that template or add a warning.
- JavaScript syntax: both files pass.
- Catalog metadata, paths and ordering are unchanged.
- Runtime has 11 panels: one 3×3 cover plus all ten original plates, with ten animated scene birds and ten historical notes. The cover adds nine static decorative birds. Original 1200:750 image ratios and the 3000ms walk / 6 × 500ms gait are retained. Runtime code does not reference `preview/`.
- No build, package install, server API, credential, or generated LFS pointer is required.
- The final eight-item static review covered source reuse, scope, functioning controls, passive tiles, resolved artwork/copy, source fonts/tokens, observable acceptance criteria and media evidence. Syntax, catalog and diff checks were repeated before submission. The preceding turn supplied the desktop/mobile renders, 23 browser checks and media verification; the approved session is archived at `design-kb/shipped/shanghai-nine-image-cover/`.

## Gallery media

| Asset | Verified properties |
| --- | --- |
| `preview/cover.png` | Fully decoded PNG, 1280×720, 734,465 bytes, below 1 MiB |
| `preview/video.mp4` | H.264, yuv420p, 1280×720, 30 fps, 20.233333 seconds, 1,710,777 bytes, no audio |
| Faststart | `moov` precedes `mdat` |

The video is an actual Chrome 158 recording of this template. Its real controls visit cover → prologue → county → metropolis → pudong → cover, allowing the pelican to finish each recorded walk. The nine-image PNG and opening video composition match. Contact-sheet frames were visually inspected; the MP4 decodes end to end with FFmpeg.

MP4 SHA-256: `2b1d653fcdbab249c5fbe53af49c4b858c00f6dfb68ce54e750c38dfc907345e`.

Chrome playback, a seek to exactly 12 seconds (readyState 4), and looping past the end passed; playback wrapped to 0.5953 seconds with no media error. The basic Python static server does not implement HTTP byte ranges; seeking was verified using a Blob made from the same MP4 bytes. Production gallery delivery should support byte-range requests.

## Website browser checks

23 browser checks passed through agent-browser and a dedicated Chrome CDP instance:

- Exactly nine complete image tiles in three columns, all decoded, within the 1280×720 cover and above navigation; all original ten plates/birds/notes remain present.
- Source Song-style font stack, static cover pelicans and inactive-panel focus isolation verified.
- Pointer and Enter activate the start control, enter `prologue` and transfer focus to the story.
- Original pelican walk starts horizontally and settles at 89%; note reaches opacity 1.
- Sources dialog pauses walking, blocks background ArrowRight navigation, closes with Escape and restores trigger focus.
- Eight rapid wheel events advance only one chapter; pointer drag-release snaps to the next chapter.
- End exposes restart; restart and the brand return to the collage. PageUp/PageDown preserve sequence; the old `#pudong` deep link resolves to `09 / 10`.
- 390×844 and 320×640 mobile layouts retain three columns and nine images without document horizontal overflow; screenshots reviewed alongside the desktop cover.
- Reduced motion removes walk/gait while notes remain visible; direct local-file loading opens the complete working collage.
- No application script errors. Optional Google Fonts were deliberately unavailable during the acceptance pass and media capture, validating system-font fallback. Their existing font-family choices remain, but the request no longer blocks local styles and deferred scripts.

Physical touch-device gestures and live Studio integration were not tested in this refresh.

## Publication boundary

This MR refreshes an existing template and targets `main`; it does not publish a Studio environment. No live-demo URL is asserted. After review and merge, the target Studio environment maintainer must choose the merged immutable SHA and verify real-gallery idle covers, hover/focus playback, composer/detail playback, and failed-video cover fallback. Those environment checks cannot be claimed from this standalone template preview.
