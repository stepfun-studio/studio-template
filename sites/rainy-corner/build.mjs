import { build } from 'esbuild';
import { writeFile,readFile } from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
const output=process.argv[2]||'主理人小屋.html';
const entry=process.argv[3]||'corner-scene.js';
const corner=entry.startsWith('corner-');
const locale=process.argv[4]||'zh-CN';
if(!['zh-CN','en'].includes(locale))throw new Error('Locale must be zh-CN or en');
const weatherStyles=await readFile(corner?'corner-ui.css':'weather-ui.css','utf8');
const licenses=(await Promise.all(['three','lucide'].map(name=>readFile(`node_modules/${name}/LICENSE`,'utf8')))).join('\n\n').replaceAll('--','—');
async function buildEntry(output,locale){
const en=corner&&locale==='en';
const packedInteriors={name:'embedded-compressed-glb',setup(b){b.onLoad({filter:/\.glb$/},async({path})=>({contents:`export default ${JSON.stringify(gzipSync(await readFile(path),{level:9}).toString('base64'))}`,loader:'js'}));}};
const result = await build({entryPoints:[entry],bundle:true,minify:true,write:false,format:'iife',legalComments:'inline',loader:{'.svg':'text'},plugins:[packedInteriors],define:{__TINGYU_EN__:String(en)}});
// The generated multiline GLSL chunks contain insignificant trailing spaces.
const bundledCode=result.outputFiles[0].text.replace(/[\t ]+$/gm,'');
const title=en?'Curator’s House':corner?'主理人小屋':'听雨便利店 · 玻璃街角';
const description=en?'Explore five vintage shops, switch between Chinese and English, change the weather and capture the moment.':corner?'走进五家复古小店，随时切换中英文、晴雨雪与拍照录像。':'听雨便利店 · 玻璃街角。白色灯箱、通透橱窗与上海雨夜。';
const background=corner?'#19394c':'#111b2d';
await writeFile(output,`<!doctype html><html lang="${en?'en':'zh-CN'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${background}"><meta name="description" content="${description}"><title>${title}</title><style>*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:${background}}canvas{display:block;width:100%;height:100%;touch-action:none}${weatherStyles}</style></head><body><!-- Third-party notices:\n${licenses}\n--><script>${bundledCode.replaceAll('</script','<\\/script')}</script></body></html>`);
console.log(`Built standalone ${output}`);
}
await buildEntry(output,locale);
