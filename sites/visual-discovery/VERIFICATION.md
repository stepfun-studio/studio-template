# 模板收录验收 · 2026-12-01

## 登记与来源

- 模板：`visual-discovery`（视觉大发现 · 珍奇柜寻物）；分类 `games` / 3D；配色 `forest`。
- 源码基于用户提供的「视觉大发现 / 交付包 / 珍奇柜3D_源码交付_v1.0」。保留两个入口、可编辑源码、构建产物、图像生成脚本及透明 PNG 输入。
- 新条目放在根 `catalog.json` 的 `templates` 数组首位；原有条目顺序保持不变。源码、封面、视频使用同一提交。
- 模板收录调整：补充清单、文档、第三方说明及实际录屏；重新执行构建和验收；原 ZIP 的静态哈希清单改由 Git 提交追踪。

## 本地检查

环境：macOS / Apple Silicon，Node.js 26.12.0，npm 11.20.0，Python 3.9.6，Chromium 浏览器，ffmpeg/ffprobe 9.0.2。

| 检查 | 结果 |
| --- | --- |
| `npm ci` | 退出码 0；依赖审计 0 vulnerabilities。npm 提示 esbuild 安装脚本尚未加入 allowScripts；随后实际构建成功，无缺失二进制问题。 |
| `npm run verify` | 退出码 0；4 个陈列室、8 套谜语、86 个目标任务、164 条藏品元数据及本地引用通过。 |
| `npm run build` | 退出码 0；生成本地 `assets/room3d.bundle.js`。 |
| `python3 scripts/validate-catalog.py`（仓库根目录） | 退出码 0；6 个分类、52 个模板、0 WARN；包含 ffprobe 编解码、音轨、时长与 faststart 检查。 |
| `tools/verify-browser.js` | 302 项断言通过，8 套谜语全部完成；记录见 `evidence/regression.json`。 |
| `python3 tools/verify-interactions.py --session default --base-url http://127.0.0.1:8766` | 22 项通过；记录见 `evidence/interaction-results.json`。 |
| 仓库子目录运行 | 从 `/sites/visual-discovery/?qa=...&level=armory` 打开兵器库，资源均来自同源或 data URL。平面入口正常打开，无页面异常。 |
| 源码空白检查 | `git diff --cached --check -- . ':!sites/visual-discovery/assets/room3d.bundle.js'`；生成包内 Three.js GLSL 字符串保留上游行尾空白，不手改构建产物。 |

浏览器自动化使用已连接独立 Chrome profile 的 `agent-browser`。QA 查询参数隔离测试存档；没有访问真实玩家数据。

## 交互与画面

- 实际指针点击藏品、拖动旋转；拖动不会错误增加寻物数或失误数。
- 正面观察、复位、键盘转动、缩放上下限、滚轮处理、声音切换、来源档案、线索选中、提示扣减与用尽禁用。
- 发现卡片、86 个目标任务、通关合集图片、换谜语及下一关。
- 刷新恢复已找到物件与提示次数；计时前进、弹窗期间暂停、Escape 关闭。
- 四个陈列室、正/左/右/背视角、细节放大、1280px 桌面及 390px 手机截图已复查；无横向溢出，无页面 JavaScript 异常。
- `evidence/cabinet.png`、`orbit-front.png`、`orbit-left.png`、`orbit-right.png`、`orbit-back.png`、`detail.png`、`mobile.png` 等为本次重新执行交互验收产生的截图。背视角是内部几何检查，不代表向玩家提供 360° 物件扫描。
- 硬件触控、不同 GPU/浏览器及实际触控板手感未认证；滚轮检查允许使用原脚本的 WheelEvent 回退。藏品仍为 2.5D 照片分层，比例为艺术化构图。

## 预览媒体

| 文件 | 实测规格 |
| --- | --- |
| `preview/cover.png` | 独立可解码 PNG，1280×800，528,618 bytes；取同一录屏第 0.5 秒。 |
| `preview/video.mp4` | H.264 / yuv420p，1280×800，30 fps，18.700 秒，1,030,180 bytes；只有 video stream，无音轨；moov 在 mdat 前。 |

实际录制当前页面的柜体转动、正面观察、提示、发现卡片和四间陈列室；没有用截图序列伪造视频。已通过 Chromium 解码 PNG，并直接打开本地 MP4 检查实际播放、跳转到第 10 秒、末尾循环。

Python 静态服务器不提供完整 Range 支持，因此 MP4 跳转验收使用 `file://` 媒体文件；部署后的真实 HTTP 媒体播放须在目标 Studio 环境验收。预览素材不被游戏运行资源引用。

## 发布边界

当前交付为模板仓库 MR，尚未宣称在 Studio 上架。目标 Studio 环境与发布负责人待审核时确认。合并后，负责人需使用包含源码、清单、媒体的同一已合并完整 SHA 更新 `STUDIO_TEMPLATE_REF`，检查空闲封面、悬停/聚焦、详情及选中预览播放、失败封面回退与旧模板兼容；本次没有修改 Studio 配置或执行部署。
