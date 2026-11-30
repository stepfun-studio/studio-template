import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

function bundle({entry, prefix, aliasPrefix = '', htmlPath, cssPath, scriptSrc, config = ''}) {
  const modules = {};
  const aliases = {
    'three': aliasPrefix + 'vendor/three.module.js',
    'three-mesh-bvh': aliasPrefix + 'vendor/bvh.js',
  };

  function collect(file) {
    if (Object.hasOwn(modules, file)) return;
    modules[file] = '';
    let code = fs.readFileSync(path.join(root, file), 'utf8');
    code = code.replace(/(^\s*import\s+(?:[^;'"`]*?\s+from\s*)?)(['"])([^'"]+)\2/gm, (_, head, quote, spec) => {
      const resolved = aliases[spec] ?? (spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)) : null);
      if (!resolved || resolved.startsWith('../')) throw new Error(`Cannot resolve ${spec} from ${file}`);
      collect(resolved);
      return head + quote + prefix + resolved + quote;
    });
    modules[file] = code;
  }

  collect(entry);
  let html = fs.readFileSync(htmlPath, 'utf8');
  html = html.replace(/<link rel="stylesheet" href="[^"]+">/, () => '<style>' + fs.readFileSync(cssPath, 'utf8') + '</style>');
  html = html.replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
  const json = JSON.stringify(modules).replace(/</g, '\\u003c');
  const loader = `${config}<script type="application/json" id="bundled-modules">${json}</script><script>(()=>{const modules=JSON.parse(document.getElementById('bundled-modules').textContent),imports={};for(const [file,code]of Object.entries(modules))imports[${JSON.stringify(prefix)}+file]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports});document.head.appendChild(map);const main=document.createElement('script');main.type='module';main.textContent=${JSON.stringify('import "' + prefix + entry + '";')};document.body.appendChild(main)})();</script>`;
  html = html.replace(`<script type="module" src="${scriptSrc}"></script>`, () => loader);
  return html;
}

const night = bundle({
  entry: 'js/night/presentation.js',
  prefix: 'night/',
  aliasPrefix: 'js/night/',
  htmlPath: path.join(root, 'js/night/index.html'),
  cssPath: path.join(root, 'js/night/style.css'),
  scriptSrc: './presentation.js',
});

const assets = {nightHTML: night};
for (const name of ['dusk']) assets[name] = 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'assets', name + '.webp')).toString('base64');
const config = '<script>window.JOURNEY_ASSETS=' + JSON.stringify(assets).replace(/</g, '\\u003c') + ';</script>';

let html = bundle({
  entry: 'js/app.js',
  prefix: 'journey/',
  htmlPath: path.join(root, 'index.html'),
  cssPath: path.join(root, 'css/style.css'),
  scriptSrc: './js/app.js',
  config,
});

const licenses = ['THREE', 'BVH', 'CSG']
  .map(name => name + '\n' + fs.readFileSync(path.join(root, 'js/night/vendor', name + '-LICENSE.txt'), 'utf8'))
  .join('\n');
html = html.replace('</head>', '<!-- ' + licenses.replace(/-->/g, '-- >') + ' --></head>');

const out = path.join(root, 'demo02-chiru-floating-realm.html');
fs.writeFileSync(out, html);
console.log(out);
