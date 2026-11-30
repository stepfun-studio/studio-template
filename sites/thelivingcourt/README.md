# 草场有时 / The Living Court

一件围绕草地网球场生命周期展开的互动视觉作品。用户从草叶萌发、修剪与划线，到比赛磨损、养护与再生，亲手参与一片草地成为赛场的过程。

## 运行方式

直接双击 `thelivingcourt.html` 即可在现代浏览器中运行。文件为自包含单文件，CSS、JavaScript、SVG、Canvas 与图片均已内嵌，无需联网、安装依赖或启动服务器。

仓库入口 `index.html` 与 `thelivingcourt.html` 内容相同，便于画廊直接加载。

推荐使用最新版 Chrome、Edge、Firefox 或 Safari。

## 交互说明

1. **GROW**：滚动阅读，观察种子发芽、根系延伸与草叶生长；回滚可重现 earlier 阶段。
2. **MOW**：抓住割草机，沿六条引导路线拖动。刀盘经过的位置会被剪短并留下条纹；松手停止，结果保留。桌面为横向大画布，手机为纵向完整球场。
3. **MARK**：抓住划线车，沿施工辅助线逐段拖动。白线跟随涂线轮接地点出现；倒退不擦除，换段不会留下连接线。全部完成后球网展开。
4. **PLAY & RENEW**：拖动比赛日，观察草色变浅、磨损加剧与白线褪色断裂；使用喷灌和补线进行赛间养护，再执行赛后翻修与再生。
5. **Reset**：清除修剪和白线成果，恢复到未操作状态。

所有工具支持 Pointer Events 与键盘方向键；页面遵循 `prefers-reduced-motion`。

## 文件结构

```text
thelivingcourt/
├── thelivingcourt.html        # 自包含单文件作品
├── index.html                 # 仓库入口，与上文件内容相同
├── thelivingcourt.md          # 最终版 Prompt
├── thumbs/thelivingcourt.jpg  # 作品卡片缩略图
├── preview.mp4                # 交互预览
├── preview/cover.png          # 画廊封面，1280×720
├── preview/video.mp4          # 画廊预览视频，H.264 / 16:9 / 无音轨
├── prompt-meta.json           # 模型与复现参数
├── manifest.json              # 作品元数据
├── README.md
├── skills/README.md           # 未使用 Skills 的说明
└── assets/                    # 原始素材、派生素材与来源说明
```

## 素材与授权

### 外部素材

- 来源：制作人提供的 `The-Living-Court-Assets.zip`。
- 内容：未剪 / 已剪草坪纹理、割草机与划线车 SVG、修剪条纹、碎草、黑麦草剖面、球场几何与施工辅助线。
- 使用方式：原文件保留在 `assets/`；作品运行时使用内嵌版本。
- 派生素材：`assets/derived/grass-mown-light.png` 是对原 `grass-mown.png` 的提亮版本。
- 授权：素材由制作人提供用于本作品；素材包未附单独第三方授权文件，公开展布授权请制作人在 Demo 表单中确认。

### Skills

制作过程中未使用 Skills。浏览器自动化仅用于测试与预览录制，不是作品运行依赖。

## Demo 提交表单提醒

- 「是否使用 Skills」：**否**
- 「是否使用外部素材」：**是**
- 「备注」建议填写：`使用制作人提供的 The-Living-Court-Assets 素材包，包括草坪纹理、工具 SVG 与球场几何；原文件已随交付包附上，公开展示授权请制作人确认。`

## 已知限制

- 作品为艺术化示意，不是某一届赛事的逐日实测数据。
- 高 DPI 与不同浏览器的 Canvas 抗锯齿、色彩表现可能略有差异。
- 操作状态保存在当前页面内存中，刷新后重置。
- 预览视频为真实交互过程的静音录制，不是运行时依赖。
