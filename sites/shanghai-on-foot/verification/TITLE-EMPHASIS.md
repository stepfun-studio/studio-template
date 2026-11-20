# Overview title emphasis — 2026-11-18

Scope: a typography-only refinement of “走进 / 梧桐深处。” based on main `7e227a5`. The change is confined to the existing overview heading, its responsive type token and punctuation. The reading rail and map retain their dimensions and the existing Song-style font stack.

The requester reviewed the same-scale before/after comparison, approved the refinement and requested a merge request on 2026-11-18.

## Observed results

- At 1280×800, the title changes from 44px / weight 500 to 60px / weight 600, using `--ink-dark`. Its text ends at x=310 inside the rail's x=324 edge; the departure button ends at y=543 within the viewport.
- At 1440×900: 68px; at 1024×768: 56px; at 390×844: 35.88px; at 320×740: 32px. The title fits its container at every checked width, without horizontal document overflow; all three route facts remain present.
- Starting at Wukang Mansion opens the existing detail view; returning to the route overview restores the emphasized title. No page exceptions were captured.
- `npm run check` passes: 780 closed footprints, 90 roads, 2,185 m route, seven landmark anchors, nine-stop chain and three local JPEGs.
- `npm run build` succeeds and exports the static entry. The existing Three.js bundle-size advisory remains.
- The type detector reports no findings. No new font, dependency or runtime script behavior is introduced.

Evidence: `../preview/cover.png` is the actual 1280×800 overview; `title-mobile.png` captures the 390×844 layout. The refreshed `../preview/video.mp4` records the overview, Wukang Mansion and return to the overview in a real browser.

## Refreshed media

| File | Verified properties |
| --- | --- |
| `../preview/cover.png` | Independent PNG, 1280×800, 407,191 bytes |
| `../preview/video.mp4` | H.264 / yuv420p, 1280×800, 30 fps, 9.066667 seconds, 1,541,951 bytes, no audio, faststart |

The full video decodes without FFmpeg errors. Representative overview, mansion and return frames were visually inspected. Chrome's fully buffered Blob-backed playback test reported `readyState=4`, advanced from 3s to 3.455s after seeking, looped back to 0.4415s and reported no media error. This tests the media itself; the basic Python preview server does not provide reliable HTTP Range seeking, as already noted in the original publishing record.

Repository catalog validation passes with 23 templates and the existing `step-studio` cover-size warning. The catalog and runtime interaction source were not edited by this refinement.
