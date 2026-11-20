# Interactive refresh verification

Date: 2026-11-19. Base: upstream `main` at `7e227a55a11cf27ce557a4d2aedec050da53dfd6`. Branch: `feat/stepcode-interactive-20261119`. The user explicitly approved submission: "可以 提pr吧".

## Scope and static gate

1. Inspected the original CSS 3D device and 6.8-second GSAP timeline in the browser before implementation. Its screens contained no interactive controls.
2. Reused the existing geometry, surface styling, local fonts and GSAP vendor file. `assets/` and `vendor/` have no diff.
3. Added overview/demo/film modes, shared session state and responsive controls within the existing HTML entry. No backend, build dependencies or unrelated template changes.
4. Reused the source palette/font tokens. Added named shell/control/type tokens; device coordinates retain the original 1920×1080 composition space, with explicit responsive layout overrides.
5. Session rows and both conversation surfaces use shared renderers. User content is inserted as text; sample replies and code snippets are explicitly labeled.
6. Controls have actual handlers, disabled/empty states and keyboard behavior. Noninteractive model labels and code examples remain plain content.
7. All four inline scripts pass `node --check`; all 57 element IDs are unique. `git diff --check` passes. Runtime does not reference `preview/`.
8. Catalog validator passes: 6 scenes, 23 templates, one existing warning for the unchanged `step-studio` cover (1,134,675 bytes). Only this template's bilingual description was updated; ID, title, scene and media paths remain stable.

All eight static-gate items were reviewed again before submission. Script syntax, unique IDs, PNG decoding, MP4 faststart/hash, catalog and diff checks were repeated and passed. The immediately preceding design turn supplied the rendered/interaction/media evidence; this turn supplied explicit user approval. The session is archived at `design-kb/shipped/stepcode-interactive/`, with the deliverable retained at its original site path.

## Browser gate

49 end-to-end checks passed using agent-browser attached to dedicated Chrome 158.0.8127.37. The checks used actual clicks, typing and keyboard input; deterministic film-frame inspection also dispatched native range-input events.

| Area | Verified behavior |
| --- | --- |
| Entry | Paused overview, original timeline duration, local font availability, keyboard activation of the hands-on CTA |
| Sessions | Search matches, recoverable no-results state, completed filter, selection updating inner/cover content, independent per-session drafts |
| Creation and input | New empty conversation, composer focus, blank-message disabled state, Enter submission, 600-character bound, 20-session cap and reset on reload |
| Text safety | An HTML-shaped test message remains literal text; no image element is created; response is labeled as a local demo |
| Folding | Draft retained on cover, cover submission updates the inner conversation, unfolding restores both screens, rapid toggles settle coherently |
| Playback | Film actually plays, pauses at a stable time, seeks by keyboard, restarts, retains the device surfaces and preserves demo state across mode switches |
| Responsive | 390×844, 320×640, 768×1024 and 1440×900 have no document horizontal overflow; composer remains inside the stage; mobile session/task switching and message submission work |
| Motion | Reduced motion prevents autoplay and settles folds immediately; CSS blinking is disabled. Hidden-tab pause/resume preserves an explicit user pause |
| Offline | `file://` supports fonts, message submission and folding. HTTP resource entries are all same-origin |
| Film-only view | `?render=film` hides the shell, fills the viewport and plays the original timeline |
| Errors | No application script errors observed |

### Visual evidence

- [Product overview](./preview/cover.png), 1280×720.
- [Interactive dual screen](./preview/interactive.png), 1280×720.
- [Cover-screen continuation](./preview/folded.png), 1280×720.
- [Mobile task screen](./preview/mobile.png), 390×844.

All four screenshots were opened and reviewed. Additional temporary captures checked 320px/mobile layouts and the film at 1.7s (pullback), 2.8s (closed), 3.55s (unfolding) and 6.8s (end). During review, accessibility attributes on a transformed screen plane caused its cover surface to be obscured in Chrome. Moving those attributes and `inert` to an internal flat content layer fixed the issue; the final browser gate and film-frame captures were repeated.

The model itself was reused, so no new dimensional or gray-model claim is made. There is no free-orbit control; review covered the authored film views and manual open/closed poses.

## Gallery media

| Asset | Verified properties |
| --- | --- |
| `cover.png` | 1280×720 PNG, 135,979 bytes; decoded successfully |
| `video.mp4` | 1280×720, 20.033333 seconds, 1,526,376 bytes; H.264 / yuv420p / 30fps, no audio |
| `interactive.png` | 1280×720 PNG, 145,538 bytes; decoded successfully |
| `folded.png` | 1280×720 PNG, 124,758 bytes; decoded successfully |
| `mobile.png` | 390×844 PNG, 72,696 bytes; decoded successfully |

The MP4 is a real Chrome page recording: overview → hands-on mode → select a session → type a draft → fold → send from the cover → unfold → play the film → overview. Its opening frame uses the same 16:9 composition as the cover. The contact sheet was reviewed, and FFmpeg decoded the whole video without errors. `moov` precedes `mdat` (faststart).

Browser media verification passed: playback advanced, seek reached exactly 12 seconds, and playback looped past the end with no media error. The local Python server does not implement byte-range delivery, so this test fetched the exact MP4 as a Blob; production streaming delivery remains an environment check.

MP4 SHA-256: `988c27aaf72d3e5a0019862b1a7410340ee2ae87223f7b66829152237f8802f6`.

## Boundaries

- Demo replies are deterministic local copy, not AI output or executed tool results. Reload intentionally resets the data.
- Physical touch hardware, system input-method keyboards and non-Chrome browsers were not tested. Narrow-screen checks used Chrome viewport emulation.
- External HyperFrames integration and live Studio gallery/composer behavior were not run. The local timeline API, standalone film-only view and gallery media were verified.
- Approved for a standalone MR targeting `main`; deployment follows separately after review and merge.
