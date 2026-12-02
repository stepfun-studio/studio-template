# The Starry Night

An offline Three.js experience that begins with Van Gogh's 1889 painting and continues into a walkable village with three workshops: a lantern, a baker's loaf, and a cooper's barrel.

## Open

Double-click `index.html` in a modern browser with WebGL 2 enabled. The file is self-contained and makes no runtime network requests.

- `index.html#guided` — start the nine-stop guided visit from the painting.
- `index.html#village-trail` — start directly on the village route at the lantern.
- `index.html?verify#guided` — expose read-only validation state for automated checks.

## Controls

- Click or tap the painting to scatter particles from the touched pigment.
- Drag to orbit; scroll, pinch, or use `+` / `-` to zoom.
- In the guided particle sequence, follow the hollow star and in-painting symbols.
- `F` restores the front view; `R` returns to the painting; `H` opens Guide.
- During entry, use the on-screen walk control or `W` / `S`.
- In the village, use `WASD` / arrow keys; drag to look; `Q` / `E` turn.
- On touch screens, use the left joystick to move and drag elsewhere to look.
- Lantern: hold and drag up/down, then release. Bread: brush across the crust. Mallet: lift/hold and release, or tap three times.
- Use “Leave route” and “Rejoin route” to move between guided and free exploration.

## Build

The packaged source uses only the Python standard library:

```bash
python source/build.py index.html
```

The delivered `index.html` is 9,550,775 bytes with SHA-256:

```text
81b69788400237f5daede3ae2bf23acf38f55aba09cdfb4bc035ecbaec20c0a7
```

## Package

```text
index.html                 Self-contained offline artwork
001.md                     Consolidated final prompt
submission-form.md         Completed submission form draft
submission-info.json       Structured submission metadata
prompt-meta.json           Prompt and iteration metadata
README.md                  This file
THIRD_PARTY_NOTICES.md     Asset and license notes
manifest.json              File sizes and SHA-256 values
preview/cover.png          Cover image
preview/video.mp4          Silent preview montage
thumbs/                    Thumbnail images
source/                    Reproducible Python builder and modules
validation/self-check.md   Review rubric self-check
validation/report.json     52 automated browser checks
validation/screenshots/    Desktop, mobile, landscape, and workshop captures
validation/check_starry_night.py  Reproducible Playwright suite
```

## Validation

- Chromium 159 headless with ANGLE SwiftShader software WebGL 2.
- Desktop: 960×640.
- Mobile emulation: 390×760 portrait and 760×390 landscape, `pointer: coarse`, DPR 2.
- 52/52 automated checks passed.
- First screen ready in approximately 5.44 seconds under software rendering.

Physical iOS/Android devices, Safari, hardware GPU frame rate, thermal behavior, and OS-level safe-area insets remain real-device checks.


## 本次提交接入记录

- 制作人：张倍毓；审核记录：`reczz28fxGyzkSgY`。
- 来源压缩包、SHA-256 与接入处理见 `submission-provenance.json`。
- 仓库入口：`sites/the-starry-night/index.html`；从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/the-starry-night/`。
- 画廊素材为 `preview/cover.png` 与 `preview/video.mp4`；视频来自交付包的真实录制，静音并启用 faststart。
- 本次检查记录见 `SUBMISSION_VERIFICATION.md`。原交付文档中的既往测试结果属于作者记录；本次验证范围单独列明。
- 原有作者声明与第三方许可保留；本次不另行授予整体源码许可证。
- MR 合并后，由目标 Studio 环境负责人使用包含源码、清单与素材的同一已合并完整 SHA 配置 `STUDIO_TEMPLATE_REF`，再进行环境验收。
