# 《糖晶都市》实际使用 Skills

本作品在生成、迭代与验收过程中调用了以下 Agent Skills。为便于开源复现，已将各 Skill 的完整说明与引用文件按原目录结构复制到本目录；`.git`、`.cache` 与 `node_modules` 未纳入。

| Skill | 主要用途 |
| --- | --- |
| `threejs-3d-scene` | 搭建实时 3D 场景、城市与果冻球整体结构 |
| `threejs-interaction` | 鼠标/触屏拖拽、旋转、缩放与回弹交互 |
| `threejs-shaders` | 果冻边缘光、焦散、天空与自定义着色器 |
| `threejs-postprocessing` | 泛光、色调映射与移轴景深 |
| `threejs-materials` | 透射玻璃、建筑、道路与车辆材质 |
| `threejs-animation` | 车辆循环、回弹与动态天气动画 |
| `threejs-lighting` | 昼夜光照、内部主光与轮廓光 |
| `threejs-textures` | 程序化纹理与材质贴图思路 |
| `threejs-geometry` | 球体、道路、建筑与圣诞树几何 |
| `impeccable` | 桌面悬浮布局、手机适配与视觉精修 |

## 说明

- Skills 属于制作工具，不是作品运行时外部素材。
- 作品运行时不加载这些 Skill 文件。
- Three.js 0.170.0 的 MIT 许可位于 `03_源文件+运行/项目源码/THREE-LICENSE.txt`。
