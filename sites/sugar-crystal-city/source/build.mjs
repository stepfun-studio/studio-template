import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';

await mkdir('dist/assets', { recursive: true });
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  sourcemap: false,
  format: 'esm',
  target: ['es2020'],
  outdir: 'dist/assets',
  entryNames: 'app',
  assetNames: '[name]',
  legalComments: 'none'
});
await copyFile('index.template.html', 'dist/index.html');
console.log('Built dist/index.html and dist/assets/app.js');
