# Publishing validation · Bauhaus Paths

Cover refresh: 2026-11-19. Locally verified and explicitly approved by the user ("好的 你提pr吧").

## Submitted package
- Template ID: `bauhaus-paths`; scene: `creative`; tone: `ink`.
- Root entry: `sites/bauhaus-paths/index.html`.
- Added an interactive entry cover using the existing palette, typography, grey experiment and icon library. The cover and original exercise share a controller. Reader navigation now includes cover/reader visibility, deep links and history; the original page-turn model and 3D geometry are retained.
- No source PDFs, private research images, absolute local user paths, credential files or unrelated projects are included. Test screenshots/results stay in the ignored `qa/` directory.

## Checks performed
- `node --test sites/bauhaus-paths/tests/book-state.test.cjs sites/bauhaus-paths/tests/book-lifecycle.test.cjs`: **15 passed / 0 failed**.
- Browser smoke against this template's root entry with `BAUHAUS_BASE` and a dedicated Chrome 157 CDP instance: **59 passed / 0 failed**. Covers entry cover, shared exercise state, cover/history/focus, direct file loading, all four spreads, page-edge drag, mobile, WebGL models, reset/zoom and script/WebGL fallbacks. The harness explicitly activates its own pinned tab for navigation, avoiding background-tab animation timing failures.
- Desktop 1280×720 and mobile 390×844 / 320px-wide cover screenshots inspected. The desktop cover bottom is 716.875px, within the 720px viewport. Same-grey samples remain `rgb(148,154,150)` after background swaps.
- Additional manual checks: direct local-file opening starts at the functional cover; returning to the cover during a pending page turn leaves `#cover` intact and the turn model settled.
- Printing from the active cover produces all eight book pages, followed by sourced object notes and the static lamp diagram. The 11-page PDF was inspected; print-only styles expose the reader, hide the skip link and preserve the diagram despite the WebGL-ready screen rule.
- Original chair front/back/left/right screenshots inspected; object selection, pointer rotation, zoom, keyboard and reset passed. Models remain approximate teaching illustrations, not measured replicas.
- `python3 scripts/validate-catalog.py`: exit **0**, **6 scenes / 23 templates**. One pre-existing warning: `step-studio` cover is 1,134,675 bytes, above the recommended 1 MiB. No Bauhaus warning; no exemptions or validator modifications.
- `git diff --check`: passed; no unresolved index entries.
- Root catalog and existing book-state/model/vendor assets are unchanged. `node --check sites/bauhaus-paths/app.js` passes.

## Preview media
Recorded the current template in a real Chromium browser: cover → swap backgrounds / reveal equal colour values → open the book → page turns → model selection and chair rotation → return to cover. The static PNG is the same default cover composition as the opening video frames. Contact sheet visually reviewed; no source-book scans or unrelated desktop content.

| Asset | Measured result |
| --- | --- |
| `preview/cover.png` | Fully decoded PNG, 1280×720, 103,893 bytes |
| `preview/video.mp4` | H.264 / yuv420p, 1280×720, 30 fps, 16.2 seconds, 1,159,617 bytes |
| Audio | No audio stream |
| Faststart | `moov` precedes `mdat`, verified by repository validator |
| Browser playback | Playing; 1280×720 decoded; readyState 4; no media error |
| Browser seeking | Successfully sought to 8 seconds |
| Browser looping | Sought near the end; resumed at 0.5955 seconds, still playing, no media error |

MP4 SHA-256: `370afb8281316953aa9348a8ea25f5cbf9b39a8745380c31086a4270d4b28196`.

Local browser media checks use a fetched Blob because the Python static server lacks Range support. This does not substitute for deployment-time streaming checks.

## Review and integration boundary
Self-review checked source reuse, scope, real controls, resolved content, system typography, semantic tokens, observable acceptance conditions and screenshot evidence. Full source/rights disclosures remain in the README and the page's source panel.

The final eight-item static review was repeated on the approved files before submission, with syntax and catalog checks passing. The preceding design turn supplied the final desktop/mobile renders, interaction checks and media verification. The session is archived at `design-kb/shipped/bauhaus-cover/`.

The cover branch starts from upstream `main` at `7e227a55a11cf27ce557a4d2aedec050da53dfd6`. Delivery is through a separate merge request targeting `main`.

This validates repository submission and browser media playback, not a live Studio rollout. After review/merge, the target Studio environment owner must choose the full merged SHA and update server-side `STUDIO_TEMPLATE_REF`, then verify the real gallery. No target Studio environment or production configuration was changed, and the PR is not auto-merged.
