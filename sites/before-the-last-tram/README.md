# 末班车之前 · Before the Last Tram

- 提交编号：`04`
- 领域：游戏与玩具 / 城市与日常
- 主题簇：E 游戏与玩具、E 城市与日常
- 类型：Three.js 像素微缩场景 / 游戏式交互 Demo
- 创建日期：2026-11-29

## 入口与运行方式

仓库入口为 `index.html`，`04.html` 是内容相同的作品编号入口。两者均为自包含单文件，双击即可运行，不需要安装依赖、启动服务器或联网。

也可以从仓库根目录启动静态服务：

```bash
python -m http.server 8000
```

然后打开：

```text
http://localhost:8000/sites/before-the-last-tram/
```

如果浏览器限制 `file://` 页面的本地存储，奖励进度可能无法跨刷新保存，但核心玩法不受影响。

## 操作说明

### 桌面

- 鼠标拖拽：旋转视角。
- 滚轮：缩放。
- 点击场景模型：触发对应奖励或设施交互。
- 底部四按钮：道岔、拉铃、车门、发车。
- 左上角按钮：声音、机位复位、全奖励测试、时间与季节测试。

### 手机

- 单指拖动：旋转视角。
- 双指捏合：缩放。
- 轻触场景模型或底部按钮：交互。

### 核心玩法

1. 用道岔选择 1 号或 2 号站台，并确认顶部“下一班”站台与选择一致。
2. 点击拉铃呼叫列车。
3. 列车停靠后打开车门，获得对应站台的下一个奖励。
4. 关闭车门后发车；每获得两个奖励，季节推进到下一季。
5. 点击已解锁奖励可触发特征动画，例如喷泉升高、花朵生长、车辆开门、小狗跑圈等。

初始场景固定为冬季雪夜。奖励按 1 号站台 `1→8`、2 号站台 `1→8` 的顺序解锁。左上角星形按钮可进入全奖励测试模式；时钟按钮可调整季节、时间并暂停时间。

## 文件列表

```text
04/
├── index.html                # 仓库入口，自包含单文件 Demo
├── 04.html                   # 作品编号入口，与 index.html 内容相同
├── 04.md                     # 最终版 Prompt
├── thumbs/04.jpg             # 真实渲染缩略图
├── preview.mp4               # 交互预览，1280×720，H.264
├── preview/
│   ├── cover.png             # 画廊独立封面，1280×720
│   └── video.mp4             # 画廊预览视频，与 preview.mp4 内容相同
├── prompt-meta.json          # 复现参数
├── manifest.json             # 编号、标题、领域、主题等元数据
├── README.md
├── assets/
│   └── THREE-LICENSE.txt    # Three.js MIT 授权
└── skills/
    ├── README.md
    ├── LICENSE               # threejs-reference-diorama MIT 授权
    └── threejs-reference-diorama/
        ├── SKILL.md
        └── references/
            ├── acceptance.md
            ├── motion-and-devices.md
            ├── reference-to-scene.md
            └── rendering.md
```

## 技术与素材

- 原生 HTML / CSS / JavaScript。
- Three.js `0.160.1` 已内联，授权文件见 `assets/THREE-LICENSE.txt`。
- 场景、模型、UI、粒子、纹理与声音均由代码程序化生成。
- 使用系统字体，不引用在线字体、图片、音频或后端服务。
- 不采集用户数据；仅使用浏览器 `localStorage` 保存奖励进度。
- 使用实例化植被、固定容量粒子池、正交相机和移动端画质降级控制性能。
- 未使用外部图片、音频、视频、模型或数据集。

## Skills 与授权

- 实际使用技能：`threejs-reference-diorama`
- 来源：https://github.com/annac777/xi4u
- 许可证：MIT License
- 本地副本：`skills/threejs-reference-diorama/`
- 许可原文：`skills/LICENSE`

该技能用于记录制作流程，不是 `index.html` 或 `04.html` 的运行依赖；单文件 Demo 不加载这些文档。技能包未包含外部参考图、账号、凭证或私有路径。

## 画廊预览素材

- `preview/cover.png`：1280×720 独立 PNG 封面，由真实渲染缩略图复制。
- `preview/video.mp4`：1280×720、H.264、无音轨、约 24.2 秒、faststart，与 `preview.mp4` 内容相同。
- 预览素材仅用于画廊展示，不作为运行时依赖。

## 验收结果

| 项目 | 结果 |
| --- | --- |
| 控制台错误 / 页面异常 | `0` |
| 失败请求 / HTTP 错误 | `0` |
| 桌面布局 | 无溢出，四个核心按钮居中 |
| 手机竖屏 `390×844` | 无溢出，触控道岔有效 |
| 手机横屏 `844×390` | 无溢出，触控拉铃有效 |
| 单文件体积 | `1,023,719` 字节，低于 3MB |
| 仓库入口 | `index.html` 与 `04.html` 内容完全一致 |
| Catalog 校验 | 退出码 `0`，`3 scenes, 3 templates, 0 warning(s)` |
| 浏览器验收 | 改名前的 `file://` 与静态子路径共 99 项检查全部通过 |
| 外部资源引用 | 无外部脚本、样式、图片或字体 |
| 预览视频 | H.264、无音轨、`24.2s`、`1280×720`、faststart |
| 画廊封面 | 真实 PNG、`1280×720`、约 `895 KB` |

### 兼容性说明

当前环境实测 Microsoft Edge。Chrome、Safari 和实体手机未在本环境中测试；兼容目标为 Chrome、Edge、Safari 最近两个大版本及手机触控。性能数据来自 Edge 默认图形后端，软件渲染环境的帧率不代表真实 GPU 或真机表现。


## 本次提交接入记录

- 审核记录：`reczz28gETxuWugx`。
- 来源压缩包、SHA-256 与接入处理见 `submission-provenance.json`。
- 仓库入口：`sites/before-the-last-tram/index.html`；从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/before-the-last-tram/`。
- 新增可编辑拆分入口 `source.html`，引用同目录 `css/`、`js/` 与原有素材；原 `index.html` 继续作为画廊入口。
- 画廊素材为 `preview/cover.png` 与 `preview/video.mp4`；视频来自交付包的真实录制，静音并启用 faststart。
- 本次检查记录见 `SUBMISSION_VERIFICATION.md`。原交付文档中的既往测试结果属于作者记录；本次验证范围单独列明。
- 原有作者声明与第三方许可保留；本次不另行授予整体源码许可证。
- MR 合并后，由目标 Studio 环境负责人使用包含源码、清单与素材的同一已合并完整 SHA 配置 `STUDIO_TEMPLATE_REF`，再进行环境验收。
