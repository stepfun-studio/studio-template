const fs = require('fs');
const path = require('path');
const root = __dirname;
const source = fs.readFileSync(path.join(root, 'build', 'index.html'), 'utf8');
const assetsDir = path.join(root, 'build', 'assets');
const displays = fs.readdirSync(assetsDir).filter(file => file.startsWith('display-') && file.endsWith('.png'));
const files = [...displays, ...displays.map(file => file.replace('display-', 'thumb-'))];
const embedded = Object.create(null);
for (const file of files) {
  const assetPath = path.join(assetsDir, file);
  if (!fs.existsSync(assetPath)) throw new Error('Missing asset: ' + file);
  embedded[file] = 'data:image/png;base64,' + fs.readFileSync(assetPath).toString('base64');
}
const prefix = `<script>window.CARBON_ASSETS=${JSON.stringify(embedded)};</script>\n`;
const output = source.replace('<script>const carbonAssets=', prefix + '<script>const carbonAssets=');
fs.writeFileSync(path.join(root, 'index.html'), output);
console.log('Wrote index.html:', Math.round(Buffer.byteLength(output) / 1024), 'KB; embedded assets:', files.length);
