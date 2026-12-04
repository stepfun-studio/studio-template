import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const license = await readFile(new URL('licenses/three-LICENSE.txt', import.meta.url), 'utf8');
await build({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  outfile: 'dist/playground.js',
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  alias: { three: './vendor/three.module.js' },
  legalComments: 'inline',
  banner: { js: `/*! Three.js r170 and its addons\n${license.trim()}\n*/` },
  logLevel: 'info',
});
