# UMBRA ONE cover review — 2026-11-18

Status: locally verified and explicitly approved by the user ("好的 提pr吧"); archived for merge-request delivery.

## Deliverables

- [16:9 PNG](../../../sites/umbra-one/preview/cover.png): 1280×720, 236,828 bytes.
- [Recorded MP4](../../../sites/umbra-one/preview/video.mp4): 1280×720, 15.133333 seconds, 1,334,858 bytes.
- [Reproducible composition](../../../sites/umbra-one/preview/cover.html): purpose-led Chinese typography beside a live view of the actual website.
- Website runtime blob unchanged from the branch baseline: `0d69fe606aafabef35c2a6796dafb393f96d9ae7`.

## Gate A — static review

1. Scope: gallery composition, paired media and documentation only.
2. Existing system: source monochrome palette and licensed embedded fonts reused.
3. Geometry: named 1280×720 canvas and uniform source-viewport scale; no stretching.
4. Reuse: iframe displays the actual product page, not a separately reimplemented mockup.
5. Copy: concrete template purpose and existing capabilities; fictional-product annotation retained.
6. Behavior: full-page link is real; the miniature is intentionally inert.
7. States: readiness waits for fonts and entrance animation; failure retains a usable link.
8. Repository checks: `git diff --check` and catalog validation pass. Catalog reports 6 scenes / 23 templates, with only the pre-existing Step Studio size warning.

All eight static checks were repeated on the approved files before archiving. The preceding font-review turn supplied the final desktop/thumbnail renders, actual full-page navigation, and regenerated media playback/seek/loop evidence; the user then explicitly requested the merge request.

## Browser evidence

Chrome 157, dedicated CDP session via agent-browser, local HTTP service.

| Check | Observed result |
| --- | --- |
| 1280×720 | Canvas and document exactly 1280×720; full composition reviewed |
| 320×180 | Canvas and document exactly 320×180; purpose heading remains readable |
| 390×844 | Centered 390×219.375 canvas; no document overflow |
| Embedded page | 1120×800 native viewport, scrollY=0; candidate note bottom at 704.58, within viewport |
| Fonts | Cover Gloock, Work Sans and IBM Plex Mono loaded; cover and source headings both compute to `Gloock, "Songti SC", serif` |
| Keyboard | Tab reaches the sole link with solid focus outline; Enter opens index.html |
| Pointer | Full-page link clicked during actual recording |
| Failure | Unavailable embedded content produces error state and usable full-page link |
| Reduced motion | Parent and iframe preference true; ready state true, hero opacity=1 |
| Configuration | Pro: 235B Q4 / 192 GB / 210 tok/s; aria-pressed=true |
| Installments | ¥1,400 / ¥2,483.33, with final-installment explanation |
| Browser errors | No unexpected script errors |

The existing product file was not modified. Its complete historical form, FAQ and carousel checks were not repeated for this gallery-only change.

## Media evidence

- PNG decoded and visually inspected after final export.
- Recording shows the same cover, actual first screen, live simulated terminal/chart, Core-to-Pro toggle, then returns to the cover. One-second contact-sheet review confirms scene progression; no frozen recording or fabricated frames.
- FFprobe: H.264, yuv420p, 30/1 fps, no audio stream. Repository validator confirms `moov` before `mdat`; FFmpeg full-file decode succeeds.
- Browser: native video dimensions 1280×720, readyState=4, time advances during playback, seek to 8 seconds succeeds.
- Loop: started near 15.133333-second end and observed time wrap to 0.5971 seconds while still playing, with no media error.
- Local media verification uses a fetched Blob because the Python static server lacks Range support.

Studio integration and deployed hover/focus, composer and media-error fallback remain deployment checks. Delivery is via a merge request targeting main, with no automatic production publication.

## Design decision to retain

Explain the template's purpose in readable Chinese before showing detailed UI. Keep the title regular-weight, use short unpunctuated lines, and let the genuine page preview carry the original visual identity. Scale the entire composition for thumbnails rather than rearranging the cover into a mobile interface.

User correction: match the cover title to the website's actual heading typeface. Use Gloock with Songti SC Chinese fallback and the source title's -.015em tracking, rather than the body sans-serif. The font-only revision was rechecked at 1280×720 and 320×180, and both media assets were regenerated and verified. Earlier structural and interaction checks above remain applicable.
