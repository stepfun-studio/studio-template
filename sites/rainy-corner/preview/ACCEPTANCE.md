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
- Actual recording of this revision: the overview, five interiors, in-place language switching and rain/sun changes.
- `cover.png`:1280×900,625,133bytes, separate full-color PNG showing the final title and language control.
- `video.mp4`:1280×900,30fps,H.264,23.433008s,7,974,780bytes, no audio, faststart.
- Browser play, seek to18s and end-to-start loop tested successfully; full FFmpeg decoding passed. Cover and recorded frames were opened and visually checked.
- Measured fields: `media-properties.json`.

## Build and catalog
- `npm ci --offline --no-audit --no-fund` and `npm run build` passed in independently exported sources; repository output matches the final offline primary artifact byte-for-byte.
- HTTP subdirectory and file:// entry tested. No external runtime resource requests or natural page exceptions.
- `python3 scripts/validate-catalog.py`:6scenes,24templates,0warnings. `git diff --check` passed.
- Four Blender stages, packed final textures, meter-scale GLB and source/checksum metadata are included. Model/.blend readback and geometry dimensions were verified during interior delivery.

Real phones and other browser engines are not hardware-tested. Storefront photographs retain their original Chinese lettering as photographic content. Upper floors are exterior detail. This commit is a repository submission; Studio rollout requires the merged immutable SHA to be selected by its environment owner.
