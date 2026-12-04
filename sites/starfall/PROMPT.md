# STARFALL 可复用创作说明

> 本文件根据现有作品整理，用于后续 Agent 继续修改与复现；不是最初对话中的原始 Prompt。

## 创作意图

制作一件可以在水面上谱曲的音画交互作品：用户放置的每颗星星同时是一个音符、一次落水动作和一道涟漪。横向位置决定节奏，纵向位置选择六种合成声部。四小节循环让简单的点击逐渐长成一段可见、可听的旋律。

## 必须保留的核心体验

- 隐藏的 6×8 网格：横向 8 个节奏步，纵向 6 种声音。
- 点击/触摸添加，再次点击同一位置取消。
- 星星坠落、落水、发声、闪光与涟漪同步。
- 96 BPM 默认速度、四小节循环、Cm–A♭–E♭–B♭ 默认和弦。
- 水波必须驱动底部照片的运动、局部折射与透视变化，而不是只叠加圆环。
- Compose 面板默认收起，提供 Harmony、Tempo、Resonance 与恢复默认。
- 播放中修改和弦或速度时不能出现重复触发、重音丢失或时间漂移。
- WebGL 不可用时保留 Canvas 2D 降级。
- 支持鼠标、触控与 `prefers-reduced-motion`。
- 支持的浏览器可录制并导出音画。

## 可替换参数

- `js/config.js`
  - `DEFAULT_BPM`：默认速度。
  - `MIN_BPM` / `MAX_BPM`：速度范围。
  - `DEFAULT_RESONANCE`：默认空间感。
  - `CHORD_LIBRARY`：可选和弦。
  - `DEFAULT_CHORD_NAMES`：四小节默认进行。
  - `VOICES`：六种声部的音区、动机、音色、声像、衰减与视觉参数。
  - `WAVE_SLOTS`、`MAX_WAVES`、`MAX_FALLING`：性能上限。
  - `WATER_TEXTURE_SRC`：水面图片路径。
- `styles.css`
  - CSS 颜色变量、字体、面板尺寸、按钮与响应式布局。
- `index.html`
  - 标题、品牌名、提示文案与控件标签。
- `assets/water-reference.png`
  - 水下/倒影 photographic plate。

## 架构约定

- `index.html` 是唯一入口，按固定顺序加载 `js/` 下的经典脚本。
- 所有音乐时间来自 `AudioContext.currentTime`；`scheduler.js` 负责 lookahead 排程。
- `transport.js` 保存真实播放位置与排程游标，暂停恢复必须跟随真实位置。
- `water.js` 与 `star-system.js` 共享同一波场坐标约定：归一化 CSS 空间，Y 向下。
- `recorder.js` 将水面与星星两个 Canvas 合成后录制，并从主音频总线取得声音。

## 修改后的验收清单

- 静态服务下从 `/sites/starfall/` 打开，CSS、JS、图片均无 404。
- 点击添加/取消、播放/暂停、静音、清空正常。
- Compose 开合、四小节和弦、速度、Resonance 与重置正常。
- 播放中改和弦/速度后无重复音符、重音丢失或节奏漂移。
- WebGL 与禁用 WebGL 两种路径都能显示照片与水波。
- 手机宽度下控件不溢出，触控可添加/取消音符。
- 录制可开始、停止、导出，导出文件可播放。
- 若外观变化，同步更新 `preview/cover.png` 与 `preview/video.mp4`。
