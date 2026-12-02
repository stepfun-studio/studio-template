# 08 · 生成式宇宙艺术画布 / Generative Cosmic Art Canvas

自包含单文件交互式 3D 宇宙生成器。双击 `08.html` 或 `index.html` 即可在浏览器中运行，无需安装、无需服务器、无需网络。

## 文件说明

- `index.html`：画廊源码入口，内容与 `08.html` 相同。
- `08.html`：完整自包含作品，原生 HTML / CSS / JavaScript，全部逻辑与资源内联。
- `08.md`：最终版 Prompt，已汇总多轮需求。
- `thumbs/08.jpg`：作品卡片缩略图。
- `preview.mp4`：14 秒、16:9、1280×720 交互预览。
- `preview/cover.png`：独立 PNG 封面。
- `preview/video.mp4`：H.264、无音轨、faststart 画廊预览视频。
- `prompt-meta.json`：模型、版本、迭代轮次、生成日期与复现参数。
- `manifest.json`：作品编号、标题、领域、主题簇、交互类型、简介与关键词。
- `VALIDATION.md`：仓库校验、媒体补验与源码检查记录。
- `assets/`：预览视频中使用的原创图片与 3D 源素材。
- `skills/`：说明本次制作未使用额外 Session Skills。

## 运行方式

1. 双击 `08.html` 或 `index.html`。
2. 推荐使用最新版 Chrome、Edge 或 Safari。
3. 点击顶部 **SOUND / 声音** 按钮开启生成式音效。浏览器要求用户主动交互后才能播放音频。
4. 手机端可通过底部抽屉打开控制面板，并直接触控拖动、缩放宇宙。

## 核心交互

- **初始场景**：默认展示多彩、自然的 Volumetric Nebula。
- **程序化宇宙**：18 种结构算法，包括螺旋星系、宇宙生命树、晶体晶格、智慧星群等。
- **图片上传**：点击 **UPLOAD / 上传**，选择“上传图片”。支持 JPG、PNG、WEBP，最高 200,000 粒子。
- **3D 上传**：点击 **UPLOAD / 上传**，选择“上传 3D 模型”。支持 OBJ、STL、PLY、GLB、GLTF。
- **星星圆盘**：拖动右下角发光星星可旋转视角，单击可切换自动旋转。
- **穿梭模式**：点击 **ENTER UNIVERSE** 进入星团内部穿梭。
- **星团文件**：点击 **CLUSTER** 保存 `.cosmos` 文件；在控制面板点击 **LOAD CLUSTER** 重新加载。
- **PNG 导出**：点击 **PNG** 保存当前画面。
- **语言切换**：顶部按钮切换中英文，并记住选择。

## 复现参数

- 模型：`step-5-ga-alpha-c-261120`
- 提供方：DeepSeek Harness
- 采样温度：运行时未暴露，记为 `null`
- 模型采样 seed：运行时未暴露，记为 `null`
- 作品默认种子：`COSMOS-7X2A`
- 迭代轮次：6
- 生成日期：2026-11-29（Asia/Shanghai）
- 桌面默认粒子数：90,000
- 移动端默认粒子数：40,000
- 最大粒子数：200,000

## 素材与授权

- 作品中的宇宙、粒子、图标、音频与音效均由代码实时生成。
- 未使用第三方图片、字体、音频、3D 模型或在线服务。
- `assets/nebula.png` 与 `assets/cluster.obj` 为本次制作时程序化生成的预览源素材，仅用于展示图片与 3D 上传效果，按 CC0 提供。
- 未使用额外 Session Skills。

## 隐私

所有图片、3D 模型与音频均在浏览器本地处理，不会上传到服务器。

## 兼容性

- Chrome、Edge、Safari 最近两个大版本。
- 支持手机触控与响应式布局。
- 尊重系统“减少动态效果”设置。

## 演示边界与已知限制

- 这是浏览器端生成艺术工具，不连接账户、云端存储或在线模型服务。
- 用户上传的图片与 3D 模型仅在当前浏览器内处理。
- `.cosmos` 星团文件保存在用户本地。
- 预览视频为静音交互录制；实时音效需在作品内手动开启。


## 本次提交接入记录

- 制作人：查娜；审核记录：`reczz28fDwjSN39Q`。
- 来源压缩包、SHA-256 与接入处理见 `submission-provenance.json`。
- 仓库入口：`sites/08/index.html`；从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/08/`。
- 画廊素材为 `preview/cover.png` 与 `preview/video.mp4`；视频来自交付包的真实录制，静音并启用 faststart。
- 本次检查记录见 `SUBMISSION_VERIFICATION.md`。原交付文档中的既往测试结果属于作者记录；本次验证范围单独列明。
- 原有作者声明与第三方许可保留；本次不另行授予整体源码许可证。
- MR 合并后，由目标 Studio 环境负责人使用包含源码、清单与素材的同一已合并完整 SHA 配置 `STUDIO_TEMPLATE_REF`，再进行环境验收。
