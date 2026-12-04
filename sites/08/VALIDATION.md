# 08 校验记录

校验日期：2026-11-29（Asia/Shanghai）

## 仓库校验

```bash
python3 scripts/validate-catalog.py
```

结果：退出码 `0`，`catalog.json OK: 2 scenes, 3 templates, 3 warning(s)`。

告警说明：本机没有 `ffprobe`，因此脚本对 08、002、poetry-in-bloom 的视频编解码、音轨和时长检查显示跳过。08 的媒体规格已使用 FFmpeg 与 MP4 atom 检查单独补验，见下。

## 08 媒体补验

- `preview/cover.png`
  - PNG 可完整解码
  - 1280 × 720，16:9
  - 558,429 bytes，低于 1 MiB 建议值
- `preview/video.mp4`
  - H.264 High，1280 × 720，16:9
  - 30 fps
  - 14.00 秒，处于 5–30 秒范围
  - 仅 1 条视频流，无音轨
  - `moov` offset 32，`mdat` offset 6413，faststart 成立
  - 3,329,551 bytes，低于 10 MiB 建议值
  - FFmpeg 全片解码退出码 `0`

## 源码检查

- `index.html` 与 `08.html` 内容一致，并与本地已验证源文件 SHA-256 一致。
- 内联 JavaScript 语法检查通过。
- HTML 中 `http://` / `https://` 外部资源引用数量为 `0`。
- 默认模式为 `nebula`。
- 最近一次浏览器测试无控制台错误，桌面与移动端无横向溢出。

## 人工审查

- 封面和视频均展示本次提交的 COSMOS ENGINE 星云初始场景与上传交互。
- 素材不含密钥、个人信息或桌面杂物。
- 预览源素材 `assets/nebula.png` 与 `assets/cluster.obj` 为项目内程序化生成的原创文件，按 CC0 提供。
