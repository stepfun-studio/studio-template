# 04 · 来棵圣诞树吧！/ Christmas Wonderland

画廊模板 ID 为 `christmas-wonderland`，目录为 `sites/christmas-wonderland/`，分类为「3D」（`games`）。与原始交付编号相同的《末班车之前》（`sites/before-the-last-tram/`）使用不同目录；本模板保留 `04.html`、`04.md`、`thumbs/04.jpg` 等原始文件名。

一款纯黑星空下的粒子圣诞树互动网页。用户可上传自己和朋友的照片，制作双面相框挂饰，拖到树上、切换树色、点亮灯光，并导出个性化圣诞海报。

## 运行方式

### 直接运行

双击 `index.html` 或 `04.html` 即可运行。HTML 已内联 CSS、JavaScript、Canvas/WebGL 渲染逻辑与奶蛙图片，无需联网、构建或启动服务器。

### 本地静态服务（可选）

在本目录运行：

```bash
python3 -m http.server 8080
```

然后访问 `http://localhost:8080/`。

## 构建与源码

- 无构建步骤。
- 入口：`index.html`。
- 可编辑单文件备份：`04.html`，与 `index.html` 内容一致。
- 运行依赖：现代浏览器的 Canvas 2D、WebGL、Pointer Events 与 Web Audio API。
- 不使用后端、CDN、在线字体或外部运行时资源。

## 交互说明

1. 在左侧选择六种预设树色，或使用三个颜色选择器自定义颜色。
2. 选择五种立体星形树顶饰。
3. 点击 `ADD YOUR PHOTO / 添加照片`，上传 JPG、PNG 或 WEBP。
4. 拖动、缩放并裁切照片，选择水晶、镀铬、拍立得或全息相框。
5. 将装饰拖到树上；点击后可移动、缩放、旋转、复制、编辑或删除。
6. 拖动空白区域环绕树体，滚轮或双指缩放。
7. 点击 `LIGHT UP` 点灯，收集星星并解锁奖励。
8. 点击 `SAVE MY TREE` 编辑祝福语并导出 1600×2000 PNG 海报。

## 文件结构

```text
04/
├── index.html               # 网站入口，自包含单文件
├── 04.html                  # 同名独立交付版本
├── 04.md                    # 最终版复现 Prompt
├── prompt-meta.json         # 复现参数
├── manifest.json            # 作品信息
├── thumbs/04.jpg            # 作品卡片缩略图
├── preview.mp4              # 独立交互预览备份
├── preview/
│   ├── cover.png            # 1280×720 画廊封面
│   └── video.mp4            # 12 秒画廊预览视频
├── assets/
│   └── milk-frog.png        # 用户提供的奶蛙挂饰原图
└── README.md
```

## 预览素材

- `preview/cover.png`：真实可解码 PNG，1280×720，16:9，约 517 KiB。
- `preview/video.mp4`：H.264、无音轨、faststart，1280×720，16:9，12 秒，约 1.44 MiB。
- 封面与视频均展示当前版本的真实作品，不包含密钥、个人信息或桌面杂物。

## 适配与测试

- 已完成 Chrome 真实浏览器与 320 / 390 / 768 / 844 / 1440 px 响应式回归。
- 已验证照片上传、裁切、正反面挂饰、拖拽装饰、撤销重做、点灯、语言切换与 PNG 导出。
- Edge 与 Safari 未在当前环境单独执行，建议提交前按目标浏览器清单各做一次快速验收。

## 隐私

所有照片仅通过 File API、Object URL 与 Canvas 在当前设备内存中处理，不上传到服务器。重置或关闭页面后，照片数据不会保留。

## 素材与授权

- 未使用 Skills。
- 奶蛙 / Milk Frog 挂饰图片由用户在制作对话中提供，原图保存于 `assets/milk-frog.png`，未使用第三方图库。
- 其余视觉元素、粒子系统、交互逻辑与音效均为程序化生成。
- 页面不依赖在线字体、CDN、外部图片、外部音频或外部链接。
- 如需商业公开发布，请确认用户提供的奶蛙素材拥有相应授权，或替换为自有版权素材。

## 已知限制

- 音频需要用户主动开启，且依赖浏览器 Web Audio 支持。
- WebGL 不可用时会使用 Canvas 2D 可见性底层，粒子密度会相应降低。
- 预览视频用于展示核心交互，不替代完整浏览器验收。
