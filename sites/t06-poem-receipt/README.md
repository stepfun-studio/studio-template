# 诗歌小票机 · Poetry Receipt Machine

一个原创、自包含的诗歌排版与打印玩具。用户可以选择示例诗或写下自己的诗，调整字号、字距与列距，在长签竖排、便笺横排、折页对页三种版式之间切换，模拟打印、水平撕票、拖入诗夹、再印和导出 PNG。

整体视觉为“温暖印刷工作室”：暖白纸面、奶油色仪器、石墨面板、砖红动作色与轻微牛皮纸质感。仅保留浅色配色。桌面便签与日期印章按用户本地当天日期自动更新。

## 运行

直接双击 `index.html` 即可运行。无需安装依赖、启动服务器或连接网络。

`t06-poem-receipt.html` 是同一作品的编号命名副本，内容与 `index.html` 完全一致，用于作品交付归档。

推荐使用最新版 Chrome、Edge 或 Safari。页面使用原生 HTML/CSS/JavaScript、`Intl.Segmenter`、`<dialog>`、Pointer Events、Canvas 2D 与 Web Audio API。

## 交互说明

1. 点击“写诗”打开编辑器，可填写标题、署名和正文；也可通过示例诗按钮循环切换原创诗文。
2. 使用 `A− / 数值 / A+ / 自动` 调整字号，最小支持 `8px`；自动模式按标题、正文与署名字数推荐字号。
3. 拖动“字距”“列距”旋钮，或使用旋钮两侧的加减按钮；旋钮获得焦点后支持方向键、Home、End。
4. 选择“长签票”“便笺票”“折页票”切换真实排版。
5. 点击“印一首”开始模拟打印；机器先预热，再连续出纸，中段带有轻微缓冲。打印中再次点击可取消。
6. 出纸后进入校样阶段，仍可调整字号、字距、列距和版式。
7. 按住齿孔向右撕开诗签，再将纸面拖入本地诗夹；未命中时会自动回弹。
8. 诗夹固定高度、内部滚动。点击缩略图可放大、再印、删除或导出当前页 PNG。
9. 删除后 5 秒内可点击提示中的“撤销”恢复。
10. 草稿、版式、间距、字号、声音设置与诗夹自动保存在当前浏览器。

## 本地数据与隐私

- 存储键名：`poem-receipt-spatial-v1`
- 存储位置：当前浏览器的 `localStorage`
- 不会上传诗文、不会请求网络、不会采集用户数据
- 诗夹最多保存 30 张；删除浏览器站点数据会同时清空本地诗夹

## 素材与授权

- 机身、图标、纹理与界面均为本项目原创 HTML/CSS/SVG 绘制。
- 示例诗为本项目原创文本。
- 字体使用用户设备已安装的系统字体，不分发字体文件。
- 声音由 Web Audio API 实时合成，不使用外部音频。
- 未使用外部图片、在线字体、CDN、后端服务或第三方运行时库，因此没有 `assets/` 目录。
- `preview/cover.png` 与 `preview/video.mp4` 由本作品真实页面录制或截取，仅用于画廊展示，不是运行时依赖。

## Skills 说明

制作与自检过程中使用了 WorkBuddy 内置的 `frontend-design`、`webapp-testing`，以及外部开源 Skill `ui-ux-pro-max`（https://github.com/nextlevelbuilder/ui-ux-pro-max-skill ，MIT License）。详细来源与用途见 `skills/README.md`。未使用外部素材。

## 文件结构

```text
index.html                     可直接运行的自包含作品
t06-poem-receipt.html          编号命名的同内容归档副本
t06-poem-receipt.md            最终版 Prompt
thumbs/t06-poem-receipt.jpg    作品卡片缩略图
preview.gif                    打印、撕票与收藏交互预览
preview/cover.png              画廊封面，1280 × 720，16:9
preview/video.mp4              画廊静音预览，H.264 / faststart，16:9
prompt-meta.json               复现参数
manifest.json                  作品信息
README.md                      运行、交互与授权说明
skills/README.md               使用的能力说明
```

## 已验证

- Chrome 与 Edge 完整回归通过，控制台无错误
- 三种版式、字号自动推荐、8px 边界、旋钮键盘操作
- 打印预热、连续出纸、中段缓冲、两阶段取消
- 校样阶段调整字号/字距/列距/版式并同步快照
- 邮票齿孔、严格水平右撕、手机真实触控拖拽、磁吸归档与回弹
- 诗夹固定高度滚动、手机横屏左右布局
- 票夹 Canvas 预览与 DOM 几何一致、透明齿孔、PNG 缩略图迁移
- 320 / 390 / 1440px 视口无横向溢出，主要触控目标有效尺寸达到 44px
- 空白输入、单字、中英文混排、emoji、长文分页
- `prefers-reduced-motion` 与打印按钮键盘激活
- 桌面日期按本地当天显示，并通过模拟跨日验证自动更新
- 无外部资源请求，HTML 约 158KB
- 画廊封面与视频均为 16:9；视频无音轨并启用 faststart

## 已知限制

- 当前环境为 Windows，已完成 Chrome 与 Edge 自动化验证；Safari/WebKit 与 iOS/Android 真机仍需补验。
- 作品不连接实体打印机，也不提供云同步。
- 预览视频是浏览器交互录制，不代表移动端原生应用能力。

## 编号说明

本作品在 PR #6 中使用正式模板 ID `t06-poem-receipt`。仓库同时保留原有 `sites/t06` 作品，未覆盖或修改其内容。
