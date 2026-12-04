import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = `file:///${root.replaceAll('\\', '/')}`;
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const errors = [];
const report = { browser: browser.version(), fish: {}, orbit: [], autoDemo: {}, takeover: {}, errors };

function watch(page, label) {
  page.on('pageerror', (error) => errors.push(`${label} pageerror: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`${label} console: ${message.text()}`); });
}
async function ready(page) {
  await page.waitForFunction(() => window.__volcanoReady === true, null, { timeout: 30000 });
}
async function state(page) {
  return page.evaluate(() => window.__volcano.getState());
}
async function step(page, seconds) {
  await page.evaluate((value) => window.__volcano.step(value), seconds);
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
watch(page, 'orbit');
await page.goto(`${base}/index.html?noDemo=1`);
await ready(page);
const fishStart = (await state(page)).fish;
await step(page, 4.5);
const fishLater = (await state(page)).fish;
assert(fishLater.length === 5, '应存在 5 条鱼');
const moved = fishLater.map((fish, index) => Math.hypot(fish.x - fishStart[index].x, fish.z - fishStart[index].z));
const tailDelta = fishLater.map((fish, index) => Math.abs(fish.tail - fishStart[index].tail));
assert(moved.every((value) => value > 0.03), '鱼群应沿路径游动');
assert(tailDelta.filter((value) => value > 0.02).length >= 4, '多数鱼尾应持续摆动');
for (const fish of fishLater) {
  const ground = await page.evaluate(({ x, z }) => window.__volcano.terrainHeight(x, z), fish);
  assert(fish.y > ground + 0.1 && fish.y < -0.1, '鱼应始终位于水面和海床之间');
}
report.fish = { count: fishLater.length, moved, tailDelta, positions: fishLater };

for (const angle of [0, 90, 180, 270, 360]) {
  await page.evaluate((value) => window.__volcano.orbitTo(value), angle);
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(root, `checks/orbit-${angle}.png`) });
  report.orbit.push({ angle, state: await state(page) });
}
await page.close();

const demoPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
watch(demoPage, 'demo');
await demoPage.goto(`${base}/index.html`);
await ready(demoPage);
await step(demoPage, 1.2);
const preheat = await state(demoPage);
assert(preheat.demo.stage === 'preheat' && preheat.phase === 'charging', '自动演示应先进入火口蓄压');
await demoPage.screenshot({ path: path.join(root, 'checks/auto-preheat.png') });
await step(demoPage, 0.7);
const eruption = await state(demoPage);
assert(eruption.demo.stage === 'erupting' && eruption.phase === 'erupting' && eruption.preset === 'light', '自动演示应触发轻喷');
await step(demoPage, 2.2);
const peak = await state(demoPage);
assert(peak.lavaProgress > 0.25 && peak.lavaProgress < 0.65, '自动轻喷熔岩应停在半山附近');
await demoPage.screenshot({ path: path.join(root, 'checks/auto-peak.png') });
await step(demoPage, 3.5);
const done = await state(demoPage);
assert(!done.demo.active && done.demo.stage === 'done', '自动演示应只执行一次并结束');
assert(done.preset === 'sustained', '演示结束后应恢复原预设');
const prompt = await demoPage.locator('#toast').textContent();
assert(prompt.includes('按住蓄压，再点喷发'), '演示结束后应显示操作提示');
report.autoDemo = { preheat: preheat.demo, eruption: eruption.demo, peak: { lavaProgress: peak.lavaProgress, particles: peak.particles }, done: done.demo, prompt };

await demoPage.keyboard.down('e');
await step(demoPage, 1.0);
await demoPage.keyboard.up('e');
const charged = await state(demoPage);
assert(charged.pressure > 20 && ['dormant', 'cooling'].includes(charged.phase), '手动蓄压应生效');
await demoPage.keyboard.press('Space');
await step(demoPage, 1.0);
assert((await state(demoPage)).phase === 'erupting', '手动喷发应接管');
await demoPage.keyboard.press('r');
assert((await state(demoPage)).phase === 'dormant', '手动重置应清空');
report.takeover.manualFlow = 'passed';
await demoPage.close();

const takeoverPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
watch(takeoverPage, 'takeover');
await takeoverPage.goto(`${base}/index.html`);
await ready(takeoverPage);
await step(takeoverPage, 1.2);
await takeoverPage.keyboard.down('e');
await step(takeoverPage, 0.4);
await takeoverPage.keyboard.up('e');
const takeover = await state(takeoverPage);
assert(!takeover.demo.active && takeover.demo.stage === 'cancelled' && takeover.pressure > 0, '提前蓄压应立即取消自动演示并保留压力');
report.takeover.earlyCharge = 'passed';
await takeoverPage.keyboard.press('Space');
await step(takeoverPage, 0.4);
assert((await state(takeoverPage)).phase === 'erupting', '接管后应执行用户喷发');
await takeoverPage.keyboard.press('r');
assert((await state(takeoverPage)).phase === 'dormant', '接管后重置应生效');
report.takeover.earlyReset = 'passed';
await takeoverPage.close();

report.errors = errors;
await writeFile(path.join(root, 'checks/evening-verification.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (errors.length) process.exitCode = 2;
