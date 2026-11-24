import { copyFile, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

// Export the editable sources and an offline entry for the Studio catalog.
const source=dirname(fileURLToPath(import.meta.url));
if(!process.argv[2])throw new Error('Usage: node export-template.mjs <template-directory> [--update]');
const target=resolve(process.argv[2]);
try{await access(join(target,'index.html'));if(!process.argv.includes('--update'))throw new Error('Destination already contains index.html; use --update to explicitly refresh the editable package.');}
catch(error){if(error.code!=='ENOENT')throw error;}
await mkdir(join(target,'licenses'),{recursive:true});
const files=['architecture.js','build.mjs','icons.js','kit.js','corner-data.js','corner-interiors.js','corner-massing.js','corner-navigation.js','corner-props.js','corner-scene.js','corner-ui.css','corner-ui.js','nanshan-materials.js','nanshan-architecture.js','nanshan-greenery.js','nanshan-street.js','nanshan-model.js','nanshan-weather.js','export-template.mjs'];
for(const name of files)await copyFile(join(source,name),join(target,name));
const pkg=JSON.parse(await readFile(join(source,'package.json'),'utf8'));
pkg.name='tingyu-neighborhood';pkg.scripts.build='node build.mjs index.html';
await writeFile(join(target,'package.json'),JSON.stringify(pkg,null,2)+'\n');
await writeFile(join(target,'README.md'),'# 听雨街角 · 南山路灵感可编辑包\n\n直接打开 `index.html`，可离线查看五店街角。点击建筑或底部店名进入室内，拖动环视，WASD / 方向键或屏幕方向按钮行走。返回街区按钮 / Esc 恢复原视角。右上角选择晴天、雨天或雪天；可环绕街区及下载 PNG。默认雨天。减少动态效果模式显示静态雨雪并立即切换天气。\n\n修改后运行 `npm ci`、`npm run build` 重建 `index.html`。`corner-data.js` 定义店名、位置及楼高；`nanshan-architecture.js` / `nanshan-street.js` 定义建筑和街景；`nanshan-materials.js` / `nanshan-greenery.js` 定义材质与植被；`nanshan-weather.js` 定义雨、雪、湿地倒影和积雪；`corner-interiors.js` 为室内及碰撞；`corner-navigation.js` 为漫游；`corner-ui.css` 为界面样式。\n\n这是参考杭州南山路照片的艺术化街区，不是实测复原。每间店首层可进入，上层是外观建筑。待开发房间尚未装修成第五家营业店。使用支持 WebGL 2 的浏览器。第三方许可位于 `licenses/`。\n');
const lock=JSON.parse(await readFile(join(source,'package-lock.json'),'utf8'));
lock.name=pkg.name;lock.packages[''].name=pkg.name;
await writeFile(join(target,'package-lock.json'),JSON.stringify(lock,null,2)+'\n');
for(const name of ['three','lucide'])await copyFile(join(source,'node_modules',name,'LICENSE'),join(target,'licenses',`${name}-LICENSE.txt`));
execFileSync(process.execPath,['build.mjs',join(target,'index.html')],{cwd:source,stdio:'inherit'});
console.log(`Exported editable template to ${target}`);
