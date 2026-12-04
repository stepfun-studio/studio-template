# 本次提交核验：STARFALL / 星落成曲

## 来源与范围

- 模板 ID：`starfall`；制作人：彭荃艺。
- 审核记录：`reczz28gEnK0iYRr`；源文件记录：`reczz28gEnFcORku`。
- 独立分支基线：`783df752bcf66aced3ce06eddc8dbb53f6cd2581`，目标分支为 `main`。
- 原始压缩包 SHA-256 与入口 SHA-256 见 `submission-provenance.json`。

- Keep the modular upstream runtime and source layout; port the submitted mobile safe-area/scrolling and WebGL texture fallback fixes.
- Gallery video remuxed to silent H.264 MP4 with faststart, preserving recorded frames. Frame at 2.5 seconds from the submitted preview recording.

## 本次实测

- HTML/CSS 本地资源引用检查：没有缺失；JSON 可解析；`node --check` 检查 13 段脚本通过。
- Chromium 通过 `agent-browser` 在模板子路径 `/sites/starfall/` 打开：桌面 1280×800、手机视口 390×844。
- 页面运行异常：0；引用图片可解码；动画和布局稳定后无横向溢出。
- 代表性交互：Open Compose and verify the submitted scrolling panel stays within a 320×568 viewport.
- 封面 PNG 在浏览器实际解码；MP4 实际播放、跳转并循环通过。预览服务器支持 HTTP byte ranges。
- `ffprobe`：H.264，无音轨，8.279 秒；视频 823929 bytes，封面 650226 bytes。
- `python3 scripts/validate-catalog.py`：本分支提交前执行并要求退出码 0；预期 6 scenes、53 templates、0 warnings，日志随 MR 记录。

检查结果及截图位于 `evidence/submission-20261202/`。`browser-smoke.json` 是本次实际读回结果；旧交付包自带的验证文档只代表原作者此前的测试记录。

## 验证边界

本次为源码接入、媒体和代表性交互检查，不将其描述为完整玩法回归、实体手机或 Safari/Firefox 认证。未使用麦克风、屏幕共享或真实用户文件测试。浏览器自动请求的站点根 favicon 不属于模板运行资源。

合并后由目标 Studio 环境负责人选择包含清单、源码和素材的同一已合并完整 SHA 设置 `STUDIO_TEMPLATE_REF`，再完成真实环境的画廊验收。本 MR 不代表已部署或已在正式环境展示。

手机适配补验：打开 Compose 面板，320×568 视口中左右与底部边界均在视口内，面板采用 `overflow-y: auto`；截图 `compose-mobile.png`。
