# 纸上花事 · Poetry in Bloom

《纸上花事》是一款融合诗歌文学、植物美学与数字交互的响应式创意网站。作品以“每一行字，都是一朵花的往事”为核心理念，将中英文诗歌阅读转化为“一笔一花”的互动种植体验。

## 运行方式

仓库根目录是可直接部署的静态构建产物，无需安装依赖：

```bash
cd sites/poetry-in-bloom
python3 -m http.server 8080
```

然后访问 `http://localhost:8080/`。也可以把本目录直接放到任意静态网站服务器上。

完整源码位于 `source/`，开发与构建方式：

```bash
cd source
npm install
npm run dev
npm run build -- --base=./
```

## 依赖

- 静态运行版本：无运行时依赖。
- 源码开发：Node.js 20+、React 19、TypeScript、Vite 7。
- 植物生长拟音由 Web Audio API 在浏览器内合成，不请求外部音频文件。

## 演示与真实业务边界

- 本作品是纯前端交互演示，不包含账号、支付、后台管理或数据上传。
- 诗歌选择、种植进度和花卉选择保存在浏览器 `localStorage` 中，不会跨设备同步。
- “拍照留念”使用浏览器本地画布导出图片，不会上传到服务器。
- 预览视频和封面仅用于画廊展示，不是网站运行依赖。

## 已知限制

- 清除浏览器站点数据后，本地种植进度会丢失。
- 不同浏览器对 SVG 滤镜、Web Audio 和画布导出的支持略有差异。
- 中文汉字使用 Hanzi Writer / Make Me a Hanzi 的逐笔画 SVG 数据；英文使用项目内生成的笔画目标。
- 当前诗歌库固定为 10 首，新增诗歌需要同步补充笔画数据与目标配置。

## 素材与许可

- 诗歌文本：中文古典诗词与英文公版诗作。
- 汉字笔画数据：[Hanzi Writer Data](https://github.com/chanind/hanzi-writer-data)，来源于 [Make Me a Hanzi](https://github.com/skishore/makemeahanzi)，遵循 Arphic Public License。
- 字体：Songti SC 与 Baskerville 的展示用子集，字体权利归各自权利人所有。
- 花卉、宣纸纹理与界面图形：本作品原创资源。
- 第三方资源详细说明见本模板的 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

## 预览素材

- `preview/cover.png`：1280 × 720，独立 PNG。
- `preview/video.mp4`：1280 × 720，H.264，无音轨，faststart，约 10 秒。

封面与视频均展示同一静态构建版本，可在合并前用于画廊预览。
