# Space Observatory / 太空观测站

可编辑源码版 3D 宇宙观测模拟器。保留原有视觉、内容、交互与 `index.html` 入口；样式、配置、物理、WebGL 工具、着色器、渲染器和 UI 已按职责拆分为独立文件。

## 入口与运行

- 入口：`index.html`
- 构建：不需要
- 依赖：无框架、无后端、无 `node_modules`
- 运行素材：全部位于本目录的 `assets/` 下

推荐从仓库根目录启动静态服务：

```bash
python -m http.server 8000
```

然后打开：

```text
http://localhost:8000/sites/space-observatory/
```

也可以直接双击 `index.html`；为保证浏览器对本地素材路径的处理一致，正式验收请使用上面的静态服务方式。

## 源码地图

| 文件 | 用途 | 常见修改 |
| --- | --- | --- |
| `index.html` | 页面结构、静态标题、按钮与浮层 | 修改界面文案、增删静态控件 |
| `styles.css` | 全部样式与 CSS 主题变量 | 修改配色、字号、间距、响应式布局 |
| `js/config.js` | 默认参数、物理常量、行星、星系、图库数据与素材路径 | 替换内容、默认数值、图片路径 |
| `js/physics.js` | 速度 Verlet N 体积分、轨道预测、太阳系与星系集合构建 | 修改引力模型、轨道生成、星系形态参数 |
| `js/webgl-utils.js` | 矩阵、着色器编译、缓冲区与几何体工具 | 修改底层 WebGL 工具 |
| `js/shaders.js` | GLSL ES 1.00 着色器源码 | 修改行星、大气、环系、粒子、泛光等渲染效果 |
| `js/renderer.js` | 相机、跟随、飞行、粒子、轨迹、观测场景与渲染循环 | 修改镜头行为、旅行、绘制顺序、性能策略 |
| `js/app.js` | UI 绑定、模式切换、图库、标注、设置与键盘/触控交互 | 修改交互流程、快捷键、浮层行为 |
| `assets/gallery/` | 图库实际加载的压缩运行时图片 | 替换图库图片 |
| `assets/gallery-original/` | 下载的原始第三方图片 | 保留来源与授权链 |
| `assets/nasa-starfield.jpg` | 内嵌星空背景的本地化版本 | 替换星空纹理 |
| `assets/favicon.svg` | 本地站点图标 | 替换浏览器标签页图标 |
| `preview/` | 仓库画廊封面与视频 | 仅更新展示素材，不作为运行时依赖 |

## 如何修改

### 换主题

1. 打开 `styles.css`，修改顶部 `:root` 中的 `--bg`、`--text`、`--muted`、`--line`、`--glass` 等变量。
2. 打开 `js/config.js`，修改 `defaults.bloom`、`defaults.exposure`、`defaults.starDensity` 等默认渲染参数。
3. 刷新页面检查桌面与 390 px 移动端布局。

### 换内容

- 行星：修改 `js/config.js` 的 `planets` 数组。
- 星系：修改 `galaxies` 数组；旋臂、核球、尘埃与粒子数量等形态参数位于 `js/physics.js` 的 `createUniverse()`。
- 图库：修改 `gallery` 数组中的标题、主体、距离、分类、物理规律、外观依据、模拟说明与来源。
- 页面静态标题与按钮文案：修改 `index.html`。

### 换素材

1. 将图片放入 `assets/gallery/` 或替换 `assets/nasa-starfield.jpg`。
2. 在 `js/config.js` 中更新相对路径。
3. 路径区分大小写，不要使用本机绝对路径、临时链接或 `preview/` 中的画廊素材。
4. 第三方素材须同步更新 `assets/CREDITS.md`。

### 换交互

- 模式切换、按钮、快捷键、图库与设置：`js/app.js`。
- 相机跟随、自由飞行、一键前往、缩放与重置：`js/renderer.js`。
- 轨道、引力与预测：`js/physics.js`。
- 视觉反馈与布局状态：`styles.css`。

## 核心交互

- 拖动：环绕视角
- 滚轮 / 双指：缩放
- 点击天体：锁定跟随
- `WASD` / 方向键：飞行
- `Q` / `E`：升降
- `Shift`：加速
- `V`：自由飞行
- `P`：截图
- `T`：轨迹
- `Esc`：关闭浮层 / 退出飞行
- 星系目录：打开后点击“前往”

## 依赖与限制

- 原生 HTML / CSS / JavaScript + WebGL，无框架与后端。
- 所有运行时图片均为本地相对路径；无在线字体、CDN 或私有网盘依赖。
- 太阳系使用速度 Verlet N 体积分；星系与深空场景为程序化科学可视化。
- 韦布影像颜色通常为红外伪彩色；极光、天气与部分流体过程采用近似。
- 目标为最近两个大版本的 Chrome / Edge / Safari；Safari 真机需另行复核。

## 许可与署名

Webb 影像来自 ESA/Webb 官方档案，版权为 NASA, ESA, CSA, STScI；木星图像另标注 Judy Schmidt 处理。运行时压缩副本位于 `assets/gallery/`，原始文件位于 `assets/gallery-original/`，完整来源见 `assets/CREDITS.md`。

星空背景来源为 NASA / JPL / MPS / DLR / IDA，PIA12066，文件为 `assets/nasa-starfield.jpg`。

本项目未使用会话 Skills，说明见 `skills/README.md`。

## 验证

在仓库根目录运行：

```bash
python scripts/validate-catalog.py
```

浏览器验收记录见 `VALIDATION.md`。本次源码整理未改变外观或演示行为，因此保留现有 `preview/cover.png` 与 `preview/video.mp4`。
