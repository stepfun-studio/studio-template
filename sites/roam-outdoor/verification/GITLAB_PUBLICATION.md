# GitLab publication verification

Date: 2026-11-17.

## Target and scope

- Repository: https://gitlab.basemind.com/ai-studio/template
- Target branch: `main`.
- Reviewed base: `af963eac276faa1c354e6856368723fc8f64fa24`, confirmed against the live GitLab API.
- Source branch: `refresh/roam-glacier-teal-gitlab`.
- Existing template: `sites/roam-outdoor/`, ID `roam-outdoor`.
- Read the target repository's `README.md` and `docs/template-publishing.md`; their local Git blob IDs match the live API.
- Refresh the template's source, built runtime, product imagery, cover/video, bilingual catalog description, notices and reusable brand prompt. Preserve its catalog position and other entries.
- Publication caches, dependency directories, build intermediates and the previous Gitee handoff bundle are excluded.

## Commands and results

| Check | Result |
| --- | --- |
| `npm ci` in `source/` | Passed; 67 packages installed, zero reported vulnerabilities |
| `npm test` | 7/7 passed, including persisted-color migration and silhouette-correct product images |
| `npm run build` | Passed; exported the static runtime to the template root |
| `python3 scripts/validate-catalog.py` | Exit 0: 6 scenes, 21 templates |
| Catalog warning | Existing `step-studio` cover is 1,134,675 bytes, above the recommended 1 MiB; unrelated to this refresh |
| `ffprobe` | H.264/yuv420p, 1280×900, 30 fps, 18.733333 seconds, no audio |
| Faststart | Passed repository MP4 atom-order check |
| `git diff --check` | Passed |

## Browser verification

Tool: `agent-browser` attached to Chrome. Packaged URL:
`http://127.0.0.1:8473/sites/roam-outdoor/`.
Title: **ROAM 山行 — 去山里，找到自己。**

- Desktop 1280×900: current glacier/teal apparel display renders correctly.
- Opened the signature shell, selected 云岩白 and M, added one item, and opened the bag and blank checkout. The image remains the ridge silhouette; total is ¥1,680. Returned to the bag and removed the test item.
- Mobile 390×844: document width equals 390 px, and displayed product images decode successfully.
- All 28 product records resolve to 21 independently decoded local product images.
- No external runtime resource requests were present in the inspected packaged page.
- Final 1,203,465-byte MP4 plays in Chrome and seeks to 10 seconds using a Blob of the complete file, with no media error. Its dimensions and duration match `ffprobe`.
- Task-local error listeners reported no errors during the image and media checks. The shared browser's global error log contains older entries from other sessions and is not presented as a clean-session certificate.
- Screenshots: [desktop](gitlab-desktop.png), [mobile](gitlab-mobile.png). The existing [palette review](PALETTE_REVIEW.md) provides additional interaction and material evidence.

## Release status

This is pre-merge repository verification. MR submission is not Studio deployment.
After review and merge, the target Studio environment owner selects a full merged
SHA via `STUDIO_TEMPLATE_REF` and verifies the live gallery, hover/focus video,
selected preview and poster fallback according to the repository publishing guide.
