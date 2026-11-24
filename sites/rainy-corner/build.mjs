import { build } from 'esbuild';
import { writeFile,readFile } from 'node:fs/promises';
const output=process.argv[2]||'听雨街角.html';
const entry=process.argv[3]||'corner-scene.js';
const corner=entry.startsWith('corner-');
const weatherStyles=await readFile(corner?'corner-ui.css':'weather-ui.css','utf8');
const licenses=(await Promise.all(['three','lucide'].map(name=>readFile(`node_modules/${name}/LICENSE`,'utf8')))).join('\n\n').replaceAll('--','—');
const result = await build({entryPoints:[entry],bundle:true,minify:true,write:false,format:'iife',legalComments:'inline'});
// The generated multiline GLSL chunks contain insignificant trailing spaces.
const bundledCode=result.outputFiles[0].text.replace(/[\t ]+$/gm,'');
const title=corner?'听雨街角 · 南山路灵感':'听雨便利店 · 玻璃街角';
const description=corner?'受杭州南山路启发的五店街角：灰砖洋房、赭红店面、梧桐树影。晴天、雨天、雪天三种天气，可点击进入室内漫游。':'听雨便利店 · 玻璃街角。白色灯箱、通透橱窗与上海雨夜。';
const background=corner?'#19394c':'#111b2d';
await writeFile(output,`<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="${background}"><meta name="description" content="${description}"><title>${title}</title><style>*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:${background}}canvas{display:block;width:100%;height:100%;touch-action:none}${weatherStyles}</style></head><body><!-- Third-party notices:\n${licenses}\n--><script>${bundledCode.replaceAll('</script','<\\/script')}</script></body></html>`);
console.log(`Built standalone ${output}`);
