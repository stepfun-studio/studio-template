# Sunlit Isle — bold interactive cover review

Date: 2026-11-19. Browser/static review passed; explicitly approved with “好看！” followed by “可以提pr”. Archived for submission to `main`.

## Current direction and scope

The user corrected the canvas to landscape, then rejected the restrained typography and palette. This revision uses saturated sky blue and sunshine yellow, a slanted Fraunces wordmark, and one pointer-draggable dimensional phone. The requested capture-label wording has been removed from the visible page.

The change is limited to the showcase, its local assets, browser regression checks and documentation. Weather App runtime files and the existing gallery cover/video have no diff. The phone's weather image preserves the actual captured readings; it is not a second running weather application.

## Deliverables

| File under `sites/weather-garden/` | Dimensions / size | SHA-256 |
| --- | --- | --- |
| `preview/cover-16x9.png` | 1920×1080 RGB PNG; 688,669 bytes | `49ba6e60c14eff94502e3c60c98460be1f62d1cd63dcc94a4c4d1b42404da257` |
| `preview/mobile-screen.png` | 780×1688 RGB PNG; 186,535 bytes | `699d840131d25abef409ef74d36079d62faa15b8dc20fecb3f60239449cb0eef` |
| `preview/phone-drag.png` | 1440×900 browser evidence of a native drag | — |
| `preview/cover-16x9.html` | Interactive source; `?export=1` selects the clean default-pose composition | — |
| `preview/fraunces-sunlit-italic.woff2` | 2,268-byte local wordmark subset | — |

The cover and screen PNGs fully decoded with Pillow. Default, dragged and mobile views were opened and visually inspected. The exported PNG is the stable visual reference; supporting system fonts can vary on other operating systems.

## Capture provenance

- Original capture URL: `http://127.0.0.1:8087/sites/weather-garden/?review=portrait-capture`.
- Title: `晴屿 · 把天气拿在手里`. Source viewport 390×844, DPR 2; renderer pixel ratio 1.75, scene kind `sun`.
- Source state: `live`, city `shanghai`, epoch `1795069800`; forecast **2026/11/19 14:30 · Asia/Shanghai**, fetched **2026/11/19 14:36**.
- Raw temperature 11.3°C, apparent 7.2°C, humidity 36%, wind 2.93 m/s, WMO code 0. The existing App rounds these to 11°, 7°, 36%, 2.9 m/s.
- Provider: <https://open-meteo.com/>; license: <https://creativecommons.org/licenses/by/4.0/>. Dates and attribution remain in the cover; the image does not update its forecast.

## Geometry and motion

- A regular CSS handset was checked as a grey model in front, oblique and pitched views before finishing its material: 420×876.3125 composition pixels, 36px thickness, 18 depth slices, 392×848.3125 screen. Dimensions describe a stylized showcase object, not a measured hardware product.
- Default pose: pitch 9°, yaw −18°, roll −14°. Drag bounds: pitch [−24°, 28°], yaw [−38°, 38°]. The handset remains front-facing throughout the supported range.
- Pointer capture keeps an active drag working outside its region. Pointer-ID filtering prevents a secondary pointer's release/cancel from ending it. Release holds the selected pose.
- Four directional controls and arrow keys rotate; reset button, Home and Escape restore the default. Discrete motion uses a 220ms ease-out; reduced motion removes that transition. There is no idle loop.
- A stable, unscaled control rail keeps every button 48 CSS pixels. Portrait layouts up to 900px reflow; export mode always retains 16:9.

## Browser gate

Chrome 158.0.8127.37 on macOS, `agent-browser` session `sunlit-bold`, CDP 9246. Live URL: `http://127.0.0.1:8087/sites/weather-garden/preview/cover-16x9.html`.

`tests/cover-browser.js` passed **37 assertions per live viewport**:

| Viewport | Motion preference |
| --- | --- |
| 1920×1080 | no preference |
| 390×844 | no preference |
| 844×390 | no preference |
| 1440×900 | reduced |
| 320×740 | reduced |
| 768×1024 | reduced |

Coverage includes image/font decode, single handset and thickness, screen ratio before projection, title containment, no horizontal overflow, source/date text, local assets, 48px controls, touch-action policy, idle stability, all direction controls, all arrow keys, Home/Escape, four extreme pitch/yaw combinations, geometry containment, reset, temporary animation-class cleanup and a simulated image-error recovery message.

Minimum contrast across all background gradient stops: supporting text **4.827:1**, large yellow wordmark **4.163:1**. The initial detector flagged the lightest blue stop and a 10px mobile brand descriptor; the blue was darkened and the descriptor raised to 11px. The detector was run once; final contrast was numerically rechecked by the browser tests.

`?export=1` passed **13 assertions per viewport** at 1920×1080, 640×360 and 390×844, including its fixed 16:9 ratio, default pose, hidden control rail and viewport containment. The last case specifically checks that portrait reflow cannot override export mode.

### Native input and visual evidence

- Native mouse down/move/up changed yaw to 38° and pitch to approximately 17.94°; pointer capture was observed and release retained the pose. Evidence: `preview/phone-drag.png`.
- Injected secondary pointer-up/cancel events during that real drag did not interrupt the active pointer.
- Native Home, ArrowRight, Escape and a native directional-button click produced the expected values.
- Dragging outside the region clamped at yaw −38° / pitch 28°; a matching cancel ended dragging and released capture.
- Native vertical drags reached pitch 28° and −24°; a blur event during dragging cleaned up active state.
- Four supported angle views were captured and opened: right, left/up, up, down. Screens and casing remain visible, with no missing face in the supported range.
- Review-time temporary captures included `sunlit-grey-{front,oblique,top}.png`, `sunlit-drag-left-top.png`, `sunlit-drag-up.png`, `sunlit-drag-down.png`, `sunlit-bold-mobile-final.png` and `sunlit-bold-thumbnail.png`. Temporary captures/helpers were cleaned after archiving; durable evidence is retained in the three PNG deliverables listed above.
- `agent-browser errors` returned no page errors. Physical touch hardware and non-Chrome performance were not tested; touch-action/layout and pointer-ID behavior were checked in the available browser.

## Independent review and static gate

The read-only reviewer identified three issues: secondary-pointer termination, downscaled controls on landscape phones/tablets, and portrait reflow in export mode. All three were fixed and covered by the checks above. The reviewer also inspected the desktop render for fit with the requested bold direction.

Static review confirms written scope, named campaign tokens, reused real media, resolved copy/assets, genuinely working controls, descriptive/keyboard semantics, preserved forecast provenance, and documented export behavior. Fraunces is self-hosted with its full SIL OFL 1.1 license in `preview/OFL-Fraunces.txt`; its source is the Google Fonts Fraunces family (italic 700, opsz 144, SOFT 100, WONK 1).

Repository checks: `git diff --check`, added-text whitespace checks, script syntax check and `python3 scripts/validate-catalog.py`. Catalog retains 6 scenes / 23 templates; its existing `step-studio` cover-size warning is unrelated to this revision.

## Correction retained for this surface

The user wants expressive lettering, higher saturation and a manipulable object here. A pale background plus an enlarged regular system heading did not provide the desired character. Preserve the recognizable weather image, but let its surrounding campaign typography and color be more playful. This is a surface-specific direction, not a global preference for every product UI.

## Submission gate — 2026-11-19

Fetched and fast-forwarded to `origin/main` at `4485439bd7a49eab0ce73d201a18a2e3cc331597`. Upstream only added the already-reviewed Fourier changes; it did not touch Weather Garden. The upstream history entry is preserved.

| Final Gate A check | Result |
| --- | --- |
| Requested scope and actual changed files agree | Pass |
| Named campaign palette/type/spacing decisions | Pass |
| Local image/font assets decode and resolve | Pass |
| Forecast values, source and date remain factual | Pass |
| Drag, keyboard and visible controls have real behavior | Pass |
| Focus, reduced motion, error state and narrow layout have evidence | Pass |
| Inline/test script syntax, whitespace and catalog validation | Pass |
| README, source license, provenance and export instructions agree | Pass |

Fresh Gate B in session `sunlit-ship`: all 37 live checks passed at 1440×900 with normal motion; native drag changed yaw to 33.631° / pitch 21.766° and release held the view; native reset restored −18° / 9°. All 13 export checks passed at 1920×1080. The fresh PNG was opened and matched the committed deliverable SHA-256 exactly: `49ba6e60c14eff94502e3c60c98460be1f62d1cd63dcc94a4c4d1b42404da257`. No page errors were reported.

Reusable pattern: keep a screen's true aspect ratio inside a user-controlled perspective object, and keep controls outside the scaled export canvas. Friction resolved: ambiguous orientation was corrected before final composition; the pale initial typography needed a stronger, user-approved campaign voice. No `learnings.json` entry was created; this surface-specific correction is captured here and in the history entry.
