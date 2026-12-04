# 003 · 涌现 / Emergence

一件可离线运行的生成式粒子交互作品。局部运动在三种规则中形成集体结构：Vortex 的旋涡、Streams 的共享流，以及 Swarm 的对齐、凝聚与分离。

## 运行方式

### 直接运行

双击 `003.html` 即可运行。该文件已内联 CSS、JavaScript、粒子引擎与四个字体，无需联网或启动服务器。

### 源码运行

在本目录启动任意静态服务器，例如：

```bash
python3 -m http.server 8080
```

然后访问 `http://localhost:8080/`。源码入口为 `index.html`，资源位于 `css/`、`js/` 与 `assets/`。

## 交互说明

1. **移动鼠标或触摸画布**：吸引粒子并产生旋转。
2. **按住画布**：立即排斥粒子，十字准星变为虚线圆。
3. **切换 Behaviour**：在 Vortex、Streams、Swarm 三种模式间切换。
4. **调整参数**：改变当前模式强度与 Flow speed。
5. **Composition seed**：输入 1–999999 的整数，按 Enter 或 Replay 重新生成。
6. **Enable camera**：仅在本机分析摄像头运动，不上传数据。
7. **Pause motion**：暂停或继续主动画。
8. **Export A3 image / P**：导出 3508×4961 PNG。
9. **Record 12s film**：录制 12 秒 WebM 视频。
10. **Reset all**：恢复默认 Vortex、Seed 3817、强度 52%、速度 35%。

## 适配与测试

- 已检查 `1440×900`、`844×390`、`390×844`、`320×650` 四种视口与三种模式，共 12 组布局。
- 三种 seed 3817 的实时画面与随包参考图逐像素一致。
- Chromium 与 WebKit 核心流程无页面错误、控制台错误或资源失败。
- 合成触摸事件已通过按压、拖动、松开与点按测试。
- 主动画步进率约 30fps，`requestAnimationFrame` 约 60fps。
- 12 组极端参数测试无崩溃。
- 默认 Vortex 的 A3 导出与随附印刷样张哈希一致。
- 详细报告见 `validation/`。

## 文件结构

```text
003/
├── 003.html                 # 自包含单文件作品
├── 003.md                   # 最终 Prompt
├── README.md
├── index.html               # 源码入口
├── manifest.json            # 作品信息
├── prompt-meta.json         # 复现参数
├── css/style.css
├── js/app.js
├── js/particle-field.js
├── assets/fonts/            # 四个内嵌字体
├── assets/licenses/         # 字体许可
├── preview/cover.png        # 1440×810 封面
├── preview/video.mp4        # H.264 静音预览
├── preview.mp4              # 预览视频兼容副本
├── thumbs/003.jpg
└── validation/              # 验收报告
```

## 素材与授权

- 粒子引擎、参考画面、设计规格与四个字体文件来自随附素材包，来源详见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
- Bodoni Moda 与 Work Sans 的 SIL Open Font License 保留在 `assets/licenses/`。
- `FieldDisplay.ttf` 为随包提供，包内未单独附带其许可文件。
- 页面实现与交互层为本任务原创。
- 未使用外部图片、音频、数据集或第三方运行时依赖。
- 摄像头视频仅在浏览器本机处理，不上传、不采集用户数据。

## 已知限制

- 需要支持 Canvas 2D、Pointer Events、MediaRecorder 与 Fullscreen API 的现代浏览器。
- 摄像头功能需要用户主动授权；拒绝后鼠标与触摸仍可使用。
- 录像格式优先 WebM，具体支持取决于浏览器。
- 作品状态仅保存在当前页面内存中，刷新后重置。
- 物理 iPhone、Android 与 macOS 原生 Safari 仍需人工冒烟确认；WebKit 引擎已完成自动化验证。
