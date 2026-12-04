# 风格试衣间 · Demo 提交说明

## 建议填写内容

1. **作品名称**：风格试衣间
2. **提交性质**：首次提交
3. **作品类别**：工具
4. **交互形态**：图像风格迁移 / 照片试穿（如选项无完全对应项，选「其他」并填写「图像风格迁移与对比」）
5. **作品简介**：上传一张照片，从六个风格家族中最多选择四款，并排比较线条、色块、纹理与光影。点击结果可放大、拖动对比原图、实时调参并导出原比例 PNG；内置人像、风景、动物三组演示，适配手机横竖屏与电脑。
6. **Prompt 文本**：直接使用本包 `PROMPT.txt` 全文。
7. **是否使用 Skills**：是
8. **是否使用外部素材**：是。使用了 Lucide 1.85.0 开源图标（ISC / 部分图标 MIT），许可证位于 `source/assets/LUCIDE-LICENSE.txt`；演示图片由 AI 生成，未使用外部图库、字体或音频。
9. **作品预览**：使用 `preview/demo-preview.mp4`（8.56 秒、1280×720、16:9）与 `preview/` 内截图。
10. **源文件**：上传整个 ZIP，或上传 `source/` 文件夹。
11. **备注**：12 款本地 Canvas 预览均可离线运行；赛璐璐动画、透明水彩、立体剪纸、软陶定格保留服务端图生图适配，配置 `IMAGE_API_URL` / `IMAGE_API_KEY` 后自动切换为 AI 重绘，未配置时使用本地预览。
12. **原创性保证**：请阅读后自行勾选。代码、视觉设计、交互文案与 Prompt 均为本次原创；Lucide 图标已按开源许可证注明来源。

## 运行方式

```bash
cd source
npm start
```

浏览器打开 `http://127.0.0.1:4173`。也可直接打开 `source/index.html` 体验本地效果；服务端 AI 重绘需通过 Node 服务运行。

## 目录结构

- `source/`：自包含网页源码、WebP 演示素材、Lucide 图标与许可证、测试脚本及结果。
- `preview/`：16:9、15 秒内预览视频与桌面/手机截图。
- `skills/`：实际调用过的 Skill 文件夹与来源说明。
- `PROMPT.txt`：完整原始生成 Prompt。
- `提交说明.md`：本说明。

## 验收摘要

- 30 项功能验收通过。
- 12 个视口、160 项手机/电脑适配检查通过。
- 9 项模拟服务端图生图协议验收通过。
- 手机 4× CPU 降速采样约 60 FPS；电脑采样约 60 FPS。
- 所有本地导出保持原图尺寸与长宽比。


## 模板仓库接入

- 飞书通过记录：`reczz28gKoVFaj5R`；提交记录：`reczz28gKoS5sImN`。
- 仓库入口：`sites/style-fitting-room/index.html`，从仓库根目录执行 `python3 -m http.server 8080` 后访问 `/sites/style-fitting-room/`。
- 原始入口字节保持一致；来源路径、SHA-256 和目录映射见 `submission-provenance.json`。
- `preview/cover.png`、`preview/video.mp4` 来自作者提交的实际截图和录屏；封面等比缩小，视频静音并启用 faststart。
- 原作者源码、资源与许可声明保留。MR 合并后由目标环境维护者配置同一已合并 SHA 的 `STUDIO_TEMPLATE_REF`。
- 本目录直接 `npm start` 可启用原作者 Node 服务；无配置时是本地 Canvas 风格预览，可选服务端 AI 重绘依原提交说明配置环境变量。原说明中的 `cd source` 在本仓库对应直接进入当前模板目录。
