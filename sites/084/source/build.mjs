import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.dirname(fileURLToPath(import.meta.url));
const source = await fs.readFile(path.join(root, 'source.html'), 'utf8');
const moduleMatch = source.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!moduleMatch) throw new Error('Module script not found');
await fs.writeFile(path.join(root, '.app.mjs'), moduleMatch[1]);
const result = await build({
  entryPoints: [path.join(root, '.app.mjs')],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: 'es2020',
  legalComments: 'inline',
  plugins: [{
    name: 'local-three',
    setup(build) {
      build.onResolve({ filter: /^three$/ }, () => ({ path: path.join(root, 'cdn/build/three.module.js') }));
      build.onResolve({ filter: /^three\/addons\// }, (args) => ({ path: path.join(root, 'cdn/examples/jsm', args.path.slice('three/addons/'.length)) }));
    }
  }]
});
const bundle = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const license = '/*! Three.js 0.180.0 | MIT License | Copyright (c) 2010-2026 three.js authors | https://threejs.org */\n';
let html = source
  .replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, `<script>\n${license}${bundle}\n</script>`);
html = html.replace('</head>', '  <!-- Three.js is bundled inline under the MIT license. No network connection is required. -->\n  </head>');
await fs.writeFile(path.join(root, 'index.html'), html);
await fs.rm(path.join(root, '.app.mjs'), { force: true });
console.log(`Built ${path.join(root, 'index.html')}`);
