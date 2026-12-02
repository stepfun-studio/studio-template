# 本次提交核验：The Starry Night

## 来源与范围

- 模板 ID：`the-starry-night`；制作人：张倍毓。
- 审核记录：`reczz28fxGyzkSgY`；源文件记录：`reczz28fxGvuiLgH`。
- 独立分支基线：`783df752bcf66aced3ce06eddc8dbb53f6cd2581`，目标分支为 `main`。
- 原始压缩包 SHA-256 与入口 SHA-256 见 `submission-provenance.json`。

- The submitted index.html and runtime resources are retained.
- Gallery video remuxed to silent H.264 MP4 with faststart, preserving recorded frames. Original submitted preview/cover.png.

## 本次实测

- HTML/CSS 本地资源引用检查：没有缺失；JSON 可解析；`node --check` 检查 18 段脚本通过。
- Chromium 通过 `agent-browser` 在模板子路径 `/sites/the-starry-night/` 打开：桌面 1280×800、手机视口 390×844。
- 页面运行异常：0；引用图片可解码；动画和布局稳定后无横向溢出。
- 代表性交互：Activate the moon-scattering control on the rendered WebGL painting.
- 封面 PNG 在浏览器实际解码；MP4 实际播放、跳转并循环通过。预览服务器支持 HTTP byte ranges。
- `ffprobe`：H.264，无音轨，12.000 秒；视频 3890534 bytes，封面 1047183 bytes。
- `python3 scripts/validate-catalog.py`：本分支提交前执行并要求退出码 0；预期 6 scenes、53 templates、0 warnings，日志随 MR 记录。

检查结果及截图位于 `evidence/submission-20261202/`。`browser-smoke.json` 是本次实际读回结果；旧交付包自带的验证文档只代表原作者此前的测试记录。

## 验证边界

本次为源码接入、媒体和代表性交互检查，不将其描述为完整玩法回归、实体手机或 Safari/Firefox 认证。未使用麦克风、屏幕共享或真实用户文件测试。浏览器自动请求的站点根 favicon 不属于模板运行资源。

合并后由目标 Studio 环境负责人选择包含清单、源码和素材的同一已合并完整 SHA 设置 `STUDIO_TEMPLATE_REF`，再完成真实环境的画廊验收。本 MR 不代表已部署或已在正式环境展示。

构建补验：`python source/build.py <临时输出.html>` 成功；与交付 `index.html` 在 CRLF/LF 标准化后完全一致。原文件为 60,461 个 CRLF 换行，未将换行差异误报为构建内容不同。
