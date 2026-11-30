# 15 — 宝石工厂 / GEM ATELIER

## 简介

用户扮演一名宝石工匠，从收藏柜中挑选一块天然宝石原矿，亲手进行切割、打磨、抛光、镶嵌，最终制作出一件独一无二的首饰。

The user takes on the role of a gem artisan, selecting a raw, natural gemstone from a collection cabinet, then personally cutting, grinding, polishing, and setting it to create a one-of-a-kind piece of jewelry.

- 分类：文化与人文 / Culture & Humanities
- Tone：`sand`
- 类型：网站
- 入口：`index.html`
- 同内容源码副本：`15.html`

## 运行方式

1. 双击 `index.html` 即可在浏览器中运行。
2. 无需安装依赖、启动服务器或联网。
3. 推荐使用最新版 Chrome、Edge 或 Safari；手机端支持触控。

## 交互说明

- **选择原石**：从收藏柜选择宝石与岩壳组合。
- **敲碎岩壳**：点击或触摸岩壳，长按蓄力后释放。
  - 轻敲：晶体逐步变大。
  - 重敲：剥离更快，但晶体会变小。
- **切割**：按住并沿宝石实际轮廓导轨移动切割器。
- **研磨与抛光**：按界面提示继续下一阶段。
- **首饰设计**：选择戒指、项链或手镯，以及金属、链长和镶口。
- **镶嵌**：把宝石拖入镶口，再逐颗闭合爪钉。
- **揭示与收藏**：查看成品与唯一编号，作品保存在浏览器本地收藏柜。

## 构建与依赖

- 原生 HTML / CSS / JavaScript / Canvas 2D / Web Audio / localStorage。
- 无构建步骤，无包依赖，无后端。
- 所有视觉元素由 Canvas 代码绘制，所有音效由 Web Audio 实时合成。
- `index.html` 与 `15.html` 内容一致，均为完整可编辑源码。

## 预览素材

- `preview/cover.png`：1280 × 720 独立 PNG 封面。
- `preview/video.mp4`：1280 × 720、12 秒、H.264、无音轨、faststart。
- `preview.mp4`：为交付兼容保留的同一视频副本。
- `thumbs/15.jpg`：作品卡片缩略图。

## 素材与授权

- 未使用外部图片、音频、字体、数据或在线资源。
- 未使用 Skills。
- 作品不包含第三方商业素材；生成内容可按提交平台规则使用。

## 已知限制

- 本项目为浏览器交互作品，不是原生 App。
- 收藏数据仅保存在当前浏览器的 localStorage 中，不上传任何用户数据。
- 画廊预览素材仅用于展示，不是页面运行依赖。
