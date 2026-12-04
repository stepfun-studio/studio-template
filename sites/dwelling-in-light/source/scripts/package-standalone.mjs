import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const distDir = path.join(root, 'dist');
const outputPath = path.join(root, process.argv[2] || '栖光-四季之间.html');
const treeStyle = process.argv[3] || '';
const blossomStyle = process.argv[4] || '';
let html = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');

const scriptMatch = html.match(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/);
if (scriptMatch) {
  const scriptPath = path.join(distDir, scriptMatch[1].replace(/^\//, ''));
  const script = await fs.readFile(scriptPath, 'utf8');
  html = html.replace(scriptMatch[0], () => `<script type="module">${script.replace(/<\/script/gi, '<\\/script')}</script>`);
}

const globals = [];
if (['clay', 'facet'].includes(treeStyle)) globals.push(`window.__TREE_STYLE__=${JSON.stringify(treeStyle)}`);
if (['petal', 'catkin'].includes(blossomStyle)) globals.push(`window.__BLOSSOM_STYLE__=${JSON.stringify(blossomStyle)}`);
if (globals.length) {
  html = html.replace('<script type="module">', () => `<script>${globals.join(';')}</script><script type="module">`);
}

const styleMatch = html.match(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
if (styleMatch) {
  const stylePath = path.join(distDir, styleMatch[1].replace(/^\//, ''));
  const style = await fs.readFile(stylePath, 'utf8');
  html = html.replace(styleMatch[0], () => `<style>${style.replace(/<\/style/gi, '<\\/style')}</style>`);
}

await fs.writeFile(outputPath, html, 'utf8');
console.log(`Standalone webpage: ${outputPath}`);
console.log(`Size: ${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB`);
