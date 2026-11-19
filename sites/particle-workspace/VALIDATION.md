# Particle workspace — submission validation

## Homepage follow-up — 2026-11-18

Base: `origin/main` at `7e227a5`. Branch: `feat/particle-home-20261118`.
Status: implementation and local verification passed; user approved the rendered result on 2026-11-18 (「我觉得可以」).

### Scope and static review

- Added a dedicated paper-and-ink homepage with a two-line serif headline, a real workspace entry link, existing local imagery and the existing 2D particle artwork.
- Reused product fonts, semantic colors/spacing, `.button.ink` and Lucide. New homepage sizing is explicitly declared in scoped product-extension tokens. No runtime dependency was added.
- Gate A: token coverage, working controls, static decorative elements, real copy, resolved imagery, requested scope, product fonts and observable acceptance criteria checked against the actual changes.
- Database namespace/schema, seed content, backup/storage modules, extension source/package and catalog entries are unchanged.
- `node --check` passed for `app.js`, `storage.js` and `backup.js`; `git diff --check` passed. No build step applies.

### Browser verification

Chrome 157, attached through agent-browser/CDP. Media captured in a dedicated headless Chrome with a fresh local example library.

- Default URL and `#home`: homepage visible, workspace/sidebar hidden and inert. One visible h1; no hidden workspace tab stops.
- Entry link, return wordmark, browser back/forward: correct surface and focus (`#main` / `#homeTitle`), without a reload or duplicate library.
- Keyboard: skip link → main landmark → Tab to entry → Enter opens workspace; the skip link does not write an extra history entry. Search shortcut enters the workspace and focuses the search field.
- Direct `#workspace`, `#library`, `#recent`, `#favorites`, `#trash`, `#project/brand`, and encoded `#tag/自然` opened their corresponding views. Existing project and tag counts remained correct.
- `#capture?url=...&title=...` bypassed the homepage and opened the incoming confirmation dialog over the library; no capture was submitted.
- Tested the actual app's early-entry and unavailable-store paths with an in-memory store boundary in a temporary iframe. Homepage was readable before data resolved; early entry showed the loading state; successful initialization showed 12 sample assets; unavailable storage showed the existing retry notice. This harness did not open an application database. History behavior was tested separately in the real page.
- Reduced motion: particle artwork appeared immediately and the entry remained usable.
- No overflow or clipped headline at 320, 390, 768, 1024, 1280 and 1440 CSS pixels. Headline sizes: 52 / 52 / 56.8 / 74.8 / 93.4 / 105.1px. At 1280×800 the full homepage, including footer, fits the viewport.
- Local photographs and SVG study covers loaded. Final browser recording and playback session reported no page errors.
- Axe 4.12.1, desktop and mobile: **30 passes, 0 violations, 1 incomplete contrast rule** for decorative artwork captions. These captions were visually inspected; foreground `rgb(101,101,101)` on paper `rgb(247,247,247)`. This is not reported as a complete automated contrast pass.

Native regression pages were rerun: **storage 13 PASS / 0 FAIL; backup 23 PASS / 0 FAIL**. Both use disposable databases.

### Updated media

| File | Verified properties |
| --- | --- |
| `preview/cover.png` | Actual homepage screenshot; PNG; 1280×900; 199,996 bytes |
| `preview/video.mp4` | Actual browser recording; H.264; 1280×900; 30 fps; 10.166667 seconds; 672,339 bytes; no audio; faststart |

Sequence: homepage → workspace → library → Mori detail → homepage. The source WebM was converted with libx264, CRF 23, yuv420p, `-an`, and `-movflags +faststart`. Decoded frames, including the final homepage frame, were visually inspected.

Final MP4 browser verification: readyState 4, correct dimensions/duration, playback time advanced, seek to 4.5s succeeded, and playback from the last 0.2s looped to approximately 0.81s with no media error. The Python server does not provide reliable Range seeking, so the complete MP4 was loaded as a Blob for the seek/loop check.

`python3 scripts/validate-catalog.py`: **6 scenes, 23 templates, 0 errors, 1 existing warning** (`step-studio` cover above the recommended 1 MiB). Particle media meets the limits.

Final static audit: **8/8 passed**. Render/interaction evidence was captured immediately before the user's explicit approval. Additional screenshots and the approved design spec are archived in `design-kb/shipped/particle-home/`, with the source deliverable path recorded in `design-kb/history.log`. This is an approved template change submitted for merge review, not a Studio rollout.

---

## Original submission record

Date: 2026-11-12. Browser: Chrome 157 via agent-browser/CDP.

## Source and registration

- New template: `sites/particle-workspace/`, ID `particle-workspace`.
- Root `catalog.json`: `tools` scene, `ink` tone, Chinese/English title and description, repository-relative PNG/MP4 paths. Existing entries and their order are preserved.
- Runtime does not reference `preview/`. No external `previewUrl`, moving `ref`, per-template `repo`, local filesystem paths, user backup files, or private desktop content are registered.
- Submission uses the tested v0.3 implementation, with generic workspace wording, path-scoped IndexedDB and deployment-aware extension instructions.
- Extension source and downloadable ZIP were checked together; archive CRC passed. Initial data is authored example material, not an exported personal library.
- Attribution and limitations are recorded in README, CREDITS and the root third-party notices.

## Static checks

All returned exit code 0:

```bash
node --check sites/particle-workspace/app.js
node --check sites/particle-workspace/storage.js
node --check sites/particle-workspace/backup.js
node --check sites/particle-workspace/tests/storage.test.js
node --check sites/particle-workspace/tests/backup.test.js
node --check sites/particle-workspace/extension/background.js
node --check sites/particle-workspace/extension/popup.js
test -f scripts/validate-catalog.py
python3 scripts/validate-catalog.py
git diff --check
```

Catalog result on the GitHub submission branch: **6 scenes, 22 templates, 0 errors, 1 warning**. The warning is pre-existing: `step-studio` cover is 1,134,675 bytes, above the recommended 1 MiB. This change leaves that template untouched. Particle's cover and video are below their recommended limits. `ffprobe` was installed, so codec/audio/duration checks were not skipped.

The GitHub submission is based on upstream `613a5d1ee5f59941ece4a777ac92470fb81d474f`. Its newly merged UPWARD entry is preserved before Particle in the catalog. Particle's runtime, tests and preview bytes are unchanged from the previously verified submission; only this report and the shared registration were reconciled with the newer base.

## Native data regression

Served the repository root on a dedicated local QA port and loaded the test pages under `/sites/particle-workspace/tests/`.

- `storage.html`: **13 PASS / 0 FAIL** — migration retention, per-record concurrency, same-field conflicts, rollback, idempotent retries, URL duplicates, project recency and notifications.
- `backup.html`: **23 PASS / 0 FAIL** — portable images/SVG, offline parsing/restoration, deterministic copies, preserved project references and bookmark notes, repeated restore, corrupted/unsafe data rejection, immutable verified bundles, mid-transaction failure, preview/commit races, local/remote image failures, persistent trash, restoration, deletion markers and non-executing SVG image decoding.
- Both suites use disposable random database names and delete them after completion.

## Browser checks

- The repository-relative template entry loaded its local resources and all initial cards.
- Changed a favorite through the directory entry, opened `index.html#library` and confirmed the same favorite persisted; reverted the fixture afterwards. Both entry forms resolve to one namespace.
- Generated and downloaded a real backup under the repository subpath: 12 assets, 3 projects, 12 embedded images, approximately 1.2 MB. No missing local-resource errors.
- Extension instructions displayed the current full template-directory URL, including the `/sites/particle-workspace/` subpath.
- Opened workspace, library and asset details using the actual controls.
- Mobile 390×844: no horizontal overflow; axe 4.12.1 reported 44 passes, 0 violations, 0 incomplete.
- Desktop 1280×900: axe reported 45 passes, 0 violations, 1 incomplete contrast item for the decorative canvas caption. The caption was visually inspected in the screenshot; this is not reported as an automated contrast pass.
- No assertion of physical iOS/Android testing or native extension installation is made.

## Gallery media

The final template was recorded in the browser, showing workspace → library → Mori asset detail → workspace. The independent cover was captured from the same initial workspace. No unrelated desktop, user library contents or credentials appear in the material. Runtime appearance/behavior was unchanged after recording.

| File | Verified properties |
| --- | --- |
| `preview/cover.png` | Real PNG, decoded and visually inspected; 1280×900; 304,509 bytes |
| `preview/video.mp4` | H.264; 1280×900; 30 fps; 9.3 seconds; 624,953 bytes; no audio stream; faststart |

Conversion from the real WebM recording used libx264, CRF 23, yuv420p, `-an` and `-movflags +faststart`. No stretching or static-image slideshow was used. The repository script confirmed `moov` before `mdat`.

Browser playback check against the actual MP4:

- `readyState = 4`, `videoWidth = 1280`, `videoHeight = 900`, `duration = 9.3`, `error = null`.
- Muted playback advanced normally.
- Seeking to 4.5 seconds completed and rendered the asset detail frame.
- With looping enabled, playback from the final 0.2 seconds wrapped to approximately 0.6 seconds.

## Publishing handoff

This is a template-registration change, not a completed Studio rollout. The target Studio environment and its owner were not supplied. After review and merge, the environment maintainer must select the merged 40-character SHA for `STUDIO_TEMPLATE_REF`, then verify the real gallery's idle cover, hover/focus playback, selected/composer and detail playback, stop behavior, and cover fallback on media failure.

Local source/media validation does not substitute for that environment acceptance. Cloud sync and model integrations remain explicitly unconnected.
