# 阳光小象乐园 · 微缩儿童乐园

一个粉彩色的 Three.js 微缩景观网页。大象滑梯、三座秋千、塔式滑梯、跷跷板、六色转盘、弹簧小鸭、沙坑和彩虹入口围绕圆形底座布置；树木、长椅、灯柱与小朋友均由代码生成。

模板 ID：`miniature-playground`；画廊分类：**3D**（清单 ID `games`）。这是可交互景观演示，尺寸为艺术化比例，不是实际游乐设施的工程或安全设计。

## 运行

直接打开本目录 `index.html`，或在仓库根目录运行：

```bash
python3 -m http.server 8087
```

访问 `http://localhost:8087/sites/miniature-playground/`。入口只引用本地 `dist/playground.js`，支持子目录部署；无需 API key、后端或 CDN。使用支持 WebGL 2 的现代浏览器并启用图形加速。

## 操作

- 左键拖动旋转、滚轮缩放、右键拖动平移。触控使用 OrbitControls 的单指旋转、双指缩放/平移。
- 「全景」「大象滑梯」「秋千」「俯视」切换视角；全景重新取景。
- 悬停设施查看名称和介绍，点击设施聚焦对应视角。
- 「自动旋转」独立控制相机绕行；「暂停动画／播放动画」控制设施、小朋友和云朵动画。
- 「切换黄昏／切换白天」切换背景、光照与灯柱。
- 底部按钮可用 Tab 聚焦，再用 Enter 或空格操作；选中视角与自动旋转状态提供 `aria-pressed`。
- 系统启用「减少动态效果」时默认暂停动画、关闭自动旋转，视角直接切换。用户仍可主动播放。页面隐藏时暂停更新，返回后继续。

页面初始化读取 URL hash。例如 `index.html#view=elephant&freeze`：

| 参数 | 行为 |
| --- | --- |
| `view=overview/elephant/swing/top/tower/seesaw/merry/ducks/sand/gate` | 初始视角，未知值回退全景 |
| `freeze` | 初始化暂停设施动画 |
| `dusk` | 初始化为黄昏 |
| `gray` | 原项目的灰模检查模式 |
| `auto` | 初始化相机自动旋转；减少动态效果时不自动启用 |

参数只在加载时读取，改地址后请刷新；按钮不会同步 URL。`freeze` 和 `auto` 是两个独立开关。

## 源码与构建

```text
index.html               页面样式、标题、控制条、加载提示
src/main.js              程序化建模、材质、灯光、动画与交互
vendor/three.module.js   Three.js r170
vendor/addons/           OrbitControls / RoomEnvironment / RoundedBoxGeometry
build.mjs                从本地 vendor 打包为 IIFE
dist/playground.js       已构建的离线运行资源，包含 Three.js 完整许可
licenses/                第三方许可
preview/                 独立画廊 PNG 与真实录屏 MP4（运行不依赖它们）
```

修改源文件后在本目录执行（Node.js 20+、npm）：

```bash
npm ci
npm run build
```

esbuild 固定为 `0.25.12`；`three` 导入由构建脚本映射到本地 r170，不另下载运行时版本。首次安装构建工具需联网，已提交的网页运行无需联网。源码中 `C` 是场景色板，`VIEWS` 是视角预设，`anim` 是动画注册表，`tag` 注册可选设施。

## 收录调整

保留用户提供的场景造型、材质与设备布局。只补充上架所需文件与兼容性修复：

- 相机缩放上限随全景取景距离适配，修复手机两侧被裁切；窗口变化时重新适配未手动修改的全景/俯视。
- 底部工具条按内容宽度布局，窄屏正常换行；选中按钮沿用深色文字。
- 提示框限制在视口内；减少动态效果与页面隐藏时暂停更新。
- 添加无脚本提示，保留原有 WebGL/加载失败提示。

## Studio 预览素材

`preview/cover.png` 是此版本网页的真实横版截图，`preview/video.mp4` 是同一版本的真实浏览器录屏，展示全景、设施动画和视角切换。两者均为 16:9；MP4 为 H.264、无音轨、faststart。尺寸、时长、文件大小与实测记录见 [VERIFICATION.md](./VERIFICATION.md)。

复现封面：1600×900、DPR 1，打开 `index.html#freeze`，等待加载完成后截图；在本目录执行 `python3 preview/export-cover.py <截图路径>`（需 Pillow），去除截图元数据并生成独立 RGB PNG。视频在 1280×720、DPR 1 的实际页面录制，启用动画并操作视角；不以截图序列替代录屏。预览文件仅供画廊使用，删除它们不会影响网页运行。

根 `catalog.json` 是唯一登记来源。MR 合并后，由目标 Studio 环境负责人选择包含源码、登记和媒体的同一个已合并完整 SHA，更新 `STUDIO_TEMPLATE_REF` 并完成实际画廊验收；提交 MR 本身不代表已部署。

## 已知限制

- 场景约 787 个网格，含实时阴影；低端设备可能较慢，未对实体手机 GPU 做性能认证。
- 不含游玩积分、角色操控、碰撞物理、真实预约或多人功能；小朋友与设施是循环动画。
- 3D 画面需要 WebGL 2。不支持时显示错误提示，不提供等价的二维游览。键盘可以操作现有按钮，逐设施文字浏览与任意相机键盘旋转尚未提供。
- 手机取景通过 Chromium 视口模拟检查；触控手势沿用上游 OrbitControls，未做实体触屏设备验收。
- 部分设施近景会被周边树木遮挡，可拖动调整观察角度。

## 许可与署名

- 项目来自用户提供的「微缩-儿童乐园」文件夹，原项目未声明整体代码的开源许可；本次收录不额外授予应用代码的开放商用许可。
- `vendor/three.module.js` 及三个 addon 为 Three.js **r170 / 0.170.0，MIT**。完整许可见 [licenses/three-LICENSE.txt](./licenses/three-LICENSE.txt)，也嵌入构建产物；来源：<https://github.com/mrdoob/three.js/tree/r170>。
- esbuild **0.25.12，MIT**，仅用于本地构建，不进入浏览器运行包。许可见 [licenses/esbuild-LICENSE.txt](./licenses/esbuild-LICENSE.txt)。
- 场景几何、草地与铭牌贴图为程序生成，使用系统字体；没有额外照片、外部模型、音乐或字体文件。封面和视频来自本次实际运行页面。
