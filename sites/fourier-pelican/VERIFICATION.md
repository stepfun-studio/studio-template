# Editable-parameter verification

Date: 2026-11-19. Development base: upstream `main` at `7e227a55a11cf27ce557a4d2aedec050da53dfd6`. Branch: `feat/fourier-pelican-parameters-20261119`. The user explicitly approved the numerical interaction and landscape cover for submission: "好的 提pr吧".

Before submission, the branch was fast-forwarded to current `main` at `a883a662240dea9718f45fcfdc35ed48f8e18409`. The intervening upstream changes do not alter Fourier Pelican or `catalog.json`.

## Static gate

1. Inspected the original page and its source/build workflow. Changes were made in `tools/page.template.html` and regenerated into `index.html`.
2. Reused the source contour, named bird layers, coefficients, sampling method, original guided renderer, palette and system-font stacks.
3. Added only the numerical parameter panel, manual playback state, validation and reset behavior requested for this template. Original guided playback remains available.
4. New control spacing, sizes and validation color use named tokens. The original 960×1200 mathematical canvas keeps its coordinate system; its responsive shell places controls alongside or below it.
5. Number and range controls share parameter state and validation. All 1–50 harmonic orders use the real reconstruction and RMS calculation; errors are not interpolated from presets.
6. Empty/out-of-range/step-invalid input retains the last valid state with an inline message. Fields have native labels, bounds, focus behavior and keyboard support.
7. Source build and `tools/verify.mjs` pass, including exact generated-entry/source parity, contour topology, two feet, coefficient integrity, baseline errors and JavaScript syntax. `git diff --check` passes.
8. Catalog validation passes with 6 scenes and 23 templates. The sole warning is the unchanged `step-studio` cover at 1,134,675 bytes. Only Fourier Pelican's bilingual description changes; its registry identity and ordering remain unchanged.

There is no diff in the original `ref/` artwork, contour generator, named-layer data, Fourier data, preview SVGs or Fourier coefficient generator. Runtime remains self-contained in `index.html` and does not load `tools/`, `ref/` or `preview/`.

All eight static-gate items were reviewed again for submission. Source/build parity, JavaScript syntax, catalog validation, image decoding, video faststart/hash and diff checks were repeated and passed. The immediately preceding turn supplied the final landscape-cover render and live-renderer values; the earlier full mathematical/UI/media checks remain recorded below. The approved session is archived at `design-kb/shipped/fourier-pelican-parameters/`, with deliverables at their original site paths.

## Mathematical and rendering regression

`tools/browser-check.js`: **55 / 55 passed** in Chrome 158.0.8127.37 via agent-browser.

- Preserved the original 521 timeline samples for pen/circle bounds and projected endpoint correctness.
- Actual Canvas endpoint coordinates match the computed projection starts; maximum measured endpoint and projection error is zero within the test precision.
- The six original deterministic frame comparisons pass; paused guided and manual canvases do not repaint.
- All 50 integer orders yield finite, monotonically decreasing normalized RMS errors.
- 3050 manual states (50 orders × 61 progress samples) retain circle bounds and correct pen projection.
- Five fixed traces plus at most three custom traces remain within 9600 cached points.
- Non-preset order 7 changes the canvas and displays 3.703% RMS. Slider/number synchronization, full/partial traces, invalid inputs and recovery all pass.
- A measured 2× playback run advances approximately twice as far as 1× over the same time window.
- Guided-to-manual takeover, input shortcut isolation, retained manual parameters and default reset pass.

Baseline browser RMS values remain:

| Order | RMS |
| --- | --- |
| 1 | 15.784499% |
| 5 | 5.257295% |
| 10 | 2.147393% |
| 20 | 0.688602% |
| 50 | 0.142147% |

## Actual interface checks

An additional **22 / 22 checks passed** with agent-browser clicks, number entry, native ArrowUp/Tab/End keys and viewport changes.

- Default manual state is paused at N=20, t=1, 1×.
- Typed order 7 updates the real error; ArrowUp steps the native number and changes the actual harmonic count.
- The range input reaches order 50 using End and synchronizes the number field.
- An invalid order draft survives blur without changing valid state; reset clears it.
- Actual play/pause/replay work, and the guided animation responds to 4× speed.
- Editing an order during the guided animation immediately enters paused manual control.
- 390×844, 320×640 and 768×1024 allow all three numerical edits without horizontal overflow; every number input stays inside the viewport.
- Reduced-motion guided mode waits for explicit play; explicit play still works.
- `file://` supports arbitrary order 23 and progress 0.333 without external resources.
- With SVG sampling deliberately unavailable in a same-source iframe, custom order 7 remains finite using fallback coefficients, and RMS correctly displays `—`.
- No application runtime errors or external resource requests were observed.

A final manual check also confirmed that enabling reduced motion during playback immediately pauses the animation, then reset restores the default state.

## Screenshot and media evidence

Screenshots were opened and visually reviewed:

| File | Properties |
| --- | --- |
| [preview/cover.png](./preview/cover.png) | 1280×720; 158,283 bytes; default full outline and controls |
| [preview/custom.png](./preview/custom.png) | 1280×720; 156,365 bytes; order 7 and progress 0.625 |
| [preview/mobile.png](./preview/mobile.png) | 390×1245 full-page screenshot; 144,403 bytes |
| [preview/video.mp4](./preview/video.mp4) | 1280×720; 19.4 seconds; 644,835 bytes; H.264 / yuv420p / 30fps; no audio |

The video is an actual page recording: default state → numerical orders 1/7/23/50 → partial progress values → 2× playback → guided sequence → reset. The opening and closing composition match the default cover. The contact sheet was reviewed and FFmpeg decoded the entire video without errors. All PNGs decoded successfully; `moov` precedes `mdat` for faststart.

Browser media playback advanced normally, seeking reached exactly 12 seconds, and looping passed with no media error. The test fetched the exact repository MP4 as a Blob because the local Python server does not implement HTTP Range.

MP4 SHA-256: `58cc8dd3d0d05e04a85fc3fa87553031fbdd72778ca0c6b9cf5e753591f3ebd6`.

## Additional 16:9 cover

The user clarified that the intended format is horizontal 16:9. The corrected cover is [preview/cover-16x9.png](./preview/cover-16x9.png), with reproducible layout at [preview/cover-16x9.html](./preview/cover-16x9.html).

- Actual browser screenshot: 1920×1080 (16:9), 109,608 bytes, PNG MIME type; browser bitmap decoding passed.
- The layout copies the actual same-origin application canvas at N=50, t=1. The renderer reports RMS 0.14214671661536843%, displayed as 0.142%.
- The source diagram is 960×1200, displayed at 704×880 without distortion. The title and measurements sit on the left and the diagram on the right. Header, diagram and footer fit inside the canvas with a 72px bottom inset.
- Full-size and 640×360 thumbnail screenshots were opened and visually reviewed. Both viewports match the poster bounds with no document overflow.
- The poster contains no fake interactive controls. The source iframe is removed after the static diagram is copied; no animation remains running in the cover.
- Cover-script syntax passes; no browser script errors were observed. The composition source requires HTTP for same-origin canvas access; the exported PNG is independent.

PNG SHA-256: `ca607d75ef781b3ced32c11c47008d1fbdc5e784d35e6b69dfe0f377e7d30856`.

## Scope of evidence

The reference artwork and mathematical meaning are retained. RMS measures the full vector-path reconstruction, so changing progress or speed does not change RMS. Numerical settings are in-memory and reset on reload.

Mobile checks used Chrome viewport emulation, not physical touch hardware. Live Studio playback, production byte-range delivery and non-Chrome engines were not tested. Approved for a standalone MR targeting `main`; deployment follows separately after review and merge.
