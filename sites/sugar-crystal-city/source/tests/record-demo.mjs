import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const outputDir = 'C:/Users/18388/Desktop/糖晶都市-Demo提交包-含Skills-2026-12-01/01_预览素材';
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });

async function waitReady(page) {
  page.setDefaultTimeout(60000);
  await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sugarCity?.world && document.querySelector('#loading')?.classList.contains('done'), null, { timeout: 60000 });
  await page.waitForTimeout(700);
}

async function ballCenter(page) {
  return page.evaluate(() => {
    const world = window.__sugarCity.world;
    const rect = world.renderer.domElement.getBoundingClientRect();
    const point = world.shell.getWorldPosition(world.camera.position.clone()).project(world.camera);
    return {
      x: rect.left + (point.x + 1) * rect.width / 2,
      y: rect.top + (1 - point.y) * rect.height / 2
    };
  });
}

// 16:9 cover
const coverContext = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const coverPage = await coverContext.newPage();
await waitReady(coverPage);
await coverPage.screenshot({ path: path.join(outputDir, '糖晶都市-封面.png') });
await coverPage.evaluate(() => document.querySelector('[data-time="0"]').click());
await coverPage.waitForTimeout(900);
await coverPage.screenshot({ path: path.join(outputDir, '糖晶都市-白天.png') });
await coverPage.evaluate(() => document.querySelector('[data-time="100"]').click());
await coverPage.waitForTimeout(900);
await coverPage.screenshot({ path: path.join(outputDir, '糖晶都市-深夜.png') });
await coverContext.close();

// Core interaction video
const videoContext = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  recordVideo: { dir: outputDir, size: { width: 1280, height: 720 } }
});
const startedAt = Date.now();
const marks = {};
const mark = (name) => { marks[name] = (Date.now() - startedAt) / 1000; };
const page = await videoContext.newPage();
await waitReady(page);
const readyAt = (Date.now() - startedAt) / 1000;
mark('ready');
await page.evaluate(() => {
  document.querySelector('[data-cruise]').checked = false;
  document.querySelector('[data-cruise]').dispatchEvent(new Event('change', { bubbles: true }));
});

// Default three-quarter view
mark('defaultStart');
await page.waitForTimeout(1700);
mark('defaultEnd');

// Day -> dusk -> night
mark('timeStart');
const timeBox = await page.locator('#time-range').boundingBox();
await page.mouse.move(timeBox.x + timeBox.width * 0.5, timeBox.y + timeBox.height / 2);
await page.mouse.down();
await page.mouse.move(timeBox.x + timeBox.width * 0.02, timeBox.y + timeBox.height / 2, { steps: 18 });
await page.waitForTimeout(350);
await page.mouse.move(timeBox.x + timeBox.width * 0.98, timeBox.y + timeBox.height / 2, { steps: 26 });
await page.mouse.up();
await page.waitForTimeout(900);
mark('timeEnd');

// Weather showcase
mark('weatherStart');
await page.click('[data-weather="rain"]');
await page.waitForTimeout(850);
mark('rainVisible');
await page.click('[data-weather="clear"]');
await page.waitForTimeout(450);
mark('weatherEnd');

// Custom hue showcase
mark('hueStart');
const hueBox = await page.locator('#hue-range').boundingBox();
await page.mouse.click(hueBox.x + hueBox.width * 0.91, hueBox.y + hueBox.height / 2);
await page.waitForTimeout(800);
mark('hueEnd');

// Jelly drag and rebound
mark('dragStart');
const center = await ballCenter(page);
await page.mouse.move(center.x, center.y);
await page.mouse.down();
await page.mouse.move(center.x + 150, center.y - 8, { steps: 12 });
await page.waitForTimeout(160);
await page.mouse.up();
mark('dragReleased');
await page.waitForTimeout(700);
mark('dragEnd');

// Bounce action
mark('bounceStart');
await page.click('#bounce-button');
await page.waitForTimeout(900);
mark('end');

const video = page.video();
await videoContext.close();
await browser.close();
const videoPath = await video.path();
await writeFile(path.join(outputDir, '录制元数据.json'), JSON.stringify({ readyAt, marks, rawVideo: videoPath }, null, 2));
console.log(JSON.stringify({ readyAt, marks, videoPath }, null, 2));
