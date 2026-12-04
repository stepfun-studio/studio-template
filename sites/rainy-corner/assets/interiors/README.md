# 复古室内资产

- `interiors.glb`：五间室内，1单位=1米，Y-up。节点 `interior-mart/coffee/diner/bar/room`；查看文件时横向间隔9m，网页将各节点归零放入原店铺。
- `copy.json`：中英文实时纸面标牌。Blender工程的预览标牌为英文，网页按入口语言重绘。
- `textures/`：扫描PBR及衍生低饱和纹理。Poly Haven 的 brown_leather、wood_floor_worn、wood_planks、grey_plaster、fabric_pattern_07、denim_fabric、rusty_metal_04 均为 **CC0**；URL、原图MD5保存在 `texture-sources.json`。https://polyhaven.com/license
- 皮革/木材/石膏/织物色阶是扫描图的着色衍生；水磨石、地毯图案、纸张、屏幕、双语印刷是本项目程序化制作。法线、粗糙度按非颜色数据读取。
- `photos/`：本项目自身店铺门面截图；咖啡、酒吧、待装修工作室各用自己的照片。对应 `shop-photo-*.jpg`。不再使用外部商家的照片。
- `blender/` 中的脚本和布局是可编辑源；`Blender工程/` 中的 `.blend` 为灰模、细节、材质和最终灯光四个真实检查点。材质与最终工程打包了贴图。

网页通过构建时gzip内嵌GLB离线加载，保持原五店外观、双语入口、三天气、漫游和固定白色StepFun拍摄流程。
