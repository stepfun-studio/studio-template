# StarFall · 星落成曲

STARFALL 是一片可以谱曲的梦幻水面：每颗落下的星，都会留下一道涟漪和一个音符。点击水面放置星光，横向位置决定节奏，纵向位置对应六种不同的声音；再次点击同一位置即可取消。

## 运行

本项目是原生 HTML/CSS/JavaScript，无框架、无构建步骤、无 npm 依赖。

在仓库根目录启动静态服务：

```bash
python3 -m http.server 8080
```

然后打开：

```text
http://localhost:8080/sites/starfall/
```

也可以直接打开 `index.html`，但推荐使用静态服务，以便验证模板子路径下的相对资源加载。

## 文件结构

```text
sites/starfall/
├── index.html              页面结构与入口，按顺序加载 CSS/JS
├── styles.css              全部视觉样式、响应式布局与 Compose 面板
├── js/
│   ├── config.js           环境判断、速度/循环/波纹常量、和弦库、六声部配置
│   ├── sequencer.js        隐藏 6×8 音序网格与音符增删
│   ├── audio-engine.js     Web Audio 六声部合成、混响、延迟、静音与取消
│   ├── recorder.js         Canvas 合成录制、MediaRecorder 与文件导出
│   ├── water.js            WebGL/Canvas 2D 水面、波场、照片折射与透视
│   ├── star-system.js      落星、涟漪、闪光、水滴与沉底状态
│   ├── interaction.js      鼠标/触控映射、点击添加与取消、即时试听
│   ├── transport.js        播放状态、播放/暂停/清空、音符时钟状态
│   ├── ui.js               播放按钮、节拍指示与当前小节高亮
│   ├── compose.js          Harmony / Tempo / Resonance / Reset defaults
│   ├── scheduler.js        lookahead 排程、和弦边界、暂停恢复与视觉同步
│   └── main.js             主循环、自适应分辨率、窗口尺寸与初始化
├── assets/
│   └── water-reference.png 水面摄影参考图原文件
├── preview/
│   ├── cover.png           16:9 画廊封面
│   └── video.mp4           16:9 静音实录预览
├── PROMPT.md               可复用创作说明（非原始 Prompt）
└── README.md
```

## 交互说明

- 点击或触摸水面：在隐藏的 6×8 音乐网格中添加音符，星星落水时发声。
- 再次点击同一颗沉底星星或同一格位：删除该音符。
- `Play / Pause`：播放或暂停四小节循环，暂停后从真实播放位置继续。
- `Sound / Muted`：切换监听静音；静音时视觉循环继续，且不会静音录制导出音轨。
- `Record`：开始或停止音画录制。
- `Export`：停止录制后下载最近一次录音；Chrome 通常输出 WebM，支持的 Safari 环境输出 MP4。
- `Clear`：停止播放并清除全部音符、临时星星与待执行事件，保留 Compose 设置。

## 在哪里修改

### 换主题

- 颜色、字体、间距、面板外观：改 `styles.css` 顶部的 CSS 变量与对应组件样式。
- 默认速度、共振强度、波纹数量、声部参数：改 `js/config.js`。
- 页面标题、品牌名、提示文案：改 `index.html`。

### 换内容

- 页面可见文案：改 `index.html`。
- 和弦库、默认四小节进行、六种声音的音高动机：改 `js/config.js` 的 `CHORD_LIBRARY`、`DEFAULT_CHORD_NAMES`、`VOICES`。
- 画廊中的双语标题、简介、分类与关键词：修改仓库根 `catalog.json` 中 `id: "starfall"` 的条目，不要新增重复 ID。

### 换素材

- 替换 `assets/water-reference.png`，保持文件名与相对路径不变，或同步修改 `js/config.js` 的 `WATER_TEXTURE_SRC`。
- 路径区分大小写；不要写本机绝对路径、临时链接或 `preview/` 路径。
- 只有外观或演示行为变化时才更新 `preview/cover.png` 与 `preview/video.mp4`，并保持 16:9、H.264、无音轨、faststart。

### 换交互

- 点击/触控与音符放置：`js/interaction.js`、`js/sequencer.js`。
- 播放、暂停、清空与状态：`js/transport.js`。
- 和弦、速度、Resonance 面板：`js/compose.js`。
- lookahead、变速、和弦边界与暂停恢复：`js/scheduler.js`。
- 声音设计与录音：`js/audio-engine.js`、`js/recorder.js`。
- 水波、照片折射与落星表现：`js/water.js`、`js/star-system.js`。

## Compose 面板

- **Harmony**：四个小节分别选择和弦，可选 `Cm`、`Ab`、`Eb`、`Bb`、`Fm`、`Gm`；播放时高亮当前小节，改动在对应小节下一次播放生效。
- **Tempo**：60–140 BPM，默认 96 BPM；播放中调速会保持当前步相位并重排即将播放的音符。
- **Resonance**：Dry → Dreamy，同时改变声音尾音、混响、延迟与水面涟漪的寿命/衰减。
- **Reset defaults**：恢复 `Cm–A♭–E♭–B♭`、96 BPM 与默认 Resonance。

## 技术说明

- HTML5 / CSS3 / Vanilla JavaScript，无运行时第三方库。
- WebGL + GLSL 动态水面，WebGL 不可用时自动降级为 Canvas 2D。
- 水波同时驱动照片位移、局部折射、透视缩放、光影与涟漪。
- Web Audio API 六声部合成，音频与视觉共用 `AudioContext.currentTime` 音乐时钟。
- Pointer Events 统一鼠标与触控，支持高 DPR、安全区、窗口缩放与 `prefers-reduced-motion`。
- 录制使用合成 Canvas 与 `MediaStreamDestination`，不支持录制的浏览器会禁用按钮。

## 演示边界与已知限制

- 这是可独立运行的交互艺术作品，不连接账户、后端或真实业务数据。
- 首次交互后浏览器才允许播放声音。
- 录制/导出能力取决于浏览器对 `MediaRecorder` 与 Canvas `captureStream` 的支持。
- 实体 iPhone Safari 与 Android 真机尚未逐项验收；已完成 Chrome 桌面、移动端模拟、WebGL 降级和减少动态效果测试。
- 无头环境无法主观试听；音频已验证调度、节点状态、循环、取消与录制解码。
- `preview/` 是画廊资源，不是运行时依赖。

## 素材与许可

- 水面摄影参考图：`assets/water-reference.png`，原始文件名为《暮色水面上的重叠涟漪》。
- 作者/版权方：彭荃艺。
- 来源：用户本人提供。
- 授权：允许随作品交付包公开。
- `preview/cover.png` 与 `preview/video.mp4` 均展示本目录中的真实作品。
- 项目未使用第三方运行时库、外部音频、在线字体或 Skills。


## 本次提交接入记录

- 制作人：彭荃艺；审核记录：`reczz28gEnK0iYRr`。
- 来源压缩包、SHA-256 与接入处理见 `submission-provenance.json`。
- 仓库入口：`sites/starfall/index.html`；从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/starfall/`。
- 接入已批准的手机安全区、短屏面板滚动与水面纹理异常降级修复；原始单文件留存为 `starfall.html`。本 MR 恢复原 ID `starfall` 的清单登记。
- 画廊素材为 `preview/cover.png` 与 `preview/video.mp4`；视频来自交付包的真实录制，静音并启用 faststart。
- 本次检查记录见 `SUBMISSION_VERIFICATION.md`。原交付文档中的既往测试结果属于作者记录；本次验证范围单独列明。
- 原有作者声明与第三方许可保留；本次不另行授予整体源码许可证。
- MR 合并后，由目标 Studio 环境负责人使用包含源码、清单与素材的同一已合并完整 SHA 配置 `STUDIO_TEMPLATE_REF`，再进行环境验收。
