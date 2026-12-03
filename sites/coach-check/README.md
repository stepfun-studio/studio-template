# CoachCheck · 教练，你什么成分？ Coach Check

中文足球教练风格情境测试。玩家通过 12 道不需要足球知识的幽默情境题，在四个连续维度上形成执教偏好，匹配六位知名教练的风格原型，解锁人物卡、查看真实历史事件，并导出 1080 × 1440 PNG 卡片。

## 文件结构

```text
CoachCheck/
├── assets/
│   └── Touchline_Coach_Cards_SVG_PNG.zip
├── css/
│   └── style.css
├── js/
│   └── app.js
├── preview/
│   ├── 01_intro.png
│   ├── 02_quiz.png
│   ├── 03_selected.png
│   ├── 04_reveal.png
│   ├── 05_result.png
│   ├── 06_archive.png
│   └── contact-sheet.jpg
├── thumbs/
│   └── CoachCheck.jpg
├── CoachCheck.html          # 自包含单文件作品，双击即可运行
├── CoachCheck.md            # 最终版 Prompt（多轮需求合并版）
├── README.md
├── index.html               # 源码版入口，引用 css/ 与 js/
├── manifest.json            # 作品元数据
├── preview.mp4              # 交互预览视频
└── prompt-meta.json         # Prompt 与素材元数据
```

## 运行方式

### 直接运行

双击 `CoachCheck.html` 即可运行。该文件内联全部 CSS、JavaScript 与 SVG，不依赖同目录资源。

### 源码版

双击 `index.html` 也可运行；请保持 `css/`、`js/` 与 `index.html` 的相对位置不变。若浏览器限制本地资源加载，可在本目录启动静态服务器：

```bash
python3 -m http.server 8080
```

然后访问 `http://localhost:8080/`。

两种版本均无需 npm、构建工具、后端、API Key 或数据库。页面会尝试加载 Google Fonts 的 Barlow Condensed 与 Noto Sans SC；网络不可用或字体加载失败时自动回退系统字体，不影响答题、评分、肖像、动画和 PNG 导出。

## 交互说明

1. 首页点击“进更衣室”开始 12 道情境题。
2. 每题四个选项，选择后出现选中边框、标记与情境插画反馈。
3. 点击“下一题”确认，不会自动跳题；可随时返回修改答案。
4. 完成后播放可跳过的教练卡揭晓动画，进入结果页。
5. 结果页展示主结果、次结果、真实答案证据、四条双向偏好刻度、历史事件与来源。
6. “保存我的教练卡”通过 Canvas 生成 1080 × 1440 PNG，可下载；移动端可长按保存，支持时调用系统分享。
7. 右上角“教练档案”进入独立子页面，查看六位教练的故事与来源；子页面提供“返回首页”按钮。
8. 答题进度使用 `localStorage` 自动保存；再次打开时可选择“继续上次”或“重新开始”。

## 技术与实现

- 自包含版：`CoachCheck.html`。
- 源码版：`index.html` + `css/style.css` + `js/app.js`。
- 原生 JavaScript 管理答案、视图与确定评分。
- 四个维度：组织方式 S、路线选择 P、表达方式 E、决策方式 A。
- 六位教练使用固定原型坐标，通过欧氏距离匹配；不使用随机结果。
- 结果解释引用用户当前真实选择。
- 人物肖像来自随包教练卡 SVG，已内联进 HTML，不依赖外部图片加载。
- PNG 导出使用 Canvas、同源 Blob SVG 与确定性纸纹点。
- 支持 `prefers-reduced-motion`、键盘焦点、单选语义与移动端安全区。

## 素材与授权

### 教练卡素材

- 文件：`assets/Touchline_Coach_Cards_SVG_PNG.zip`
- 来源：作者使用 GPT 生成。
- 授权：作者确认允许随本交付包公开分发。
- 内容：六位教练的 SVG / PNG 风格化肖像、manifest、生成提示词与参考页面。
- 说明：肖像为风格化插画，不是照片复刻；真实人物参考链接仅用于形象观察与来源记录。

### 字体

- Barlow Condensed：Google Fonts，SIL Open Font License。
- Noto Sans SC：Google Fonts，SIL Open Font License。
- 字体未打包进交付包，仅作为可选网络增强；离线时使用系统字体回退。

### 新闻与历史来源

作品内内置 UEFA、皇家马德里官网与英超官网的公开报道链接。事实摘要与设计解读分开呈现，比赛结果不作为人格或评分算法的证明。

## Demo 提交表单提醒

- 是否使用 Skills：**否**（按交付方要求不记录制作过程中读取的交付辅助 Skill）。
- 是否使用外部素材：**是**。
- 备注建议：`教练卡素材由作者使用 GPT 生成，允许随交付包公开分发；原文件已附于 assets/。`

## 作者

彭荃艺


## 本次提交接入记录

- 制作人：彭荃艺；审核记录：`reczz28gFOceR0wC`。
- 来源压缩包、SHA-256 与接入处理见 `submission-provenance.json`。
- 仓库入口：`sites/coach-check/index.html`；从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/coach-check/`。
- 画廊素材为 `preview/cover.png` 与 `preview/video.mp4`；视频来自交付包的真实录制，静音并启用 faststart。
- 本次检查记录见 `SUBMISSION_VERIFICATION.md`。原交付文档中的既往测试结果属于作者记录；本次验证范围单独列明。
- 原有作者声明与第三方许可保留；本次不另行授予整体源码许可证。
- MR 合并后，由目标 Studio 环境负责人使用包含源码、清单与素材的同一已合并完整 SHA 配置 `STUDIO_TEMPLATE_REF`，再进行环境验收。
