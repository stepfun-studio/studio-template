# 收录验证 · 2026-11-20

基于 `main` 的 `c46882a53d177098c29996db50a55befdff9c230`，独立分支 `feat/miniature-playground-template-20261119`。用户授权：将提供文件夹按上架规范提交 PR。

## Gate A · 静态与资源检查

| 检查 | 结果 |
| --- | --- |
| 收录范围与原项目一致 | 保留造型、布局、色板及动画定义；仅作 README 所列适配，几何/动画定义区段与原源码一致 |
| 清单与分类 | 新条目置顶，ID `miniature-playground`，`games` / 3D，双语文案与本地媒体路径完整 |
| 已有登记保持 | 旧 23 条登记及顺序、6 个分类与基线逐对象一致 |
| 构建 | `npm ci`、`npm run build` 退出 0；重复构建 bundle SHA-256 相同 |
| 依赖与许可 | Three.js r170 及三份 addon 与原文件、官方 r170 文件逐字节一致；MIT 全文随包保留 |
| 运行资源 | 本地 IIFE、无 CDN/API/外部字体；HTTP 子目录与离线 `file://` 均实际打开 |
| 媒体 | PNG 完整解码；MP4 全片 ffmpeg 解码、浏览器播放/seek/loop 通过 |
| 仓库校验 | `python3 scripts/validate-catalog.py`：6 scenes、24 templates、0 warnings；自有源码/文档 whitespace 检查通过 |

Node 26.12.0 / npm 11.20.0 环境中，`npm ci` 提示 esbuild postinstall 未获该环境 allowScripts 设置批准；可选平台二进制已安装，实际构建成功，依赖审计 0 漏洞。无需修改全局配置。上游 vendor 与生成 bundle 的空白保持原样，不为 whitespace 检查重写第三方代码。

## Gate B · 真实浏览器

Chrome 158.0.8127.37，通过 `agent-browser` 连接本地 CDP；HTTP 地址 `/sites/miniature-playground/`。

33 项程序化浏览器断言通过，原始结果：[browser-results.json](../../design-kb/shipped/miniature-playground/browser-results.json)。

- 加载完成、787 网格、运行资源同源，正常运行无页面异常。
- 全景、大象滑梯、秋千、俯视四个按钮逐一点击，镜头位置实际改变。
- 播放后模拟时间推进，暂停后保持；自动旋转改变镜头、关闭后停止。
- 黄昏切换及按钮文字、Enter 切回白天、空格切换俯视。
- 实际鼠标拖动旋转、右键平移、滚轮缩放与缩远上限。
- 悬停秋千显示说明，实际点击模型切入秋千视角。
- 390×844 与 320×844，无横向溢出，工具条位于屏内；取景距离突破原 60 上限，完整容纳底座。
- 减少动态效果时初始化静止、不执行自动旋转、视角直接跳转；主动点击仍可播放。
- 塔梯、跷跷板、转盘、小鸭、沙坑、入口六个初始 hash 视角；未知视角回退、`freeze`、`dusk`、`gray`、`auto`。

另行实测：

- **离线打开**：浏览器 offline=true，以 `file://` 加载已提交入口，场景 ready、787 网格。
- **后台暂停**：切至空白标签约 1.2 秒，隐藏/恢复两个 visibilitychange 时的 simT 均为 **33.06**，恢复后继续。
- **WebGL 失败**：初始化前让 WebGL context 返回 null，页面显示「乐园加载失败…Error creating WebGL context」，不会永久停在正常加载文字；此用例产生预期错误，不计入正常运行零异常。
- **图像审查**：默认场景、正/右/背/左四方位、俯视、灰模、设施近景、黄昏及手机图逐张打开检查；未见背面剔除造成的缺失面。保留原有艺术化比例，未作实际设备尺寸或安全认证。

截图与证据：[归档目录](../../design-kb/shipped/miniature-playground/)。例：[默认](../../design-kb/shipped/miniature-playground/desktop.png)、[背面](../../design-kb/shipped/miniature-playground/orbit-back.png)、[秋千细节](../../design-kb/shipped/miniature-playground/swing.png)、[手机](../../design-kb/shipped/miniature-playground/mobile-390.png)、[失败提示](../../design-kb/shipped/miniature-playground/webgl-fallback.png)。

## 预览素材

| 文件 | 规格 |
| --- | --- |
| `preview/cover.png` | 1600×900，RGB PNG，544,025 bytes |
| `preview/video.mp4` | 1280×720，15 fps，H.264 / yuv420p，9.133008 秒，729,544 bytes，无音轨，faststart |

视频由 `agent-browser record start … --fps 15` 录制实际页面，展示全景 → 大象滑梯 → 全景，设施动画始终运行。随后仅通过 ffmpeg 编码/压缩、去音轨、faststart；没有拼截图或生成假交互。

PNG 在 Pillow 与 Chrome 中实际解码。Chrome 视频验证 seek 至 **4.000 秒**，播放至 **4.7032 秒**，帧内容变化、末尾循环通过，`video.error=null`。本地 Python HTTP 服务的 Range 行为受限，因此浏览器校验采用同源完整 fetch → Blob URL；这验证媒体本身，不代替部署环境的 HTTP/画廊集成验收。见 [browser-media.json](../../design-kb/shipped/miniature-playground/browser-media.json)、[录屏缩览](../../design-kb/shipped/miniature-playground/video-contact.png)。缩览最后空格是排版留空，不是视频黑帧。

SHA-256：

```text
dist/playground.js  c856c04402f6efeba1d0b6b075ba612cb27861768c00aee4399124e4da19dbb8
preview/cover.png   9b305394de3cc82f34c1537a76c8b90856b73771c8ff9437c71124e1c92a0448
preview/video.mp4   47362186d7c9ea67e227dd64ac5f20cae77ebd4af0c7c16f810be75b63a2a669
```

原文件/官方 vendor hash 与构建检查见 [static-results.json](../../design-kb/shipped/miniature-playground/static-results.json)。

## 发布边界

本次交付为模板仓库 MR。实际手机触控/低端 GPU 与真实 Studio 画廊尚未验收；目标环境负责人需在合并后选取同一已合并完整 SHA，更新 `STUDIO_TEMPLATE_REF`，再验证画廊加载、播放、回退与启动。未进行环境部署或自动合并。
