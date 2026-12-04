# 羚迁浮境 · Chiru Floating Realm

一件以藏羚羊迁徙为线索的交互式三维网页艺术作品。观众从暮色公路进入暖灰雪夜，通过控水、接通转桥、等待车辆礼让和点亮山门，带领三只藏羚羊穿越悬浮中式建筑群。

## 入口与运行

### 源码入口

直接使用静态服务器打开本目录：

```bash
python3 -m http.server 8080
```

然后访问：

```text
http://localhost:8080/
```

源码入口为 `index.html`。不要用 `file://` 直接打开模块化源码。

### 自包含版本

`demo02-chiru-floating-realm.html` 是构建后的单文件版本，可直接双击打开。它内嵌脚本、样式和傍晚图像，不需要联网。

### 重新构建

需要 Node.js 18 或更高版本，无第三方 npm 依赖：

```bash
node build.mjs
```

脚本读取 `index.html`、`css/`、`js/`、`assets/` 与 `vendor/`，覆盖生成 `demo02-chiru-floating-realm.html`。

## 文件结构

```text
demo02-chiru-floating-realm/
├── index.html                         # 模块化源码入口
├── css/style.css                      # 傍晚场景与页面样式
├── js/app.js                          # 场景切换、傍晚动画、截图
├── js/models.js                       # 藏羚羊与车辆模型
├── js/night/index.html                # 雪夜场景入口
├── js/night/style.css                 # 雪夜界面样式
├── js/night/app.js                    # 雪夜状态机、相机、交互
├── js/night/presentation.js           # 父子页面消息与可见性
├── js/night/architecture.js           # 建筑、通路、机关与碰撞
├── js/night/inhabitants.js            # 羊群、车流、雪与云雾
├── js/night/landscape.js              # 山体、远山与环境
├── js/night/capture.js                # 截图导出
├── js/night/vendor/                   # 雪夜本地依赖与许可证
├── vendor/three.module.js             # 傍晚场景 Three.js
├── assets/dusk.webp                   # 傍晚场景图像
├── build.mjs                          # 单文件构建脚本
├── demo02-chiru-floating-realm.html   # 自包含构建产物
├── demo02-chiru-floating-realm.md     # 最终可复现 Prompt
├── PROMPT.md                          # 原始创作 Prompt 整理版
├── prompt-meta.json                   # 复现参数与可替换项
├── manifest.json                      # 作品元数据
├── preview/cover.png                  # 16:9 封面
├── preview/video.mp4                  # 16:9 无声预览视频
├── preview.mp4                        # 同内容便捷副本
├── thumbs/demo02-chiru-floating-realm.jpg
└── THIRD_PARTY_NOTICES.md
```

## 如何修改

### 换主题或配色

- 页面与傍晚场景：`css/style.css`
- 雪夜界面：`js/night/style.css`
- 雪夜灯光、雾、曝光与相机：`js/night/app.js`
- 建筑材质与灯光：`js/night/architecture.js`
- 环境与远山：`js/night/landscape.js`

修改后运行 `node build.mjs` 更新自包含版本。

### 换文案或内容

- 页面结构与规则文案：`index.html`
- 雪夜规则与界面文案：`js/night/index.html`
- 作品元数据：`manifest.json`
- 画廊登记：仓库根目录 `catalog.json`

### 换素材

- 傍晚图像：`assets/dusk.webp`
- 模型与建筑：`js/models.js`、`js/night/architecture.js`
- 羊群、车辆、雪与云雾：`js/night/inhabitants.js`
- 本地依赖：`vendor/`、`js/night/vendor/`

替换素材时保持文件名、相对路径和大小写一致，并确认许可。

### 改交互

- 傍晚到雪夜切换、自动迁徙入口、截图：`js/app.js`
- 雪夜状态机、机关、车流礼让、双视角、跟随羊群：`js/night/app.js`
- 父子页面消息与后台恢复：`js/night/presentation.js`
- 路径、碰撞与机关几何：`js/night/architecture.js`

## 操作

- 下滑进入雪夜，左上角箭头返回傍晚。
- `A` 自动迁徙／暂停。
- `V` 第一／第三视角。
- `R` 重新开始。
- `H` 规则说明。
- `P` 保存 4K 长边截图。
- 第三视角拖动旋转，右键或 Shift＋拖动平移，滚轮缩放。
- 触屏单指旋转、双指平移与缩放；手机端靶心按钮可跟随羊群。

## 依赖与限制

- 运行依赖：支持 WebGL2、Pointer Events 与 `<dialog>` 的现代浏览器。
- 构建依赖：Node.js 18+，仅使用内置模块。
- 第三方运行库：Three.js r170、three-mesh-bvh、CSG，均已随源码提交并保留许可证。
- 无后端、无登录、无数据上传、无音频。
- 随机飘雪会随时间变化，不同浏览器与 GPU 可能存在渲染差异。
- 已在 Chromium 桌面、手机竖屏与横屏完成自动化验收；Safari 真机与真实手机 GPU 性能未验证。

## 素材与许可

- 作品基础素材来自用户提供的 `demo02` 素材包。
- 第三方库许可证见 `vendor/` 与 `js/night/vendor/`。
- 字体使用系统字体栈，不加载外部字体文件。
- 预览素材展示本目录中的真实作品，不含密钥、个人信息或无关桌面内容。
