# 012 — RISO STUDIO

## 作品信息

- 作品编号：012
- 作品标题：RISO STUDIO
- 创建日期：2026-11-29
- 领域：艺术
- 主题簇：孔版印刷、平面设计、数字印刷工艺
- 交互类型：工序模拟与手工制作

## 运行说明

1. 双击 `012.html` 即可运行。
2. 建议使用最新版 Chrome、Edge、Firefox 或 Safari。
3. 作品为自包含单文件，CSS、JavaScript 与默认植物插画均已内嵌，无需安装依赖、启动服务器或联网。

## 交互说明

- 导入 PNG、JPG 或 WEBP 图片，或直接使用默认植物插画。
- 选择经典网点、粗颗粒、高反差或错位印刷预设。
- 调整网点大小、印刷浓度、油墨颜色与色版偏移。
- 点击「开始印刷」观看分层上墨与出纸动画，完成后可保存作品或重新印刷。
- 支持简洁/专业模式、画布缩放、平移、画笔绘制、PNG 导出与 RISO 分色制版 ZIP 导出。
- `preview/video.mp4` 为真实交互录屏，展示选择风格、调整浓度与开始印刷的过程。

## 文件结构

```text
012_RISO_STUDIO/
├── 012.html
├── 012.md
├── thumbs/
│   └── 012.jpg
├── preview.mp4
├── prompt-meta.json
├── manifest.json
└── README.md
```

## 复现信息

- 模型名称与版本：N/A
- 迭代轮次：N/A
- 生成日期：N/A
- 温度、seed、top-p 等参数：N/A

以上信息未在源项目或 superdemo 资料中查到，按交付要求如实填写为 N/A。

## 素材与授权

- 默认植物插画为项目内原创 SVG，已内嵌于 `012.html`。
- 未使用外部图片、音频或数据素材。
- 未使用 Skills。
- 交付包不包含密钥、个人信息或桌面杂物。

## Demo 提交表单提醒

- 「是否使用 Skills」：否
- 「是否使用外部素材」：否
- 如后续补充 Prompt 或复现信息，请同步更新 `012.md` 与 `prompt-meta.json`。


## 仓库接入与预览

仓库入口为 `sites/riso-studio/index.html`。从仓库根目录运行 `python3 -m http.server 8080` 后访问 `/sites/riso-studio/`。

- 固定画廊素材：`preview/cover.png` 与 `preview/video.mp4`。
- 原作者录屏移除音轨并启用 faststart，保持画面比例。
- 本次导入核验见 `IMPORT_VERIFICATION.md`；源包、入口哈希及路径映射见 `submission-provenance.json`。
- MR合并后由目标环境维护者选择包含清单、源码及媒体的同一已合并SHA，配置 `STUDIO_TEMPLATE_REF`。
