// 打包：src/main.js + src/template.html → 单文件 index.html（可直接用 file:// 打开）
// node build.mjs          生产构建（压缩）
// node build.mjs --watch  开发：源码变动自动重建
import { context } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const watch = process.argv.includes('--watch');
// 独立 HTML 也完整保留所分发 Three.js 的许可声明。
const license = readFileSync('licenses/three-LICENSE.txt', 'utf8');

const SOLO = [
  ['<title>开发者公寓 · 空间概念草图</title>', '<title>空房间 · 开发者公寓顶楼</title>'],
  ['<body>', '<body data-solo>'],
  [/<header>.*?<\/header>/s.exec(readFileSync('src/template.html', 'utf8'))[0],
    '<header><div class="eyebrow">开发者公寓 / 顶楼 &nbsp; · &nbsp; 独立房间</div><h1>空房间</h1><p>斜顶、圆窗、一颗暖白光点。<br>挑几件家具，把它布置成你的房间。</p><a class="solo-back" id="solo-back" href="index.html#room=9">← 回到整栋公寓</a></header>'],
  ['正在搭建微缩公寓…', '正在把家具搬上顶楼…'],
];
const inline = {
  name: 'inline-html',
  setup(b) {
    b.onEnd((result) => {
      if (result.errors.length) return;
      const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
      const html = readFileSync('src/template.html', 'utf8')
        .replace('/*__BUNDLE__*/', () => js)
        .replace('</head>', () => `<!--\nThird-party notice: Three.js 0.187.0\n${license}\n-->\n</head>`);
      writeFileSync('index.html', html);
      console.log(`index.html  ${(html.length / 1024).toFixed(0)} KB  ${new Date().toLocaleTimeString()}`);
      // 顶楼独立页：同一份代码，body 加 data-solo，换标题与页眉
      let solo = html;
      for (const [a, b] of SOLO) { if (!solo.includes(a)) throw new Error('attic.html 模板替换失败：' + a.slice(0, 40)); solo = solo.replace(a, b); }
      writeFileSync('attic.html', solo);
      console.log(`attic.html  ${(solo.length / 1024).toFixed(0)} KB`);
    });
  },
};

const ctx = await context({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', write: false,
  minify: !watch, sourcemap: watch ? 'inline' : false, target: 'es2020', legalComments: 'none',
  plugins: [inline],
});
if (watch) { await ctx.watch(); console.log('watching src/ …'); }
else { await ctx.rebuild(); await ctx.dispose(); }
