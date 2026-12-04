# 栖光 · 可编辑源码

本目录是《栖光 · 四季之间》的 Vite + Three.js 源工程。仓库根目录的 `../index.html` 与 `../007.html` 是由本工程构建并内联资源后的自包含成品。

## 环境要求

- Node.js 20.19+ 或 22.12+
- npm 10+

## 启动开发预览

```bash
cd sites/dwelling-in-light/source
npm install
npm run dev
```

Vite 会输出本地开发地址，默认端口为 `5173`。

## 构建

```bash
npm run build
```

构建结果位于 `dist/`。

生成与交付一致的自包含单文件：

```bash
npm run build:standalone
```

结果位于 `dist/qiguang.html`，脚本会把 JS、CSS 和当前花簇变体内联到同一个 HTML 文件中。

## 源码结构

```text
source/
├── index.html               源码入口
├── package.json             依赖与脚本
├── package-lock.json        锁定依赖版本
├── scripts/
│   └── package-standalone.mjs
└── src/
    ├── main.js              场景初始化、UI、交互与进场预演
    ├── scene.js             室内建模、材质、家具与碰撞检测
    ├── lighting.js          太阳轨迹、四季与时段计算
    ├── textures.js          程序化木纹、织物与灰泥纹理
    └── style.css            界面与响应式样式
```

## 主要可编辑点

- `src/scene.js`：房间、家具、材质、门窗、灯具、碰撞体与家具布置。
- `src/lighting.js`：纬度、四季赤纬、太阳位置、昼夜长度和时段文案。
- `src/main.js`：时间轴、播放、四季切换、布置面板、家具操作和 5 秒预演。
- `src/style.css`：顶栏、底栏、面板、按钮、淡入动画和手机布局。

## 说明

- 所有场景内容均为程序化生成，不依赖外部图片、字体或音频。
- `assets/` 与 `skills/` 位于 `source/` 上级目录，作为制作参考与复现资料保留，不参与运行时加载。
- 构建成品已提交到 `sites/dwelling-in-light/index.html` 和 `sites/dwelling-in-light/007.html`。
