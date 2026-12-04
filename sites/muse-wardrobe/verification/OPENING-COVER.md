# Opening cover verification — 2026-11-18

Scope: a fashion-cover entry for MUSE Wardrobe, developed from GitLab main `52842aa` and synchronized to `7e227a5` before submission. The requester approved both the cover and the outward-opening double-door transition and explicitly requested a merge request. The existing fitting room, recommendation rules and try-on service remain the underlying experience.

## Design and source

- Existing cream / rose / cocoa palette; Georgia masthead and Songti Chinese editorial text.
- The unusually large MUSE masthead is intentional: the brief explicitly requests large lettering and a dominant subject.
- Existing credited `images/model.webp` supplies the portrait; no newly generated or external media.
- One entry action, with real `#studio` navigation, back/forward support and focus transfer.
- Outward hinges at the two outer viewport edges, perspective, a fine center seam and paired handles. The two temporary panels reuse the same artwork component and are inert / hidden from accessibility tools.
- Approved spec: `../design-kb/shipped/opening-cover/spec.cspec.yaml`.

## Checks performed

Environment: macOS, Node 26.12.0, Chrome 157 via agent-browser/CDP, FFmpeg/ffprobe. Browser target: the exported `/sites/muse-wardrobe/` static entry served over localhost HTTP.

| Check | Observed result |
| --- | --- |
| Existing automated tests | `npm test`: 24 passed, 0 failed |
| Static build | `npm run build`: successful, relative runtime assets exported |
| Server-mode frontend build | `npm run build:server`: successful; no new model generation performed |
| Design detector | No findings on the new cover component, stylesheet and tokens |
| Default cover | Local portrait decoded; no canvas / hidden wardrobe controls mounted |
| Responsive layout | Inspected 1440×900, 1280×720, 390×844 and 320×568; narrowest entry button ends at y=504 within the 568px viewport; no horizontal overflow |
| Keyboard | Tab exposes visible focus; Enter opens `#studio`; focus moves to `main-content` |
| Browser navigation | Back returns to cover and focuses entry; Forward restores studio; changed clothing selection survives the round trip |
| Original interaction | Clothing selection, matching pink demo outfit, flatlay and person views operate after entry |
| Mobile entry | Pointer activation opens studio and creates one canvas |
| Scene inspection links | `?gray=1&view=front` bypasses the cover |
| Reduced motion | Media emulation reports reduced motion and zero running cover animations |
| Door timing | Both WAAPI animations measure exactly 900ms in the minified build; CSS time tokens are normalized from either milliseconds or seconds |
| Real scene behind doors | One canvas is mounted behind the panels; the workspace is inert until completion |
| Cleanup / focus | Both panels are removed after completion; workspace is no longer inert and focus moves to `main-content` |
| Rapid activation | Double-click creates one workspace; measured click-to-completion 1.086s including scene setup |
| Interrupted navigation | Browser Back 60ms after entry cancels the opening, removes the canvas and restores the cover entry focus; no scroll lock remains |
| Skip / environment changes | Escape, viewport resize, switching reduced motion during opening, and backgrounding the browser each remove the panels and release the workspace |
| Image failure | Blocking the cutout uses the original photo; blocking both images shows recovery text and leaves entry enabled |
| Browser exceptions | No page exceptions captured during the interaction checks |
| Accessibility scanner | axe-core 4.12.1: 0 violations, 27 passes; 1 incomplete contrast rule due to layered pseudo-elements |
| Contrast review | Text is positioned on light surfaces, with a mobile readability veil. Palette ratios: secondary text/cream 5.56:1, secondary text/rose 4.92:1, masthead/rose 6.53:1, button text/background 7.83:1. Layered areas were also inspected in screenshots |

Both Vite builds report the existing >500kB bundle warning for the Three.js-containing application. The lockfile was not changed. Catalog validation passes with the existing `step-studio` cover-size warning.

## Submission review

- Final static audit: **8/8 passed** — existing semantic tokens and explicitly specified cover geometry; wired entry; inert decorative door copies; real copy; resolved local images with fallback; requested scope only; existing font families; observable acceptance evidence.
- Final browser interaction checks and screenshots are from the immediately preceding review round; the user explicitly approved that version for submission.
- Latest main changes do not modify the wardrobe runtime. The newly merged catalog title and prompt copy are retained; the fixed source and preview paths already point to this template.
- Catalog validation after synchronization: **6 scenes, 23 templates, 0 errors**, with the existing cover-size warning above.
- Reusable pattern: clip two inert copies of the same artwork, reveal the real workspace underneath, then dispose the copies and transfer focus. Normalize CSS time tokens before passing them to WAAPI because minification may change `ms` to `s`.
- Session archive and approval record: `../design-kb/history.log`.

## Current gallery media

| Asset | Verified output |
| --- | --- |
| `../preview/cover.png` | Actual browser screenshot, PNG, 1280×720, 207,385 bytes |
| `../preview/video.mp4` | Actual browser recording, H.264 / yuv420p, 1280×720, 30 fps, 10.8 seconds, 584,923 bytes, no audio, faststart |
| `cover-mobile-390.png` | Actual 390×844 browser screenshot |
| `cover-desktop-1440.png` | Actual 1440×900 browser screenshot with normal motion, captured after the entrance animation |
| `doors-mid-desktop.png` | Actual DOM / WebGL screenshot with the door animations paused at 240ms for inspection |
| `doors-mid-mobile.png` | Actual 390×844 screenshot with the door animations paused at 300ms for inspection |

The recording shows the opening cover, the full unpaused double-door reveal of the pre-generated pink-outfit demo, flatlay/person switching, and browser Back returning to the cover. FFmpeg decoded the entire recording without errors. The catalog validator confirmed faststart and the required media formats. The paused screenshots are diagnostic evidence only; the video records the real 900ms timing.

The updated recording is checked in Chrome for playback, seeking, looping and media errors in addition to the full FFmpeg decode.

This is local template verification. These results do not indicate a production Studio rollout or verification of a newly configured live image-model service.
