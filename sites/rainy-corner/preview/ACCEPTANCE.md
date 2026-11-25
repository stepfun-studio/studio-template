# 主理人小屋 / Curator’s House — acceptance

2026-11-25, macOS, Chrome158 via agent-browser, Blender5.2.1.

## One template
- Keep the existing catalog ID `rainy-corner`; one `index.html`, one catalog entry. No separate English template is submitted.
- Product title, home heading, accessible scene/guide labels and capture filenames use 主理人小屋 / Curator’s House.
- EN / 中文 switches interface text, storefront labels and all10 interior menu textures in place. It retains camera position/quaternion, active shop, weather, capture session and existing result URL. The scene and canvas identities do not change.
- Five interiors each passed two language round trips;20 further switches did not increase geometry or texture counts. No missing translations.
- Local preference survived reload. Explicit `?lang=en` / `?lang=zh-CN` selects the initial language. Storage access is guarded.
- Desktop and320/390px mobile layouts inspected; the language button stays horizontal and reachable without horizontal overflow.

## Capture regression
- Actual960×1280 PNG and2.400633s H.264 video exported. During recording, Chinese menus changed to English; recording continued and the full white StepFun watermark remained in both inspected frames.
- Changing language after a photo preserved its existing blob URL. Photo/video completion released offscreen resources.
- Final naming verified: `Curator’s House-To Renovate-Rain-…png`; weather labels also follow the live locale.

## Gallery media
- Refreshed after the sofa-throw fix: actual recording of the overview, five interiors, in-place language switching, corrected throw close-up and rain/sun changes.
- `cover.png`:1280×900,627,148bytes, separate full-color PNG showing the final title and language control.
- `video.mp4`:1280×900,30fps,H.264,20.3s,6,776,155bytes, no audio, faststart.
- Browser playback/seek and full FFmpeg decoding are checked for the refreshed media. Cover and the recorded throw close-up are visually inspected.
- Measured fields: `media-properties.json`.

## Build and catalog
- `npm ci --offline --no-audit --no-fund` and `npm run build` passed in independently exported sources; repository output matches the final offline primary artifact byte-for-byte.
- HTTP subdirectory and file:// entry tested. No external runtime resource requests or natural page exceptions.
- `python3 scripts/validate-catalog.py`:6scenes,24templates,0warnings. `git diff --check` passed.
- Four Blender stages, packed final textures, meter-scale GLB and source/checksum metadata are included. Model/.blend readback and geometry dimensions were verified during interior delivery.

## Sofa throw fix
- The old generic fold dropped into the leather cushion and timber frame. The dedicated throw now follows the actual cushion mesh, bridges seat seams and wraps outside the front shoulder before hanging down. Continuous cloth UVs cross the bend without changing projection.
- Studio, café and bar share the corrected recipe; detail/material/final Blender checkpoints and the embedded GLB are rebuilt.
- The old final model fails `blender/verify-sofa-throws.py`; both the corrected .blend and re-imported GLB pass. Each evaluated 2mm-thick throw is checked against every sofa component with triangle intersection and 16,970 surface samples. Sampled GLB minimum clearances: café6.333mm, bar6.317mm, studio7.624mm; no intersecting triangles or interior samples.
- Gray-model front/side/top renders were inspected before material export. Browser front/left/right/top close-ups, café/bar close-ups and updated Cycles room renders were opened and visually checked.
- Five-shop entry/exit, three weather modes, WASD, furniture/wall collisions and camera restoration pass on the new model. No missing translations or external runtime requests. No natural page exceptions.
- New portrait PNG and53.012933s H.264 MP4 downloaded at960×1280 with the full white StepFun logo. Switching English to Chinese during recording continues recording. Browser play/seek30s and full FFmpeg decoding pass; offscreen resources release after capture.
- Local primary HTML, independently built editable package and repository HTML match byte-for-byte.
- Evidence and numeric reports: `throw-fix/`.

| Before | Corrected |
| --- | --- |
| ![Before](throw-fix/before.jpg) | ![After](throw-fix/after.jpg) |

| Side | Top |
| --- | --- |
| ![Side](throw-fix/right.jpg) | ![Top](throw-fix/top.jpg) |

Real phones and other browser engines are not hardware-tested. Storefront photographs retain their original Chinese lettering as photographic content. Upper floors are exterior detail. This commit is a repository submission; Studio rollout requires the merged immutable SHA to be selected by its environment owner.
