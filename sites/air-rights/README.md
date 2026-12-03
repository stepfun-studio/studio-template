# Air Rights — Bar-headed Goose

A self-contained, offline, real-time Three.js scene. Double-click `index.html` in desktop Chrome or Edge. No server, installation, account, or network connection is required. WebGL and hardware acceleration must be available.

## Play

- The first view shows the whole valley. Choose **Start journey** to switch to a third-person camera that follows your goose.
- Use **Follow goose: On/Off** in the menu to toggle following. Drag to orbit around the goose; right-drag or keyboard panning releases the follow camera.
- The upper-left panel always shows the current objective, progress, and a **Show me where** camera hint.
- Puzzle rings are larger, brighter, fog-immune, depth-test disabled, and rendered above all scene geometry. They remain visible and clickable through architecture and foreground mist.
- Choose **Auto walk full route** in the objective panel or opening screen to watch the goose solve the entire puzzle. The same button becomes **Stop auto walk**.
- Click a bright floor ring, read its **Rule** and status, then choose the clearly named action.
- Blocked actions explain the exact prerequisite instead of failing silently.
- The bridge aligns directly with Crossing. Runway crossing and rotor locking can be queued; the game handles the timing.
- Drag to orbit, right-drag to pan, and scroll to zoom. On touch screens, use one finger to orbit and two to pan or zoom.
- Open the round menu for **Guided playthrough**, pause, restart, camera reset, accessible locations, and the six-step rules.
- Keyboard: `W` / `S` zoom, `A` / `D` pan, `R` reset view, `Space` pause, `Esc` close.

There is no fail state. Missing an aircraft window never resets progress, and the side gallery is explicitly optional. The ending offers **Play again**.

## Contents

- `index.html` — complete offline application with embedded Three.js, application code, and font.
- `BarHeadedGoose.glb` — editable goose with `idle`, `walk`, and `bell` node animations; no external textures.
- `route.json` — waypoint and interaction reference.
- `scripts/app.js`, `scripts/goose.js` — readable application and character generator.
- `scripts/rebuild.cjs`, `scripts/export.cjs`, `scripts/test.cjs` — reproducible offline build, GLB export, and deterministic checks.
- `source/`, `runtime/` — original readable source, HTML template, bundled engine, and embedded font used to reproduce the build.
- `character/` — unchanged supplied character sheet, character notes, and provenance.
- `blender/` — import/inspection/render/export workflow and its actual outputs when Blender is available.
- `validation/` — test results and browser screenshots.
- `licenses/` — Three.js and Source Han Sans license notices.

## Rebuild

With Node.js installed, the delivered folder is self-contained for character and webpage rebuilding:

```sh
node scripts/rebuild.cjs
node scripts/export.cjs
node scripts/test.cjs
python scripts/browser_validate.py
python scripts/gate_ui_validate.py
```

The delivered `index.html` does not need rebuilding to run.

The browser check opens a local `file://` URL in an offline Chrome context, verifies the character introduction, physically clicks the first floor ring, runs guided playthrough, checks the bell ending, and tests reset.

## Scope and credits

The architecture, winter setting, camera, mechanisms, aircraft cycle, and bell-house sequence are retained from the supplied original. The goose is a fictional playable character, not a claim about real animal behavior. Font: Source Han Sans. Engine: Three.js. See `licenses/` for notices. The character concept sheet is supplied reference art, not a webpage background or model texture.


## 模板仓库接入

- 制作人：张倍毓；飞书通过记录：`reczz28fVPiGzYxY`；提交记录：`reczz28fVPf6hWw1`。
- 仓库入口：`sites/air-rights/index.html`，从仓库根目录执行 `python3 -m http.server 8080` 后访问 `/sites/air-rights/`。
- 原始入口字节保持一致；来源路径、SHA-256 和目录映射见 `submission-provenance.json`。
- `preview/cover.png`、`preview/video.mp4` 来自作者提交的实际截图和录屏；封面等比缩小，视频静音并启用 faststart。
- 原作者源码、资源与许可声明保留。MR 合并后由目标环境维护者配置同一已合并 SHA 的 `STUDIO_TEMPLATE_REF`。
