// 打包：src/main.js + src/template.html → 单文件 index.html / attic.html（可直接用 file:// 打开）
// 同一份源码再按 en.mjs 的翻译表替换一遍 → 英文版 en/index.html、en/attic.html
// node build.mjs          生产构建（压缩）
// node build.mjs --watch  开发：源码变动自动重建
import { context } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';
import * as EN from './en.mjs';

const watch = process.argv.includes('--watch');
// 独立 HTML 也完整保留所分发 Three.js 的许可声明（中英四个入口都带）。
const license = readFileSync('licenses/three-LICENSE.txt', 'utf8');

const header = (html) => /<header>.*?<\/header>/s.exec(html)[0];
// 独立顶楼换掉整段标题，但语言切换要留着：从原标题里取出来放回新标题末尾
const withLang = (html, h) => h.replace('</header>', /<nav class="lang".*?<\/nav>/s.exec(html)[0] + '</header>');
const SOLO = {
  zh: (html) => [
    ['<title>开发者公寓 · 空间概念草图</title>', '<title>空房间 · 开发者公寓顶楼</title>'],
    ['<body>', '<body data-solo>'],
    [header(html), withLang(html, '<header><div class="eyebrow">开发者公寓 / 顶楼 &nbsp; · &nbsp; 独立房间</div><h1>空房间</h1><p>斜顶、圆窗、一颗暖白光点。<br>挑几件家具，把它布置成你的房间。</p><a class="solo-back" id="solo-back" href="index.html#room=9">← 回到整栋公寓</a></header>')],
    ['正在搭建微缩公寓…', '正在把家具搬上顶楼…'],
  ],
  en: (html) => [
    [/<title>.*?<\/title>/.exec(html)[0], EN.SOLO_TITLE],
    ['<body>', '<body data-solo>'],
    [header(html), withLang(html, EN.SOLO_HEADER)],
    ['Building the miniature apartments…', EN.SOLO_LOADING],
  ],
};

// 按表替换：每条原文都必须在原始文本里出现；长的先换，避免短词先把长句拆坏
function translate(text, pairs, where) {
  for (const [a] of pairs) if (!text.includes(a)) throw new Error(`英文版替换失败（${where}）：${a.slice(0, 60)}`);
  for (const [a, b] of [...pairs].sort((x, y) => y[0].length - x[0].length)) text = text.split(a).join(b);
  return text;
}
const enSource = {
  name: 'en-source',
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/][^\\/]+\.js$/ }, (args) => {
      const f = basename(args.path), pairs = EN.SRC[f];
      let code = readFileSync(args.path, 'utf8');
      if (pairs) code = translate(code, pairs, f);
      if (EN.STRIP_COMMENTS.includes(f)) code = code.replace(/[ \t]*\/\/[^\n]*\p{Script=Han}[^\n]*/gu, '');
      return { contents: code, loader: 'js' };
    });
  },
};

const inline = (lang) => ({
  name: 'inline-html',
  setup(b) {
    b.onEnd((result) => {
      if (result.errors.length) return;
      const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
      let tpl = readFileSync('src/template.html', 'utf8');
      if (lang === 'en') tpl = translate(tpl, EN.HTML, 'template.html').replace(/\/\*[^*]*\p{Script=Han}[^*]*\*\//gu, '');
      const html = tpl.replace('/*__BUNDLE__*/', () => js)
        .replace('</head>', () => `<!--\nThird-party notice: Three.js 0.187.0\n${license}\n-->\n</head>`);
      const dir = lang === 'en' ? 'en/' : '';
      if (dir) mkdirSync(dir, { recursive: true });
      writeFileSync(dir + 'index.html', html);
      console.log(`${dir}index.html  ${(html.length / 1024).toFixed(0)} KB  ${new Date().toLocaleTimeString()}`);
      // 顶楼独立页：同一份代码，body 加 data-solo，换标题与页眉
      let solo = html;
      for (const [a, b] of SOLO[lang](html)) { if (!solo.includes(a)) throw new Error('attic.html 模板替换失败：' + a.slice(0, 40)); solo = solo.replace(a, b); }
      writeFileSync(dir + 'attic.html', solo);
      console.log(`${dir}attic.html  ${(solo.length / 1024).toFixed(0)} KB`);
      if (lang === 'en') {
        // 残留中文提示（101 汉字家具、701 古典题字是刻意保留的）
        const left = [...new Set(solo.match(/\p{Script=Han}[\p{Script=Han}\s·，。、：；！？「」《》—…0-9]*/gu) || [])];
        console.log(`en 残留中文 ${left.length} 段：${left.join(' | ').slice(0, 1200)}`);
      }
    });
  },
});

const opts = {
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', write: false,
  minify: !watch, sourcemap: watch ? 'inline' : false, target: 'es2020', legalComments: 'none',
};
const ctxs = [
  await context({ ...opts, plugins: [inline('zh')] }),
  await context({ ...opts, charset: 'utf8', plugins: [enSource, inline('en')] }),
];
if (watch) { for (const c of ctxs) await c.watch(); console.log('watching src/ …'); }
else { for (const c of ctxs) { await c.rebuild(); await c.dispose(); } }
