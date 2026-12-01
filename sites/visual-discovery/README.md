# 视觉大发现 · 珍奇柜 3D 寻物游戏

模板 ID：`visual-discovery`；画廊分类：**3D**（清单 ID `games`）。来自用户提供的「视觉大发现」源码交付包，页面内保留「珍奇柜」名称。四个陈列室、八套诗谜、86 个寻物目标任务；纯前端、离线运行，本地保存进度，无账号、云端同步或真实业务服务。

**给接收方：先打开 `index.html` 看效果，再按下面的步骤安装和构建。**

本包包含可编辑源码、依赖锁定文件、已构建页面、全部所需的抠图素材、场景生成脚本、数据说明和验收截图。

## 1. 直接看效果

用 Chrome / Edge 等支持 WebGL 的现代浏览器打开 `index.html`。
预编译文件和纹理均已随包提供，浏览游戏不需要安装 Node.js，也不需要 API Key。
`classic.html` 是原来的平面版，可用于对照。

## 2. 从源码运行

在**本文件所在目录**打开终端：

```sh
npm ci
npm run verify
npm run build
npm start
```

浏览器访问 **http://127.0.0.1:8766/**。

- 构建需要 Node.js 18+ 和 npm；`npm start` 使用 Python 3 的静态服务器。
- `npm ci` 首次安装依赖需要联网；游戏运行不依赖外部 CDN、接口或模型服务。
- 如果本机没有 `python3` 命令，可手动使用 `python -m http.server 8766 --bind 127.0.0.1`。
- 重现本次环境的详细版本见 `docs/01_运行与复现.md`。

## 3. 接收方优先阅读

| 文件 | 用途 |
| --- | --- |
| `docs/01_运行与复现.md` | 运行、构建、重新生成图片和 3D 图层 |
| `docs/02_源码导读与数据协议.md` | 模块职责、数据结构、坐标转换、点击判定、游戏状态 |
| `docs/03_验收与边界.md` | 应复现的功能、验收入口和实现边界 |
| `docs/04_交付验证记录.md` | 本次从交付目录实际执行的验证结果 |
| `evidence/cabinet.png` | 3D 默认视角参考 |
| `evidence/orbit-right.png` | 3D 斜视角参考 |
| `VERIFICATION.md` | 本次模板收录的构建、浏览器和预览媒体验收 |

## 4. 目录说明

```text
珍奇柜3D_源码交付_v1.0/
├── README.md                   交付入口
├── index.html                  3D 游戏页面
├── classic.html                原平面版本
├── package.json                Node 依赖、构建和运行命令
├── package-lock.json           锁定 Three.js / esbuild 版本
├── requirements.txt            素材生成所需 Python 依赖
├── THIRD_PARTY.md              图像来源和 Three.js 许可
├── assets/
│   ├── room3d.js               可编辑的 Three.js 源码
│   ├── gallery.js              可编辑的游戏逻辑源码
│   ├── gallery.css             可编辑的界面样式
│   ├── riddles.js              四关、八套谜语数据
│   ├── scenes.js               物件、遮罩和博物馆元数据
│   ├── scene3d-data.js         可重新生成的 3D 图层数据
│   ├── room3d.bundle.js        已编译产物，方便直接打开
│   └── *.jpg                  四张原场景图
├── tools/
│   ├── cut/*.png              素材生成的输入：藏品透明抠图
│   ├── meta.json              藏品基础元数据
│   ├── tapestry_122570.jpg    宴会场景挂毯素材
│   ├── compose.py             原场景图和命中遮罩生成脚本
│   ├── prepare_3d.py          3D 分层纹理生成脚本
│   ├── check-project.cjs      无第三方依赖的结构/资源校验
│   ├── verify-browser.js      八套谜语浏览器回归脚本
│   └── verify-interactions.py 浏览器交互验收脚本
├── docs/                      复现说明、数据协议、设计说明
└── evidence/                  最终截图与测试记录
```

## 5. 技术形式

页面采用 **HTML / CSS / 原生 JavaScript + Three.js**，无后端。
柜体、隔板、底座是三维几何；藏品是带透明通道的 **2.5D 照片分层**。
该结构用于复现当前已确认的游戏画面和交互。

编辑 `assets/room3d.js` 后运行 `npm run build`；不要把压缩后的
`assets/room3d.bundle.js` 当作主要维护入口。

## 6. 修改入口速查

- 改页面结构：`index.html`
- 改字体、颜色、间距、手机布局：`assets/gallery.css`
- 改找物、提示、计时、通关、存档：`assets/gallery.js`
- 改柜体、灯光、镜头、旋转、点击射线：`assets/room3d.js`
- 改谜语和目标：`assets/riddles.js`
- 改藏品摆放、场景素材：`tools/compose.py`，随后重新生成两类场景数据

交付包不附带 `node_modules` 或 Python 虚拟环境，依赖通过锁定文件安装。

## 7. Studio 模板预览素材

- `preview/cover.png`：实际页面录屏第 0.5 秒提取的独立 PNG，1280×800。
- `preview/video.mp4`：同版本实际浏览器录屏，1280×800、30 fps、18.7 秒、H.264、无音轨、faststart。展示柜体转动、正面观察、线索提示、发现卡片和四间陈列室。
- 录制日期：2026-12-01。使用独立 `?qa=...` 存档，从默认珍奇柜开始；录屏经 ffmpeg 编码为 H.264/yuv420p 并启用 `+faststart`，没有拼接静态截图替代录屏。
- 预览素材仅用于画廊，运行页面不依赖 `preview/`。所有运行路径相对本模板，支持仓库子目录部署。

根 `catalog.json` 是唯一登记来源。本次提交 MR；合并后由目标 Studio 环境负责人选择包含源码、清单、媒体的同一已合并完整 SHA，更新 `STUDIO_TEMPLATE_REF` 并完成画廊验收。目标环境与负责人待 MR 审核时确认。

## 8. 已知限制与许可

- 3D 页面需要现代浏览器和 WebGL；`classic.html` 为独立平面版入口，不是自动降级。
- 藏品是 2.5D 透明照片分层，不是完整三维扫描；尺寸为构图比例，用户相机范围在正面附近。
- 手机布局经过 Chromium 390px 视口验证，未做实体触屏设备或全浏览器性能认证；使用系统字体，各系统字形可能不同。
- 原始素材重建脚本需 Python 依赖（见 `requirements.txt`）；浏览和 Node 构建不需要这些 Python 图像库。
- 应用代码未声明整体开源许可；本次收录不另行授予许可。博物馆图像标注为 Cleveland Museum of Art Open Access / CC0，作品来源保留在数据、发现卡片与藏品档案中。
- Three.js 0.170.0 为 MIT，完整许可见 `THIRD_PARTY.md`；构建工具 esbuild 0.25.11 为 MIT。素材生成工具依赖另见 `requirements.txt`。
- 原交付包的历史设计/复现说明保留于 `docs/`；本次仓库版本以 Git 提交与 `VERIFICATION.md` 为验收依据。
