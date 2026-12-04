# TrendAtlas · 提交验证

## Homepage revision 3 — 2026-11-18

The user requested coordinated, restrained scale rather than merely enlarged type. This revision uses regular-weight system sans, removes the isolated colored full stop, relaxes tracking, reduces the headline and increases the photograph's visual share. The small ornamental side labels and image index were removed. The user explicitly approved revision 3 and requested an MR on 2026-11-18 (「好的 提pr吧」).

- `npm run build:template` passed. Current runtime: `assets/index-p3ZZcgZn.js` and `assets/index-DprV7IS6.css`, both referenced by the generated HTML/manifest. Research logic and storage were not changed in this typography refinement.
- Chrome 157 rendered checks at 320 / 390 / 768 / 1024 / 1280 / 1440px: no headline/document overflow; title and photo left edges aligned. Font weight is 400, tracking -.02em, and headline text is exactly “看见下一季”. Measured sizes: 52 / 62.4 / 65.28 / 87.04 / 99.84 / 112.32px.
- Desktop 1280×800 and mobile 390×844 screenshots were visually reviewed. Each axe audit returned **27 passes, 0 violations, 0 incomplete**. Skip link → heading → Tab → entry → workspace passed; browser back returned to the homepage heading. Final browser session had no JavaScript errors.
- Gate A's eight static checks were rechecked before submission and passed. Current screenshots: `design-kb/shipped/guanchao-home/laptop-v3.png` and `mobile-v3.png`; earlier revision screenshots remain as comparison evidence. The approved spec and reusable design constraints are archived alongside them; `design-kb/history.log` records explicit approval and the runtime deliverable path.

| Current media | Verified properties |
| --- | --- |
| `preview/cover.png` | Actual revision-3 homepage PNG; 1280×800; 565,047 bytes |
| `preview/video.mp4` | Actual recording; H.264/yuv420p; 1280×800; 30 fps; 10.866667s; 590,757 bytes; no audio; faststart |

Decoded and inspected homepage → overview → detail → social content → planner → homepage frames. The final MP4 loaded at readyState 4; playback advanced, seek to 5s succeeded, and end-of-video looping returned to approximately 0.81s, without a media error. Catalog validation passed: 6 scenes, 23 templates and the existing unrelated `step-studio` cover warning. The approved template change is submitted for merge review; no Studio rollout is claimed.

## Homepage revision 2 — superseded

The following records describe revision 2 and its former media, before the user's typography/proportion correction.

Status: superseded after the user's font, punctuation and proportion feedback. The two reference attachments were unavailable, so this revision is an independently authored response to the identified layout/type/image issues, not a verified reproduction of those screenshots.

- Replaced the two-column bold-sans/photo-card layout with a cross-column serif headline, italic annotation, a single panoramic lifestyle photograph and a restrained entry link. Headline: “看见下一季。”
- Runtime build: `assets/index-DkcjIFtH.js` and `assets/index-fyLv5pEA.css`; generated HTML and `.runtime-files.json` match. No dependency, data, filter, storage or workspace-view logic changed in this revision; the home document title was updated.
- `npm run build:template` and `npm test` passed; **13/13 tests passed**. Gate A's eight checks passed: explicit scoped tokens, working controls, static non-controls, real copy, resolved imagery, requested scope, deliberate font extension and observable acceptance.
- Browser: Chrome 157 via agent-browser/CDP. Desktop 1280×800 and phone 390×844 homepage audits each returned **27 passes, 0 violations, 0 incomplete**. Entry, skip/Tab/Enter, heading focus, back and forward passed. The recorded workflow exercised overview, trend details, social content, planner and home return.
- Widths 320 / 390 / 768 / 1024 / 1280 / 1440px: no document or headline overflow; the image loaded and the entry stayed visible in the first viewport. Title sizes were 64 / 76.05 / 89.088 / 118.784 / 147.2 / 165.6px. Mobile retains the entry before the photo.
- Reduced motion: hovered arrow had `transform: none` and `transition-duration: 0s`. No continuous animation was added. Final session reported no JavaScript errors.
- Revision-2 screenshots: `design-kb/shipped/guanchao-home/laptop-v2.png` and `mobile-v2.png`; original `laptop.png` and `mobile.png` retain the first revision for comparison.

| Current media | Verified properties |
| --- | --- |
| `preview/cover.png` | Actual revision-2 homepage PNG; 1280×800; 476,771 bytes |
| `preview/video.mp4` | Real browser recording; H.264/yuv420p; 1280×800; 30 fps; 10.9s; 576,461 bytes; no audio; faststart |

Decoded and visually inspected six frames across homepage → overview → detail → social content → planner → homepage. Browser playback advanced; seek to 5s succeeded; looping from the last 0.2s returned to approximately 0.81s; readyState 4 and no media error. Seeking/looping used the complete MP4 loaded as a Blob.

Historical catalog validation: **6 scenes, 23 templates, 0 errors, 1 pre-existing warning** for the unrelated `step-studio` cover size. `git diff --check` passed. Revision 2 was replaced before submission.

## Homepage revision 1 — superseded

The following notes describe the first iteration, including its former media sizes and screenshots. It was rejected visually and is superseded by revision 2 above.

Base: `origin/main` at `7e227a5`. Branch: `feat/guanchao-home-20261118`. The first implementation passed functional checks but was rejected in user visual review.

### Scope and build

- Added the large-title homepage in `source/src/HomePage.jsx` and its scoped `home.css`. Reused the walnut/cream/wine system, DM Sans/CJK font stack, primary button and shared brand mark.
- App navigation supports homepage return, browser history and direct view hashes; existing research state remains in the same App instance and existing localStorage keys.
- `npm ci`, `npm test` and `npm run build:template` succeeded. **13 tests passed**, covering filtering, CSV handling/validation and seasonal planning. The existing lockfile/dependency set is unchanged; install reported four existing high-severity dependency advisories.
- Generated runtime: `assets/index-DwUTYq7d.js` and `assets/index-a3gvrvxv.css`; `.runtime-files.json` and the distributed HTML point to these files. Preview media is not a runtime dependency.
- Gate A: semantic colors/spacing and explicit homepage geometry tokens; real entry/skip controls; static references and labels; real copy; local resolved images; requested scope; existing fonts; observable acceptance — **8/8 checked**.

### Browser checks

Chrome 157 via agent-browser/CDP, using the rebuilt repository-subpath entry.

- Homepage ↔ overview, back/forward, return-brand focus, one visible h1/main landmark, keyboard skip/Tab/Enter, and `/` search shortcut passed.
- Direct `#overview`, `#trends`, `#retail`, `#planner`, `#saved`, `#sources`, `#workspace`, and legacy `#main-content` reached the intended view. All six workspace pages had no horizontal overflow at 390px.
- Returning home from the mobile navigation drawer closed the drawer, restored scrolling and focused the homepage heading.
- Set the market to US, returned home and entered again: market selection was retained and the `trendatlas:` localStorage snapshot was unchanged. Restored the default filter afterward.
- Chart keyboard date selection changed to 2026-11-06 with exact readout values; opening its data table showed five rows. Opened the new-plan editor and cancelled with Escape; focus returned to “新建选题”, with zero plans created.
- Trend-detail and social-content views, and the seasonal planner, were exercised in the actual recording. No user library, CSV import or new plan was submitted for the recording.
- At 320 / 390 / 768 / 1024 / 1280 / 1440px: no horizontal overflow, clipped headline, broken image, or reference-card/caption overlap. Headline sizes: 48 / 48 / 50 / 66.56 / 87.04 / 97.92px.
- Axe 4.12.1 homepage audits at 1280×800 and 390×844: **37 passes, 0 violations, 0 incomplete** each. Reduced-motion rendering and entry were checked; there is no continuous homepage animation.
- Final runtime/media session reported no JavaScript errors. The local preview cache held an older directory entry during development; final validation confirmed the new hashed script using a versioned review URL.
- Revision-1 desktop/mobile screenshots are preserved in `design-kb/shipped/guanchao-home/`. These results describe the runtime at the time of that recording.

### Refreshed gallery media

| File | Verified properties |
| --- | --- |
| `preview/cover.png` | Actual homepage PNG; 1280×800; 408,415 bytes |
| `preview/video.mp4` | H.264, yuv420p; 1280×800; 30 fps; 10.933333s; 567,408 bytes; no audio; faststart |

Sequence: homepage → overview → trend detail → social content → quarterly planner → homepage. Converted the real WebM using libx264, CRF 23, `-an` and `-movflags +faststart`; decoded and visually reviewed the six corresponding frames. A hidden-tab recording was discarded; the final recording kept the tab visible at every step.

Final MP4 browser check: readyState 4, correct dimensions and duration, playback advanced, seek to 5s succeeded, and looping from the final 0.2s returned to approximately 0.86s with no media error. Loaded the full local MP4 as a Blob for deterministic seek/loop validation.

`python3 scripts/validate-catalog.py`: **6 scenes, 23 templates, 0 errors, 1 existing warning** for the unrelated `step-studio` cover size. `git diff --check` passed. This is local template validation, not a Studio rollout.

---

## Original submission record

日期：2026-11-13。验证对象为本目录预构建静态文件和 `source/`；浏览器为本机 Chromium。本记录不是目标 Studio 环境的上架验收。

## 工程与资源

- 在分发的 `source/` 中执行 `npm ci`、`npm test`、`npm run build:template`，全部退出码 0；13 项测试通过，覆盖 CSV 解析/校验/缺失值/公式防护、旧格式兼容、观察窗口和节日排期/周期迁移。
- 重建产物：`assets/index-o59WBfYV.js`、`assets/index-D9LwKfJ-.css`；再次从分发源码构建得到相同文件名。重建前后封面和视频的 SHA-256 完全一致，确认导出脚本保留预览素材。
- 使用 Python HTTP 服务分别打开模板根路径 `/` 和仓库子路径 `/sites/trendatlas/`。入口、JS、CSS、本地图片、DM Sans 拉丁字体正常加载；默认页面运行的外部资源请求为 0。未使用的扩展字体子集按需加载。
- 社媒与商超页的延迟加载图片逐张完成浏览器解码，均成功；六个页面均可切换，未记录 JavaScript 运行错误。
- 对本轮4个资源适配文件运行 Experience Design 静态 detector，没有输出规则命中；它只执行源码正则检查，未执行需要解析页面的字号/对比度规则，不以此替代浏览器验收。
- 浏览器自动请求的 `/favicon.ico` 返回 404：本模板未配置浏览器标签图标，不影响页面资源。未将此请求声称为 200。

## 浏览器与布局

- 1280×800：默认总览、图表/精确表格、社媒内容卡片、原始指标详情、季度倒排日历均实际查看；详情保留构造样本说明与完整数值。
- 1280×720：总览、社媒热门内容、商超观察、季度新品企划、灵感收藏、数据来源均无文档横向溢出。
- 390×844、320×568：首屏和研究范围正常换行，无文档横向溢出。
- 390px 展开图表数据：滚动容器 309px，表格内容 374px；横向滚动保留在表格容器内。30 天窗口有 5 个周采样点，末点为 2026-11-13。
- 演示数据保持 18 条构造样本；此次录制没有创建企划、导入记录或清空用户存储。默认开发至到仓仍为13周，上架缓冲4周。
- 截图见 [verification/](./verification/)。本轮未做 Safari、Firefox 或真实手机硬件认证。

## 画廊素材

| 检查项 | 结果 |
| --- | --- |
| [独立封面](./preview/cover.png) | PNG，1280×800，245,619 bytes；完整解码通过 |
| [真实录屏](./preview/video.mp4) | MP4，1280×800，30 fps，26.066667秒，1,378,393 bytes |
| 视频流 | H.264，yuv420p，只有视频流，无音轨 |
| faststart | 仓库校验通过，`moov` 位于 `mdat` 前 |
| 完整解码 | `ffmpeg -v error -i preview/video.mp4 -f null -` 退出码0 |
| 浏览器播放 | `readyState=4`，`video.error=null`，实际播放时间前进 |
| 浏览器跳转 | 跳转13秒与16秒均触发 `seeked` 并显示正确画面 |
| 循环 | 从结束前0.25秒播放，回到0.9452秒，循环正常 |
| 画面复查 | 总览 → 图表/数据表 → 社媒内容 → 指标详情 → 季度企划 → 总览；无浏览器账号、其他页面或桌面内容 |

早期后台标签录制只留下首屏，已弃用。提交的是重新录制并逐画面复查的交互版本。

SHA-256：

```text
cover.png  106db7563b8c9fc98612e97294f0b71de52cb9809963d9bddf6ba97530dd4144
video.mp4  a1cb5d0941d067959a994b6be1a7d8329f5bf159224bec154197704194cf4250
```

## 仓库清单与发布边界

- 基于 upstream `main`：`613a5d1ee5f59941ece4a777ac92470fb81d474f`。
- 根清单新增 `trendatlas`：`scene=tools`、`tone=sand`、双语标题/描述及固定相对素材路径；不填 `repo`、`ref` 或本地 `previewUrl`。
- 仓库根执行 `python3 scripts/validate-catalog.py`，退出码0：6 scenes、22 templates、1 warning。
- 唯一警告为已存在的 `step-studio` 封面 1,134,675 bytes 超过推荐1 MiB；本次未改动该素材。TrendAtlas 自身没有媒体警告，`ffprobe` 可用，媒体检查未被跳过。
- `git diff --check` 通过。PR 的最新冲突检查与远端合并状态记录在 PR 正文；本地通过不等于未来其他 PR 合并后仍无冲突。
- 本提交提供模板、复用 prompt 和画廊素材。审核合并后，由目标 Studio 环境负责人选择包含这些文件的已合并完整 SHA，配置 `STUDIO_TEMPLATE_REF`，再验收真实画廊的封面、hover/focus播放、详情/输入框预览及失败回退。
- 尚未指定或修改任何目标 Studio 部署环境，当前状态为模板提交待审核。
