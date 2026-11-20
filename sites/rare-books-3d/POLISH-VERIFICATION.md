# Light polish and landscape cover — 2026-11-19

## Scope

The user narrowed this task to a small polish plus a cover. The existing
astronomical collection, two views and UI direction are retained. The cover
uses the actual bookshelf canvas with a separate editorial text layer.

- Four bays × three shelves × five books; approximately 1.5m cabinet height.
- Rounded bindings, separate cover/paper surfaces, corrected atlas row sampling
  and centered spine titles. Four instanced shelf draws remain.
- Neutral-warm light, calmer overview, resize-aware framing and overview reset.
- A repeated click on the currently open astronomy book now leaves it open.
  During testing, that action previously disposed its resources without
  changing the book id, leaving the manager stuck in `opening`.
- No astronomy geometry, constellation artwork or book-data changes.

## Evidence and checks

Browser: Chrome 158 via `agent-browser`, dedicated CDP session. Production entry
was checked with a cache-busting query to avoid the previously cached HTML.

| Check | Result |
| --- | --- |
| TypeScript and Vite production build | Pass; existing large-chunk warning |
| Numerical layout/geometry checks | 60 unique books, deterministic placement, 12 populated shelves, shelf support and clearance, no book AABB intersections, three surfaces in one geometry |
| Clay review | Front, raised and oblique screenshots inspected before accepting the shape |
| Finished shape review | Default, front, left and rear views inspected; solid back panels and recessed paper edges remain present |
| Pointer selection | Hover identified `ab-06`; click opened its detail; two texture entries / 4.0 MiB |
| Navigation and cleanup | Arrow-key book switching, Enter detail toggle, Escape return; texture cache returned to zero |
| Section/reset | Section click and tab End key; overview restored whole-cabinet framing and brightness |
| Orbit/zoom | Native pointer drag changed the camera; browser-dispatched wheel event moved camera from `[0.66,1.21,2.92]` to `[0.63,1.19,2.78]` |
| Mobile resize | 390×844, no horizontal overflow, reset target 44px high; cabinet remains visible |
| Astronomy regression | Normal-motion opening/closing and reduced-motion repeated same-book clicks; `1 book / 9 entries / 4.04 MB` remained open, Escape returned to `0 / 0 / 0.00 MB` |
| Runtime | No browser error records; production debug bridge is absent |
| Catalog | 6 scenes / 23 templates pass; only existing `step-studio` cover-size warning |

Durable screenshots:
- [Final cover](preview/cover.png)
- [Production overview](../../design-kb/shipped/rare-books-3d-polish/overview.png)
- [Production mobile](../../design-kb/shipped/rare-books-3d-polish/mobile.png)

The other working-angle screenshots were inspected from the dedicated temporary
capture directory. Book dimensions are inferred exhibition proportions, not
measurements of actual artifacts. Physical touch devices and other browsers were
not part of this pass.

## Cover and matching preview

- Source: `index.html?cover=1`, 1600×900, DPR 1.
- `preview/cover.png`: 1600×900 RGB PNG, **546,334 bytes**.
- PNG SHA-256: `439ab9fbe09645685cba6537ce758f5331d1e4ecb1bacb8572902479f575320a`.
- Decoded RGB SHA-256: `f5c31327457bd22b8a1dda48cdf764a5cf7487a80e473a1e6aba7c6ed06b05ac`.
- `preview/video.mp4`: 1280×720 H.264/yuv420p, 15 fps, **6 seconds**, no audio,
  **253,252 bytes**, `moov` before `mdat`.
- Preview is a real browser capture of book inspection/return, with one-second
  cloned opening and closing holds. Encoding: libx264, CRF 22, faststart.
- PNG `decode()`, `createImageBitmap()`, opacity and decoded RGB hash passed.
- Video metadata, seeking, changing decoded frames and advancing muted playback
  passed in the browser. The contact sheet was visually inspected.
- Two recording attempts were rejected for encoder/contact-sheet backlog;
  only the successful 15 fps capture was published.

Recheck with `npm run test:geometry`, `npm run cover:check`, `npm run test:cover`,
and evaluate `tests/preview-browser-check.js` on the served template page.

## Final delivery gate

| Static audit | Result |
| --- | --- |
| Scope | Pass: rare-books template and its delivery records only |
| Component reuse | Pass: existing Scene, Bookshelf, tabs, modal and icons reused |
| Visual tokens | Pass: cover/control CSS tokens are explicit additions to the existing palette |
| Content | Pass: existing 60 books; no placeholder content or new external assets |
| Interaction wiring | Pass: reset, selection, keyboard and same-book guard have real handlers |
| Responsive/accessibility | Pass: resize-aware camera, existing keyboard/modal semantics and 44px reset target |
| Cleanup | Pass: geometry/material disposal, tween cleanup and texture release paths retained |
| Publication | Pass: built entry, paired 16:9 media and reproducible validation tools present |

Gate B uses the browser checks and screenshots from the immediately preceding
implementation turn. User confirmation: **“好的 提pr”**, 2026-11-19.

Pre-commit checks passed again: typecheck, geometry checks, eight PNG/MP4 tests,
and catalog validation. The source/documentation whitespace check passes;
the generated JavaScript bundle retains trailing whitespace inside bundled
third-party GLSL strings and is kept as produced by Vite.

Session archived at `design-kb/shipped/rare-books-3d-polish`; deliverables remain
under `sites/rare-books-3d`. Approved for an independent merge request to `main`.
