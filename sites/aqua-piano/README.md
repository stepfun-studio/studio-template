# 水面钢琴 · Aqua Piano

浏览器内可实际演奏的 3D 声光交互作品。

## 运行

在本目录打开终端，运行：

```bash
python -m http.server 4173
```

然后访问 `http://127.0.0.1:4173/`。

由于使用 ES Module，请不要直接双击 `index.html`。

## 目录

```text
t06/
├── assets/
│   ├── page-bg.jpg
│   ├── audio/
│   └── css/
│       ├── main.css
│       └── fonts.css
├── fonts/web/
├── js/
│   ├── config.js
│   ├── decor.js
│   ├── layout.js
│   ├── main.js
│   ├── poem.js
│   ├── renderer.js
│   └── textures.js
├── preview/
│   ├── cover.png
│   └── video.mp4
├── textures/
├── vendor/
├── index.html
├── catalog.json
└── README.md
```

## 功能

- 桌面与手机竖屏展示完整 C3–C7 共 49 键，手机横屏聚焦当前音区。
- 四音区配色与 12 种单向上行、无交叉、可上飘的流光。
- 液态玻璃五线谱实时显示音高，触键时轻微跳动。
- Web MIDI 连接真实电子琴，支持 note on/off 与力度。
- 导入标准 `.mid` / `.midi` 或 JSON 曲谱并自动播放。
- 原创冬日钢琴前奏《冬夜钟声》。
- 录制、回放和视频下载。

## 授权

- 钢琴采样：Salamander Grand Piano / Alexander Holm，CC BY 3.0，经 tonejs-instruments 提供。
- Three.js：MIT。
- Inter、Cormorant Garamond、Noto Sans SC：SIL Open Font License 1.1。
- 详细许可证见 `fonts/web/` 与 `vendor/three/LICENSE`。


## 仓库接入与预览

仓库入口为 `sites/aqua-piano/index.html`。从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/aqua-piano/`。

- 固定画廊素材：`preview/cover.png` 与 `preview/video.mp4`。
- 源包视频只有14帧有效画面；本次在 Chromium 中真实录制《冬夜钟声》自动演奏，画廊预览为1280×720、30fps、11.4秒、静音H.264，并启用faststart。
- 本次导入核验见 `IMPORT_VERIFICATION.md`；源包、入口哈希及路径映射见 `submission-provenance.json`。
- MR合并后由目标环境维护者选择包含清单、源码及媒体的同一已合并SHA，配置 `STUDIO_TEMPLATE_REF`。
