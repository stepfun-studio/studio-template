// 打包：src/main.js + src/template.html → 单文件 index.html / attic.html（可直接用 file:// 打开）
// 同一份源码再按 en.mjs 的翻译表替换一遍得到英文版；两种语言都装进同一个入口文件，
// 由 src/lang-boot.js 按语言写入、页内「中文 | EN」原地切换（不跳转、不刷新）
// node build.mjs          生产构建（压缩）
// node build.mjs --watch  开发：源码变动自动重建
import { context, transformSync } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import * as EN from './en.mjs';

const watch = process.argv.includes('--watch');
// 独立 HTML 也完整保留所分发 Three.js 的许可声明：壳顶部一份明文，中英两份文档的 <head> 里各一份。
const license = readFileSync('licenses/three-LICENSE.txt', 'utf8');
const notice = `<!--\nThird-party notice: Three.js 0.187.0\n${license}\n-->`;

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

// 两种语言各自构建出「整栋公寓」与「独立顶楼」两份完整页面，凑齐后写进同一个入口文件的壳里
const docs = {};
const enc = (s) => JSON.stringify(s).replace(/</g, '\\u003c');   // 全部 < 转义：JSON 里出现 </script、<!-- 也不会打断外层 <script>
const shell = (zh, en, boot) => `<!doctype html>\n<meta charset="utf-8">\n${notice}\n<script type="application/json" id="apt-doc-zh">${enc(zh)}</script>\n<script type="application/json" id="apt-doc-en">${enc(en)}</script>\n<script>${boot}</script>\n`;
function emit() {
  if (!docs.zh || !docs.en) return;
  const boot = transformSync(readFileSync('src/lang-boot.js', 'utf8'), { minify: !watch, target: 'es2020', legalComments: 'none' }).code.trim().replace(/<\/script/g, '<\\/script');
  for (const [file, key] of [['index.html', 'main'], ['attic.html', 'solo']]) {
    const out = shell(docs.zh[key], docs.en[key], boot);
    writeFileSync(file, out);
    console.log(`${file}  ${(out.length / 1024).toFixed(0)} KB（中文 ${(docs.zh[key].length / 1024).toFixed(0)} + EN ${(docs.en[key].length / 1024).toFixed(0)}）  ${new Date().toLocaleTimeString()}`);
  }
}

const inline = (lang) => ({
  name: 'inline-html',
  setup(b) {
    b.onEnd((result) => {
      if (result.errors.length) return;
      const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
      let tpl = readFileSync('src/template.html', 'utf8');
      if (lang === 'en') tpl = translate(tpl, EN.HTML, 'template.html').replace(/\/\*[^*]*\p{Script=Han}[^*]*\*\//gu, '');
      const html = tpl.replace('/*__BUNDLE__*/', () => js)
        .replace('</head>', () => `${notice}\n</head>`);
      // 顶楼独立页：同一份代码，body 加 data-solo，换标题与页眉
      let solo = html;
      for (const [a, b] of SOLO[lang](html)) { if (!solo.includes(a)) throw new Error('attic.html 模板替换失败：' + a.slice(0, 40)); solo = solo.replace(a, b); }
      if (lang === 'en') {
        // 残留中文提示（101 汉字家具、701 古典题字是刻意保留的）
        const left = [...new Set(solo.match(/\p{Script=Han}[\p{Script=Han}\s·，。、：；！？「」《》—…0-9]*/gu) || [])];
        console.log(`en 残留中文 ${left.length} 段：${left.join(' | ').slice(0, 1200)}`);
      }
      docs[lang] = { main: html, solo };
      emit();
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
