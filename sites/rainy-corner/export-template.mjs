import {copyFile,cp,mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

const source=dirname(fileURLToPath(import.meta.url));
if(!process.argv[2])throw new Error('Usage: node export-template.mjs <template-directory> [--update]');
const target=resolve(process.argv[2]);
try{await access(join(target,'index.html'));if(!process.argv.includes('--update'))throw new Error('Destination already contains index.html; use --update to refresh it.');}
catch(error){if(error.code!=='ENOENT')throw error;}
await mkdir(join(target,'licenses'),{recursive:true});
const files=['architecture.js','build.mjs','icons.js','kit.js','corner-capture.js','corner-capture-brand.js','corner-capture-renderer.js','corner-i18n.js','corner-data.js','corner-interiors.js','corner-massing.js','corner-navigation.js','corner-props.js','corner-scene.js','corner-ui.css','corner-ui.js','nanshan-materials.js','nanshan-architecture.js','nanshan-greenery.js','nanshan-street.js','nanshan-model.js','nanshan-weather.js','interior-runtime.js','interior-occlusion.js','export-template.mjs'];
for(const name of files)await copyFile(join(source,name),join(target,name));
await mkdir(join(target,'assets','stepfun'),{recursive:true});
for(const name of ['wordmark-white.svg','README.md'])await copyFile(join(source,'assets','stepfun',name),join(target,'assets','stepfun',name));
for(const folder of ['assets/interiors','blender','Blender工程'])await cp(join(source,folder),join(target,folder),{recursive:true,filter:path=>!path.endsWith('.blend1')&&!path.includes('__pycache__')&&!path.endsWith('nanshan-photo.jpg')});
const pkg=JSON.parse(await readFile(join(source,'package.json'),'utf8'));
pkg.name='curators-house';pkg.scripts.build='node build.mjs index.html';
await writeFile(join(target,'package.json'),JSON.stringify(pkg,null,2)+'\n');
const lock=JSON.parse(await readFile(join(source,'package-lock.json'),'utf8'));lock.name=pkg.name;lock.packages[''].name=pkg.name;
await writeFile(join(target,'package-lock.json'),JSON.stringify(lock,null,2)+'\n');
for(const name of ['three','lucide'])await copyFile(join(source,'node_modules',name,'LICENSE'),join(target,'licenses',`${name}-LICENSE.txt`));
await writeFile(join(target,'README.md'),`# 主理人小屋 / Curator’s House

直接打开唯一入口 **index.html**，或将本目录部署到HTTP子目录。右上角 **EN / 中文** 按钮即时切换界面、提示、门头与菜单，不刷新页面，保留当前店铺、视角、天气、录像和下载结果。语言保存在本地；URL参数 \`?lang=en\` / \`?lang=zh-CN\` 可指定初始语言。门面照片里的原始招牌属于照片内容。

## 操作
- 街区拖动旋转、滚轮缩放、右键平移，点击建筑、编号或底部店名进入首层；WASD、方向键或屏幕按钮行走。Esc / 返回按钮恢复原街区视角。
- 晴、雨、雪切换保持镜头；默认雨天。环绕按钮浏览街区。减少动态效果时雨雪静止、进出即时切换。
- 第五间标注“待装修 / To Renovate”，保留旧工作室陈设；上层仅作外观。

## 拍照录像
拍摄面板只有拍照/录像。照片和视频固定960×1280（3:4），自动把完整版白色StepFun标识写入左下角；独立竖幅相机，不拉伸、不黑边、不改变网页镜头。下载PNG或最长约60秒的无声视频，MP4优先、WebM回退。可播放、seek和下载；录像期间可换语言、天气、店铺和窗口尺寸。切后台结束并保留录像；重拍或离页释放临时资源。没有摄像头/麦克风权限请求。

## 编辑与构建
运行 \`npm ci\`、\`npm run build\` 重建唯一入口。\`corner-i18n.js\` 管理实时语言与词典，\`assets/interiors/copy.json\` 管理店内菜单；既有Canvas纹理原位重绘，不重建场景。\`corner-data.js\` 管理五店布局，\`nanshan-*.js\` 管理外观/街景/天气，\`interior-runtime.js\` 加载内嵌GLB并装配窗光和碰撞，\`corner-navigation.js\` 管理漫游，\`corner-capture*.js\` 管理竖幅拍摄。

## Blender与材质
\`Blender工程/\` 包含灰模、细节、材质、最终灯光四个工程；最终为 \`04-final.blend\`，43张贴图已打包。模型1单位=1米，咖啡/酒吧/工作室相框使用各店自己的门面截图。\`blender/interior-layout.json\` 共用家具和碰撞数据。

Blender5.2.1：\`--background --python blender/make-interiors.py -- --stage final\` 重建最终工程与GLB；\`--background Blender工程/04-final.blend --python blender/render-final.py\` 渲染五店；\`--background --python blender/verify-interiors.py\` 回读验收。macOS使用应用内部可执行文件。已附优化贴图，无需下载即可建模；重做贴图使用 \`python3 blender/prepare-textures.py\`（Pillow、NumPy、curl）。Cycles与网页实时光照有所区别。

沙发毯子按实际坐垫表面与前沿轮廓垂落，待装修、咖啡店和酒吧三处共用修正后的几何。\`--background Blender工程/04-final.blend --python-exit-code 1 --python blender/verify-sofa-throws.py\` 检查加厚后的毯子与沙发各部件是否相交；检查导出GLB使用 \`--background --python-exit-code 1 --python blender/verify-sofa-throws.py -- --glb\`，结果写入 \`验收/室内精修/\`。

## 许可与边界
Three.js0.170.0 MIT；Lucide0.468.0 ISC / inherited Feather MIT，完整许可在 \`licenses/\` 并内嵌HTML。Poly Haven扫描PBR为CC0，URL与校验值见 \`assets/interiors/texture-sources.json\`。本项目自产门面截图，系统字体不分发。StepFun标识保留用户提供的SVG，品牌权利归原所有者；应用整体代码许可未另行指定。

需支持WebGL2与DecompressionStream的现代浏览器，GLB gzip内嵌，离线可用。室内按既有门窗与用途推定，非实测复原。手机视口已验证，真实手机性能及其他浏览器尚未实机验收。上架封面/视频若存在仅为画廊素材，不是运行依赖。

## English quick start
Open **index.html**, then use the **EN / 中文** button to change language in place. It updates the interface and scene signs while preserving the active shop, camera, weather, recording and existing download. The preference is stored locally; \`?lang=en\` sets the initial language. Walk with WASD/arrows, use Esc to return, and export portrait PNG or silent MP4/WebM with the full white StepFun logo. Run \`npm ci\` and \`npm run build\` to rebuild this single bilingual template. Four editable Blender checkpoints, a meter-scale GLB and texture credits are included.
`);
execFileSync(process.execPath,['build.mjs',join(target,'index.html')],{cwd:source,stdio:'inherit'});
console.log(`Exported single bilingual template to ${target}`);
