# Stall Street｜果市有风险

一件用复古水果集市解释“做多、做空、观望、收益与风险”的离线互动作品。

## 运行

1. 双击 `index.html` 即可运行；`stallstreet.html` 是同内容交付副本。
2. 作品为自包含单文件 HTML，CSS、JavaScript、SVG、字体与 WebP 插画均已内嵌。
3. 支持 `file://` 双击打开与静态网页托管。
4. 断网可玩，无 CDN、无外部接口、无远程图片，无需安装依赖或启动服务器。

## 画廊预览素材

- `preview/cover.png`：1280×720 独立封面。
- `preview/video.mp4`：7.9 秒 H.264 静音交互预览，16:9，faststart。
- 本作品已登记在根目录 `catalog.json` 的 `sites/stallstreet/` 条目中。

## 交互说明

- **苹果摊·做多**：点击或拖动苹果进入篮子 → 确认买入 → 进入下一天 → 选择卖出或继续等待 → 查看盈亏与知识卡。
- **橙子摊·做空**：选择借入数量 → 借入 → 卖出 → 进入下一天 → 买回 → 归还 → 查看锁定款、欠货和最终盈亏。
- **知识图鉴**：完成两摊后获得做多与做空邮票知识卡，可原地翻面阅读。
- **今日判断**：三轮独立挑战，每轮从 `$100` 开始；可选择苹果或橙子、做多或做空，也可观望。
- **本地存档**：教学完成状态、知识卡和挑战进度保存在浏览器本地。
- **移动端**：支持手机与桌面，交易控件位于场景下方。

## 交付包结构

```text
stallstreet/
├── stallstreet.html
├── stallstreet.md
├── thumbs/
│   └── stallstreet.jpg
├── preview.mp4
├── index.html
├── preview/
│   ├── cover.png
│   └── video.mp4
├── prompt-meta.json
├── manifest.json
├── README.md
└── assets/
    ├── source-packages/
    ├── v2-source/
    ├── source-sheets/
    ├── generated/
    ├── embedded/
    ├── fonts/
    ├── licenses/
    ├── font-manifest.json
    └── README.md
```

## Skills 与外部素材

- **是否使用 Skills**：否。
- **是否使用外部素材**：是。
- **图片素材**：作者声明来源为 GPT 生成。交付包附有 V2 透明分层 PNG 原始素材、原始拼板源文件，以及 HTML 实际内嵌的 WebP 派生文件。
- **字体**：Fraunces 与 DM Sans 采用 SIL Open Font License 1.1，Special Elite 采用 Apache License 2.0；许可证位于 `assets/licenses/`。
- **素材明细与来源说明**：见 `assets/README.md`。

### Demo 提交表单提醒

- 请如实勾选 **“是否使用 Skills”**：否。
- 请如实勾选 **“是否使用外部素材”**：是。
- 建议在表单备注中写明：**“图片素材由 GPT 生成，来源声明见 assets/README.md；字体为 Fraunces、DM Sans（SIL OFL 1.1）与 Special Elite（Apache 2.0），许可证随包附带。”**

## 复现信息

- 模型：`step-5-ga-alpha-c-261120`
- 迭代轮次：20
- 生成日期：2026-11-28
- 温度：未记录
- seed：未记录

详细参数见 `prompt-meta.json`，最终版 Prompt 见 `stallstreet.md`。

## 授权与隐私

- 交付包只包含本作品运行与复现所需文件。
- 不包含密钥、账号信息、个人隐私或桌面杂物。
- 外部素材的具体来源与授权说明见 `assets/README.md`。


## 本次提交接入记录

- 制作人：彭荃艺；审核记录：`reczz28gHkrbss31`。
- 来源压缩包、SHA-256 与接入处理见 `submission-provenance.json`。
- 仓库入口：`sites/stallstreet/index.html`；从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/stallstreet/`。
- 新增可编辑拆分入口 `source.html`，引用同目录 `css/`、`js/` 与原有素材；原 `index.html` 继续作为画廊入口。
- 画廊素材为 `preview/cover.png` 与 `preview/video.mp4`；视频来自交付包的真实录制，静音并启用 faststart。
- 本次检查记录见 `SUBMISSION_VERIFICATION.md`。原交付文档中的既往测试结果属于作者记录；本次验证范围单独列明。
- 原有作者声明与第三方许可保留；本次不另行授予整体源码许可证。
- MR 合并后，由目标 Studio 环境负责人使用包含源码、清单与素材的同一已合并完整 SHA 配置 `STUDIO_TEMPLATE_REF`，再进行环境验收。
