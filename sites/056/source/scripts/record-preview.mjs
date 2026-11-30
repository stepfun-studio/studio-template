import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(root, 'checks', 'preview-video');
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: outputDir, size: { width: 1280, height: 720 } }
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

await page.goto(`file:///${root.replaceAll('\\', '/')}/index.html?noDemo=1`);
await page.waitForFunction(() => window.__volcanoReady === true, null, { timeout: 30000 });
await page.waitForSelector('#loading.done', { timeout: 10000 });
await page.waitForTimeout(800);

await page.addStyleTag({
  content: `
    #demo-cursor {
      position: fixed; left: 0; top: 0; width: 22px; height: 22px;
      margin: -11px 0 0 -11px; border: 2px solid rgba(255,255,255,.95);
      border-radius: 50%; background: rgba(201,79,45,.78);
      box-shadow: 0 0 0 2px rgba(80,45,30,.28), 0 3px 10px rgba(0,0,0,.18);
      pointer-events: none; z-index: 99999; transition: transform .08s ease-out;
    }
    #demo-cursor.pressed { transform: scale(.72); background: rgba(255,179,80,.95); }
  `
});
await page.evaluate(() => {
  const cursor = document.createElement('div');
  cursor.id = 'demo-cursor';
  document.body.appendChild(cursor);
  window.addEventListener('mousemove', (event) => {
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
  });
  window.addEventListener('mousedown', () => cursor.classList.add('pressed'));
  window.addEventListener('mouseup', () => cursor.classList.remove('pressed'));
});

async function moveTo(locator, duration = 280) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Target control is not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await page.waitForTimeout(duration);
}

// 0–5s：休眠主视觉，然后手动触发一次轻喷作为标志性时刻。
console.log('stage: intro');
await page.waitForTimeout(800);
await moveTo(page.locator('[data-preset="light"]'), 220);
await page.locator('[data-preset="light"]').click();
await page.waitForTimeout(220);
await moveTo(page.locator('#eruptButton'), 240);
await page.locator('#eruptButton').click();
await page.evaluate(() => window.__volcano.step(0.8));
await page.waitForTimeout(900);
await page.evaluate(() => window.__volcano.step(3.0));
console.log('stage: charge');

// 4–6s：鼠标按住蓄压，展示压力上涨。
const charge = page.locator('#chargeButton');
await moveTo(charge);
await page.mouse.down();
for (let i = 0; i < 4; i++) {
  await page.evaluate(() => window.__volcano.step(0.28));
  await page.waitForTimeout(180);
}
await page.mouse.up();
await page.waitForTimeout(300);
console.log('stage: erupt');

// 6–7s：切换强喷并触发。
await moveTo(page.locator('[data-preset="strong"]'), 220);
await page.locator('[data-preset="strong"]').click();
await page.waitForTimeout(220);
await moveTo(page.locator('#eruptButton'), 240);
await page.locator('#eruptButton').click();
await page.evaluate(() => window.__volcano.step(0.7));
await page.waitForTimeout(900);
console.log('stage: orbit');

// 7–11s：喷发峰值期间实际拖动环绕。
const canvas = page.locator('#viewport canvas');
const canvasBox = await canvas.boundingBox();
if (!canvasBox) throw new Error('3D canvas is not visible');
await page.mouse.move(canvasBox.x + canvasBox.width * 0.52, canvasBox.y + canvasBox.height * 0.56);
await page.mouse.down();
for (const ratio of [0.57, 0.62, 0.66]) {
  await page.mouse.move(canvasBox.x + canvasBox.width * ratio, canvasBox.y + canvasBox.height * (0.56 - (ratio - 0.52) * 0.45));
  await page.waitForTimeout(260);
}
await page.mouse.up();
await page.waitForTimeout(2450);
console.log('stage: pause');

// 11–13s：暂停与继续。
await moveTo(page.locator('#pauseButton'), 220);
let controlBox = await page.locator('#pauseButton').boundingBox();
await page.mouse.click(controlBox.x + controlBox.width / 2, controlBox.y + controlBox.height / 2);
await page.waitForTimeout(650);
controlBox = await page.locator('#pauseButton').boundingBox();
await page.mouse.click(controlBox.x + controlBox.width / 2, controlBox.y + controlBox.height / 2);
await page.waitForTimeout(650);
console.log('stage: reset');

// 13–15s：重置回休眠。
await moveTo(page.locator('#resetButton'), 220);
controlBox = await page.locator('#resetButton').boundingBox();
await page.mouse.click(controlBox.x + controlBox.width / 2, controlBox.y + controlBox.height / 2);
await page.waitForTimeout(1250);

const video = page.video();
await page.waitForTimeout(500);
const videoPath = await video.path();
console.log(JSON.stringify({ videoPath, errors }, null, 2));
process.exit(errors.length ? 2 : 0);
