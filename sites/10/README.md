# 10｜汉字的前世今生

## 运行

直接双击 `index.html`，使用新版 Chrome、Edge、Safari 或 Firefox 打开。无需服务器、构建步骤、安装依赖或联网。

首次打开会在本地解压内嵌字库，需要浏览器支持 `DecompressionStream('gzip')`。页面不请求 CDN、在线字体、图片、字典 API 或语音服务。

## 交互

- 输入或搜索单个汉字，切换主视觉、档案、结构、拆解、历史与艺术模块。
- 搜索支持汉字、无声调拼音、部首、释义与简体／繁体别名，每次显示前 120 条。
- 「拆解汉字」支持结构／笔画视图、0–100% 分离、拖拽、旋转、缩放、隔离与结构树。
- 字体演化使用单阶段时间轴，可点击或按左右方向键切换。
- 文字再创造支持多种艺术模式、参数调节与本地 PNG 导出。
- 首页「Meaning」显示英文释义；「朗读」调用系统中文语音，再次点击停止，切字自动停止。

## 数据与实现

- 初始字：**山**。
- 内嵌汉字：**10,203 个**。
- 其中 Make Me a Hanzi 原始覆盖 9,565 个汉字，另有 638 个 Unicode 兼容汉字通过 NFKC 映射复用规范字形数据。
- 精选 18 字保留完整笔画轮廓、文化释义与 73 个可追溯历史矢量字形。
- 其余 9,547 字为控制单文件体积，使用 8-bit 量化的真实笔画中心轨迹绘制紧凑矢量；部件映射仍来自 Make Me a Hanzi IDS / matches。
- 439 个源数据含未知部件或映射不完整的字保留全字回退，不猜测部件。
- 所有历史字形保留 `source`、`fileName`、`credit`、`license`、`stageName` 元数据。

## 素材授权

### Make Me a Hanzi

- 来源：https://github.com/skishore/makemeahanzi
- 数据：`graphics.txt`、`dictionary.txt`
- 许可：Arphic Public License，全文见 `assets/makemeahanzi/ARPHICPL.TXT`。
- `dictionary.txt` 原文件已随包提供。
- 完整 `graphics.txt` 为 30,778,076 bytes，受作品总资源 10 MB 限制未随包附带；`assets/makemeahanzi/SOURCES.md` 提供 URL、SHA-256、字节数与原始格式样本，派生数据已内嵌在 `index.html`。

### 历史字形

- Wikimedia Commons：甲骨文、金文、小篆、隶书等公开矢量资料。
- GlyphWiki：部分楷书矢量资料。
- 73 个原始 SVG 位于 `assets/historical-svg/`，逐文件来源与许可见 `assets/historical-svg/SOURCES.md`。
- 许可按文件分别为 Public domain、CC BY-SA 3.0 或 GlyphWiki 公共领域声明。

### Skills

本作品未调用 Harness Skill Catalog 中的 Skills，详见 `skills/README.md`。

## 文件

- `index.html`：自包含作品。
- `10.md`：最终版 Prompt。
- `thumbs/10.jpg`：16:9 缩略图。
- `preview/video.mp4`：11.78 秒、1280×720、16:9 静音 H.264 交互预览，已启用 faststart。
- `preview/cover.png`：1280×720、16:9 的独立 PNG 封面。
- `prompt-meta.json`：模型与生成参数。
- `manifest.json`：作品信息。
- `assets/`：外部数据、SVG、许可与来源清单。

## 已知限制

- 英文释义来自精选对译或 dictionary，不等于完整界面翻译；较长文化释义仍以中文为主。
- 语音依赖系统中文语音，部分设备可能没有可用中文音色。
- 历史字形是公开矢量参考形态，不是出土拓片。
- 兼容汉字复用规范字形数据，不构成独立古文字考据结论。
- 现代阶段依赖设备本地字体，不同系统字面可能略有差异。

## QA

- JavaScript 语法与 JSON 校验通过。
- 10,203 套笔画／中心轨迹与部件索引完整性校验通过。
- 浏览器无未捕获异常、无控制台错误、无外部网络请求。
- 9 种桌面与手机视口通过响应式测试，无横向溢出或主视觉裁切。
