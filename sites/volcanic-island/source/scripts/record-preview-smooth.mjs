import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(root, 'checks', 'preview-video-smooth');
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({
  headless: false,
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: outputDir, size: { width: 1280, height: 720 } }
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

await page.goto(`file:///${root.replaceAll('\\', '/')}/index.html?noDemo=1`);
await page.waitForFunction(() => window.__volcanoReady === true, null, { timeout: 30000 });
await page.waitForSelector('#loading.done', { timeout: 10000 });
await page.waitForTimeout(700);

await page.addStyleTag({
  content: `
    #demo-cursor {
      position: fixed; left: 0; top: 0; width: 20px; height: 20px;
      margin: -10px 0 0 -10px; border: 2px solid rgba(255,255,255,.96);
      border-radius: 50%; background: rgba(201,79,45,.82);
      box-shadow: 0 0 0 2px rgba(80,45,30,.25), 0 3px 10px rgba(0,0,0,.16);
      pointer-events: none; z-index: 99999; transition: transform .08s ease-out;
    }
    #demo-cursor.pressed { transform: scale(.72); background: rgba(255,179,80,.96); }
    #demo-caption {
      position: fixed; left: 50%; top: 18px; transform: translateX(-50%);
      z-index: 99998; pointer-events: none; display: flex; align-items: center; gap: 8px;
      padding: 8px 15px; border: 1px solid rgba(120,95,70,.18); border-radius: 999px;
      background: rgba(255,252,245,.9); color: #6f4a35; font: 600 12px/1 "Microsoft YaHei", sans-serif;
      letter-spacing: .08em; box-shadow: 0 5px 18px rgba(75,55,35,.09); backdrop-filter: blur(8px);
      opacity: 0; transition: opacity .25s ease;
    }
    #demo-caption.show { opacity: 1; }
    #demo-caption::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: #c94f2d; }
  `
});
await page.evaluate(() => {
  const cursor = document.createElement('div');
  cursor.id = 'demo-cursor';
  const caption = document.createElement('div');
  caption.id = 'demo-caption';
  document.body.append(cursor, caption);
  window.addEventListener('mousemove', (event) => {
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
  });
  window.addEventListener('mousedown', () => cursor.classList.add('pressed'));
  window.addEventListener('mouseup', () => cursor.classList.remove('pressed'));
});

async function caption(text) {
  await page.evaluate((value) => {
    const element = document.querySelector('#demo-caption');
    element.textContent = value;
    element.classList.add('show');
  }, text);
}

async function moveTo(locator, duration = 240) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Target control is not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
  await page.waitForTimeout(duration);
}

async function chargeUntil(pressure) {
  await moveTo(page.locator('#chargeButton'));
  await page.mouse.down();
  await page.waitForFunction((value) => window.__volcano.getState().pressure >= value, pressure, { timeout: 10000 });
  await page.mouse.up();
  await page.waitForTimeout(180);
}

// 0–1.2s：休眠主视觉，展示岛体、海水和鱼群。
await caption('休眠主视觉 · 拖动环绕 / 缩放');
await page.waitForTimeout(1200);

// 1.2–2.8s：按住蓄压，火口裂缝亮起。
await caption('按住蓄压 · 火口压力上升');
await chargeUntil(32);

// 2.8–6.4s：轻喷，展示喷泉、火星、烟柱和半山熔岩。
await caption('轻喷 · 喷泉 / 火星 / 熔岩流');
await moveTo(page.locator('[data-preset="light"]'), 180);
await page.locator('[data-preset="light"]').click();
await page.waitForTimeout(180);
await moveTo(page.locator('#eruptButton'), 200);
await page.locator('#eruptButton').click();
await page.waitForFunction(() => window.__volcano.getState().phase === 'erupting', null, { timeout: 5000 });
await page.waitForTimeout(3400);

// 6.4–8.2s：再次蓄压并切换强喷。
await caption('再次蓄压 · 切换强喷预设');
await chargeUntil(28);
await moveTo(page.locator('[data-preset="strong"]'), 180);
await page.locator('[data-preset="strong"]').click();
await page.waitForTimeout(180);
await moveTo(page.locator('#eruptButton'), 200);
await page.locator('#eruptButton').click();
await page.waitForFunction(() => window.__volcano.getState().phase === 'erupting', null, { timeout: 5000 });
await page.waitForTimeout(700);

// 8.2–11.8s：强喷峰值，实际拖动环绕查看熔岩与烟柱。
await caption('强喷峰值 · 拖动环绕查看');
const canvas = page.locator('#viewport canvas');
const box = await canvas.boundingBox();
if (!box) throw new Error('3D canvas is not visible');
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.58);
await page.mouse.down();
for (const ratio of [0.55, 0.6, 0.65]) {
  await page.mouse.move(box.x + box.width * ratio, box.y + box.height * (0.58 - (ratio - 0.5) * 0.5));
  await page.waitForTimeout(320);
}
await page.mouse.up();
await page.waitForTimeout(2100);

// 11.8–13.2s：暂停与继续。
await caption('暂停 / 继续 · 场景状态控制');
await moveTo(page.locator('#pauseButton'), 180);
await page.locator('#pauseButton').click();
await page.waitForTimeout(600);
await page.locator('#pauseButton').click();
await page.waitForTimeout(600);

// 13.2–15s：重置回休眠。
await caption('重置 · 返回休眠');
await moveTo(page.locator('#resetButton'), 180);
await page.locator('#resetButton').click();
await page.waitForTimeout(1400);

const video = page.video();
await page.waitForTimeout(400);
const videoPath = await video.path();
console.log(JSON.stringify({ videoPath, errors }, null, 2));
process.exit(errors.length ? 2 : 0);
