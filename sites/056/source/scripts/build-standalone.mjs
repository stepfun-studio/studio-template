import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [html, bundle] = await Promise.all([
  readFile(path.join(root, 'index.html'), 'utf8'),
  readFile(path.join(root, 'app.bundle.js'), 'utf8')
]);
const safeBundle = bundle.replaceAll('</script', '<\\/script');
const standalone = html.replace('<script src="./app.bundle.js" defer></script>', () => `<script>\n${safeBundle}\n</script>`);
await writeFile(path.join(root, '火山岛.html'), standalone, 'utf8');
console.log('Built 火山岛.html');
