# 海平面以下 Below Sea Level

## 运行方式

### 单文件版

直接双击 `belowsealevel.html` 即可运行。作品为自包含单文件，Three.js、Papercraft 组件、样式、脚本、程序化纸纹与交互逻辑均已内联，无需安装依赖、构建或启动服务器，也不需要联网。

### 源码版

双击 `index.html` 即可运行源码入口。页面会加载：

- `css/style.css`
- `js/app.js`

源码版同样无需安装依赖或启动服务器。`js/app.js` 是格式化后的完整运行源码，包含 Three.js、Papercraft 组件和作品交互逻辑。

建议使用最新版 Chrome、Edge、Safari 或 Firefox，并启用 WebGL。

## 交互说明

### 三任务引导

1. **为什么不会被淹？** 点击堤坝，镜头轻轻靠近，橙色参照线显示外河水面高于村庄地面。
2. **雨落进来了** 点击纸云触发有限时长的教学降雨；沟渠水位上升后，点击风车旁的橙色操作柄接合传动，观察低位水下降、高位蓄水区上升。
3. **把水送回河流** 外河水位较高时，闸门会解释防倒灌保护；待外河下降后，向上拖动闸门把手，观察蓄水排入河流并完成体验。

### 自由观察

完成三任务后可进入自由观察：

- 点击纸云：在水位允许时开始一场短雨；水位偏高时会拒绝继续降雨。
- 点击风车或泵站：在低位有水、高位未满时提水；条件不允许时会立即解释原因。
- 点击或拖动闸门：根据内外水位差开启、关闭或自动防倒灌。
- 点击建筑、植物、堤坝、纸云、风车、闸门和泵站：触发符合纸模类型的轻微回弹、摆动或翻动。
- 拖动空白区域：在小范围内转动视角；右上角按钮可复位。
- 右上角可切换声音；声音只在首次操作后启用。

界面底部会显示动态“观察笔记”，用通俗文字说明当前水位、设施状态、因果关系和下一步建议。

## 技术与素材

- **渲染**：Three.js r187，固定约 26° 垂直视场角、45° 俯视，受限小幅转动。
- **纸艺组件**：`xikhar/papercraft`，使用其 `createHarness`、`makeCard`、`boxFold`、`prismFold`、`layeredCard`、`hinge`、`PaperPost` 与 `PaperSound` 等真实接口。
- **图形**：建筑、植物、风车、堤坝、水面、纸纹和界面均由代码程序化生成，没有外部图片。
- **声音**：Web Audio 程序化纸张音效，没有外部音频。
- **数据**：水位、面积、流量与时间为教学模拟参数，不对应具体地点的实测数据。

## Skills 与授权

作品制作使用了外部 Skill **Papercraft**：

- 名称：Papercraft
- 作者：xikhar
- 来源：https://github.com/xikhar/papercraft
- 授权：MIT License
- 处理方式：经确认，不复制完整 Skill 文件到交付包，仅在 `skills/README.md` 与本文件记录名称、来源和授权。

Three.js 同样为 MIT License，并已作为运行代码内联在 `belowsealevel.html` 与 `js/app.js` 中。

完整运行依赖许可证随仓库提供：`licenses/three-LICENSE.txt`（Three.js r187）与 `licenses/papercraft-LICENSE.txt`（Papercraft）。原文分别来自 https://github.com/mrdoob/three.js/blob/r187/LICENSE 与 https://github.com/xikhar/papercraft/blob/main/LICENSE 。

## 外部素材

本项目未使用外部图片、音频、视频或第三方数据素材。`assets/README.md` 用于说明这一情况。

## Demo 提交表单提醒

- **是否使用 Skills**：是（Papercraft）。
- **是否使用外部素材**：否（无外部图片、音频、视频或数据；程序化生成内容不计为外部素材）。
- 如平台将开源依赖也视为需要备注，可在备注中写明：Papercraft — https://github.com/xikhar/papercraft — MIT License；Three.js — MIT License。

## 文件结构

```text
delivery/
├── belowsealevel.html      # 自包含单文件版
├── belowsealevel.md        # 合并后的最终版 Prompt
├── index.html              # 源码入口
├── manifest.json           # 作品信息
├── prompt-meta.json        # Prompt 元数据
├── README.md
├── preview.mp4             # 交互预览视频
├── css/
│   ├── style.css
│   └── README.md
├── js/
│   ├── app.js
│   └── README.md
├── preview/
│   ├── unfolding.jpg
│   ├── settled.jpg
│   ├── pumping.jpg
│   ├── draining.jpg
│   ├── poster.jpg
│   └── README.md
├── thumbs/
│   └── belowsealevel.jpg
├── skills/
│   └── README.md
└── assets/
    └── README.md
```


## 本次提交接入记录

- 制作人：彭荃艺；审核记录：`reczz28gFVnNpRLB`。
- 来源压缩包、SHA-256 与接入处理见 `submission-provenance.json`。
- 仓库入口：`sites/below-sea-level/index.html`；从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/below-sea-level/`。
- 画廊素材为 `preview/cover.png` 与 `preview/video.mp4`；视频来自交付包的真实录制，静音并启用 faststart。
- PNG 封面从交付视频第 2.5 秒提取，并等比例缩至 1024×576，使文件保持在仓库建议的 1 MiB 内；没有拉伸画面。
- 本次检查记录见 `SUBMISSION_VERIFICATION.md`。原交付文档中的既往测试结果属于作者记录；本次验证范围单独列明。
- 原有作者声明与第三方许可保留；本次不另行授予整体源码许可证。
- MR 合并后，由目标 Studio 环境负责人使用包含源码、清单与素材的同一已合并完整 SHA 配置 `STUDIO_TEMPLATE_REF`，再进行环境验收。
