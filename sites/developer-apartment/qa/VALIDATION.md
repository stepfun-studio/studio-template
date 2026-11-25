# Developer Apartment · 提交验收

## 2026-11-25 第二次更新：页内原地切换语言、水印只留标志

### 起因

- 上一版（!27）把英文版放在 `en/` 目录、靠链接跳转切换，中英文是两个网址，测试环境反馈切中文失败。改为与 rainy-corner 等双语模板一致：中英文同一个网址，页内切换，地址栏不变。
- 拍照 / 录像水印按反馈去掉文字，只保留悬浮的 StepFun 标志。

### 变更范围

- 新增 `src/lang-boot.js`；`build.mjs` 把中英两份完整页面以 JSON（`<` 全部转义）装进同一个 `index.html` / `attic.html`，启动时按 `?lang=en|zh-CN` → localStorage `apt-language` → 中文 选一份写入。切换时作废旧页面的 rAF / 计时器、释放 WebGL 上下文，再写入另一份，不跳转、不刷新、不改地址栏；当前房间 / 顶楼布置经 `window.__aptResume` 交给新页面。
- 删除 `en/index.html`、`en/attic.html` 及其 `.gitattributes` 条目。Three.js 许可在入口顶部明文一份，中英两份页面内各一份。
- `src/main.js`、`src/template.html`：语言按钮由链接改为 `<button>`，带当前房间 / 顶楼布置调用切换。
- `src/capture.js`：水印只画深色磨砂胶囊 + 白色 StepFun 标志（保留落影、模糊与高光），删除分隔线和两行文字；`en.mjs` 同步删掉对应翻译条目。
- 根 `THIRD_PARTY_NOTICES.md` 改一句（四个入口 → 两个入口）；`catalog.json`、画廊媒体未改。

### 命令

```sh
npm run build                      # index.html / attic.html 各约 2400 KB（中文 1171 + EN 1151）；连续两次构建 SHA-256 一致
node --check build.mjs && node --check en.mjs
for f in src/*.js; do node --check "$f" || exit; done
python3 scripts/validate-catalog.py
git diff --check
```

以上退出码均为 0。

### 浏览器检查

Chrome 158，agent-browser；仓库根目录 `python3 -m http.server` 子目录访问及 `file://`。

| 检查 | 结果 |
| --- | --- |
| 同一网址 | 打开 `/sites/developer-apartment/`、点进 501 后点 EN：页面内标记变量保留（未跳转、未刷新），`lang="en"`，仍在 501，地址栏仍是 `/sites/developer-apartment/`；再点「中文」回到中文，地址不变、仍在 501。 |
| 指定语言 | `?lang=en` 直接打开英文（可选参数）；页内切中文后地址栏不变。`attic.html` 切换前后地址同样不变。 |
| 记住选择 | 切到 EN 后刷新仍为 EN（localStorage `apt-language`）。 |
| 顶楼布置跟随 | 主页面顶楼摆 6 件后来回切换，布置保留；独立 `attic.html` 双向切换同样保留。 |
| 资源释放 | 切换后旧 WebGL 上下文 `isContextLost()` 为 true，canvas 数恒为 4；无「Multiple instances of Three.js」警告。连续切换 12 次，强制 GC 后堆内存 83 → 87 MB，帧率 36 → 34 fps。 |
| 页面异常 | 以上过程 agent-browser `errors` 为空。 |

水印：[浅色顶楼 / 深色 201 第一人称](./watermark.jpg)，均由页面拍照按钮实际下载的成片裁出。

已知限制：旧地址 `en/index.html`、`en/attic.html` 不再存在。主页面与独立顶楼之间的「单独打开这间 / 返回整栋楼」仍是 `index.html` ⇄ `attic.html` 的文件跳转，若测试环境只托管单一入口，这两条链接需另行确认。

---

## 2026-11-25 更新：中英文切换

### 变更范围

- `src/` 同步为提交者当前工作目录版本（45 个文件，逐文件一致）：新增标题区「中文 | EN」语言切换；含此前已在工作目录完成的改动（漫画速写画风、拍照/录像 3:4 成片与 StepFun 标志水印 `stepfun-logo.js`、页脚与顶楼取景调整）。
- 新增 `en.mjs` 翻译表，`build.mjs` 在原中文构建之后用同一份源码生成英文版 `en/index.html`、`en/attic.html`；保留原有 Three.js 许可注释，四个入口各内嵌一份。
- `.gitattributes` 对两个英文生成入口加与中文入口相同的 whitespace 属性。`package.json`、锁文件、`docs/`、画廊媒体未改。
- 根 `catalog.json` 只在本条目的中英文描述末尾补充语言切换，位置、分类、色调与媒体路径不变；根 `README.md`、`THIRD_PARTY_NOTICES.md` 各改一句。

### 命令

```sh
npm run build                      # 生成四个入口；连续两次构建 SHA-256 一致
node --check build.mjs && node --check en.mjs
for f in src/*.js; do node --check "$f" || exit; done
python3 scripts/validate-catalog.py   # catalog.json OK: 6 scenes, 24 templates, 0 warning(s)
git diff --check
```

以上退出码均为 0。

### 浏览器检查

Chrome 158，agent-browser；仓库根目录 `python3 -m http.server` 子目录访问及 `file://` 两种方式。

| 检查 | 结果 |
| --- | --- |
| 中文 → EN | `/sites/developer-apartment/#room=5` 点 EN → `en/index.html#room=5`，`<html lang="en">`，仍在 501。 |
| EN → 中文 | 反向回到 `index.html#room=5`，`lang="zh-CN"`。 |
| 目录地址 | `…/en/`（不带文件名）点「中文」→ `…/index.html`。 |
| 顶楼布置跟随 | 主页面顶楼摆好 6 件后切换，英文页 hash 带同一 `attic=` 布局；独立顶楼 `attic.html` ⇄ `en/attic.html` 同样保留布局。 |
| 英文独立顶楼返回 | 「Back to the whole building」进入 `en/index.html#room=9&attic=…`，不会掉回中文。 |
| 隐藏标注 | 按 H 后按钮与标题一起隐藏（不进录屏画面）。 |
| 页面异常 | 以上过程 agent-browser `errors` 为空。 |

布局截图（真 GPU 渲染）：[桌面：中文全景 / 英文 401 / 中文独立顶楼](./lang-switch-desktop.jpg)、[手机竖屏中英 + 横屏房间 / 独立顶楼](./lang-switch-mobile.jpg)。按钮在竖屏与桌面位于标题区末尾，避开房间模式右上角的拍照胶囊；横屏手机（标题单行）排在标题右侧。

英文版中 101 汉字家具、701《营造法式》题字与图样标注刻意保留中文。画廊封面与预览视频沿用下方 11-24 的实录，未重新录制。

---

## 2026-11-24 首次提交

日期：2026-11-24。目标：模板仓库登记与 MR 审核；本记录不是 Studio 生产发布证明。

## 来源与变更范围

- 当前项目的 `src/` 原样迁入：44 个 JS/HTML 源文件与提交者工作目录逐文件比较一致。
- 保留当前 `index.html`、`attic.html` 的构建方式；发布构建额外内嵌 Three.js 完整许可注释，不改变场景或交互。
- 保留 npm 锁文件、构建脚本和原始叙事脚本；上架 README、依赖许可、画廊素材及本次验收证据随包提交。
- 移除发布包中指向未打包历史原型的 `legacy:build` 脚本；当前场景源码没有改动。

## 构建与仓库检查

在模板目录运行：

```sh
npm ci --no-audit --no-fund
npm run build
node --check build.mjs
for f in src/*.js; do node --check "$f" || exit; done
```

以上退出码均为 0。npm 提示 `esbuild@0.28.2` 的 postinstall 尚未显式批准；平台二进制可选依赖正常安装，实际构建成功，没有更改安装脚本策略。

在仓库根目录运行：

```sh
python3 scripts/validate-catalog.py
git diff --check
```

清单检查退出码 0：`catalog.json OK: 6 scenes, 24 templates, 0 warning(s)`。

两个生成 HTML 内含上游 Three.js 的 GLSL 模板字符串，保留其中的尾随空格和混合缩进；`.gitattributes` 仅对这两个生成产物指定对应 whitespace 属性。应用源码仍按普通文本检查。重新构建后两个入口的 SHA-256 均不变，验证构建确定性。

新条目 `developer-apartment` 位于模板数组首位，使用已有 `games` 分类（显示「3D」）、`sand` 色调和固定 PNG/MP4 路径；既有条目、分类和相对排序保留。没有设置线上 `previewUrl`、逐模板 `repo` 或 `ref`。

## 真实浏览器检查

Chrome 158，agent-browser 经 CDP 连接独立测试浏览器。桌面 1280×900；手机布局模拟 390×844。

| 检查 | 结果 / 证据 |
| --- | --- |
| HTTP 子目录入口和 `file://` 入口 | 均能加载场景；`file://` 加载未产生运行资源请求。 |
| 旋转、缩放、缩放上下限 | 鼠标拖动后相机变化，滚轮缩放生效；控制器有有限的最大距离和大于零的最小距离。 |
| 剖面 / 立面、H 隐藏标注、画风覆写线 | 按钮与快捷键改变实际状态，覆写动画结束恢复正常画风。 |
| 101–801 八个主题房间 | 逐间点住户索引进入、等待实际动画结束、点击重播并等待结束；逐间走进第一人称、Esc 退出。见 [九房间截图汇总](./rooms-contact.jpg)。 |
| 四方向绕视 | 桌面世界闭合立面，正、背、左、右四个方向截图已查看，建筑外壳完整。见 [绕视汇总](./orbit-contact.jpg)。 |
| 阁楼推荐套装 | 连续点六次推荐按钮，一次摆一件，最后得到六件家具。见 [阁楼布置](./attic-furnished.png)。 |
| 家具库分类 | 8 个分类逐个切换，每类抽取一件验证摆放/收起；目录共 52 件、落位点共 18 个。 |
| 指定位置与尺寸拒绝 | 点击 S9 空位后选择双人沙发，显示「选中的位置放不下」且仍为 6 件；再选矮凳后变为 7 件，布局编码包含 `stool@S9`。 |
| 家具库展开/折叠与清空 | 菜单状态切换，清空后家具计数回到 0。 |
| 独立顶楼与分享 | 主入口点链接进入 `attic.html` 后布局编码一致；复制链接显示成功，刷新恢复六件布置；返回整栋公寓正常。 |
| 第一人称移动 | 顶楼进入后发送 W 按下/松开输入，行走坐标发生变化；退出正常。见 [阁楼漫游](./attic-walk.png)。 |
| 拍照、下载 | 实际点击拍照，预览图片完整解码；下载 JPEG 非空。 |
| 录像、下载、自动停止 | 实录约 3 秒后停止并下载 MP4，ffprobe 确认 H.264、1094×820，FFmpeg 完整解码通过；另一次持续录制在 60 秒自动停止并打开预览，浏览器读取时长 60.0712 秒。 |
| 九房间终章 | 八个住户房间和阁楼均访问后回全景，实际触发街角→办公桌揭晓；「回到街角」按钮恢复街景。见 [桌面揭晓](./desk-reveal.png)。 |
| 手机布局 | 全景、阁楼折叠/展开截图已查看；390×844 下无水平溢出。见 [手机全景](./mobile-overview.png)、[手机家具库](./mobile-attic-expanded.png)。 |
| 页面异常 | 上述交互结束时 agent-browser 未记录页面 JavaScript 异常。 |

上述输入与截图针对提交的生成入口，不是只检查源码。手机检查仅为浏览器尺寸模拟；没有据此宣称真机触摸、系统分享、微信保存、低端手机性能或无 WebGL 降级已完成验收。

## 画廊媒体

| 文件 | 规格 |
| --- | --- |
| `preview/cover.png` | 1280×900，847,397 bytes；从同一实录 0.8 秒处提取，独立 PNG；完整解码且已审图。 |
| `preview/video.mp4` | 1280×900，15 fps，22.066667 秒，2,505,517 bytes；H.264 / yuv420p，无音轨，faststart。 |

录制实际页面的「街角全景 → 201 自动编译 → 阁楼逐件布置 → 返回全景」，全程通过页面已有控件触发。录制和交付帧率均为 15 fps，未用截图拼接替代实录。两份素材比例一致；[视频帧汇总](./video-contact.jpg)已审图。

验证命令：

```sh
ffprobe -v error -show_streams -show_format -of json preview/video.mp4
ffmpeg -hide_banner -loglevel error -i preview/video.mp4 -f null -
```

FFmpeg 全量解码退出码 0；仓库脚本确认 `moov` 在 `mdat` 前。Chrome 实际播放成功，暂停后跳转到 8 秒并读取 `currentTime=8`，从末尾循环回开头，`video.error=null`。浏览器独立加载封面，读取自然尺寸 1280×900。

## 合并后的环境验收

MR 合并后，目标 Studio 环境负责人需要选择包含本模板的已合并完整 SHA，更新 `STUDIO_TEMPLATE_REF`，再验证真实画廊的封面、hover/focus、选中/详情预览、加载失败回退及模板启动。本次没有访问或改动 Studio 环境配置，没有将未合并分支作为正式版本。
