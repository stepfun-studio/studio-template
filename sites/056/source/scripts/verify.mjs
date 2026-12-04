import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageUrl = `file:///${root.replaceAll('\\', '/')}/index.html?noDemo=1`;
const standaloneUrl = `file:///${root.replaceAll('\\', '/')}/火山岛.html?noDemo=1`;
const checksDir = path.join(root, 'checks');
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const errors = [];
const report = { browser: '', viewports: [], stages: {}, comparisons: {}, interaction: {}, dependencies: { three: '0.186.0', esbuild: '0.25.12', playwright: '1.65.1' } };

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
async function blurActive(page) {
  await page.evaluate(() => document.activeElement?.blur());
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(checksDir, name) });
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await desktopContext.newPage();
watch(page, 'desktop');
await page.goto(pageUrl);
await ready(page);
await page.waitForTimeout(350);
report.browser = browser.version();
report.viewports.push({ name: '桌面', width: 1440, height: 900, mode: 'Chromium / SwiftShader / file://' });

const initial = await state(page);
assert(initial.phase === 'dormant' && initial.pressure === 0, '初始状态应为休眠且压力为 0');
assert(initial.cameraType === 'PerspectiveCamera', '默认视角应为透视相机');
assert(initial.craterScreen.y < 796, '桌面火口不应被底部控制条遮挡');
await shot(page, 'stage-dormant.png');
report.stages.dormant = initial;

const panelClosed = await page.locator('#paramsPanel').evaluate((element) => element.classList.contains('collapsed'));
assert(!panelClosed, '桌面参数面板默认应展开');
await page.locator('#paramsClose').click();
assert(await page.locator('#paramsPanel').evaluate((element) => element.classList.contains('collapsed')), '参数面板应可收起');
assert(await page.locator('#paramsReopen').evaluate((element) => element.classList.contains('visible')), '收起后应显示重开按钮');
await page.locator('#paramsReopen').click();
assert(!(await page.locator('#paramsPanel').evaluate((element) => element.classList.contains('collapsed'))), '参数面板应可重新展开');

await page.keyboard.down('e');
await step(page, 1.2);
const charging = await state(page);
assert(charging.phase === 'charging' && charging.pressure >= 30, `蓄压失败: ${JSON.stringify(charging)}`);
await shot(page, 'stage-charging.png');
await page.keyboard.up('e');
const released = await state(page);
assert(released.phase === 'dormant' && released.pressure >= charging.pressure, '松开 E 应停止蓄压并保留压力');
await step(page, 0.5);
assert(Math.abs((await state(page)).pressure - released.pressure) < 0.01, '松开后压力不应继续变化');
report.stages.charging = charging;
report.interaction.chargeRelease = 'passed';

await page.keyboard.down('e');
await step(page, 0.4);
await page.evaluate(() => window.dispatchEvent(new Event('blur')));
const blurReleased = await state(page);
assert(!blurReleased.charging && blurReleased.phase === 'dormant', '失焦应释放蓄压状态');
await page.keyboard.up('e');
report.interaction.blurRelease = 'passed';

await page.locator('#chargeButton').hover();
await page.mouse.down();
await step(page, 0.4);
await page.locator('#chargeButton').dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'touch' });
await page.mouse.up();
assert(!(await state(page)).charging, 'pointercancel 应释放蓄压状态');
report.interaction.pointerCancelRelease = 'passed';

await page.locator('[data-preset="strong"]').click();
await blurActive(page);
await page.keyboard.press('Space');
await step(page, 2.4);
const eruptionPeak = await state(page);
assert(eruptionPeak.phase === 'erupting', '空格应触发喷发');
assert(await page.locator('#eruptButton').isDisabled(), '喷发中应禁用重复触发');
assert(eruptionPeak.lavaProgress > 0.45, '强喷熔岩应明显推进');
assert(eruptionPeak.particles.smokeTop > 4.5, '强喷灰柱应明显升高');
await shot(page, 'stage-eruption.png');
report.stages.eruption = eruptionPeak;

await page.keyboard.press('p');
const pausedAt = (await state(page)).simTime;
await page.waitForTimeout(300);
const paused = await state(page);
assert(paused.paused && Math.abs(paused.simTime - pausedAt) < 0.001, '暂停应冻结同一模拟时刻');
await page.keyboard.press('p');
await step(page, 0.1);
assert(!(await state(page)).paused && (await state(page)).simTime > pausedAt, '继续应从暂停时刻续播');
report.interaction.pauseResume = 'passed';

await step(page, 7.6);
const cooling = await state(page);
assert(cooling.phase === 'cooling', '喷发结束后应进入冷却');
assert(cooling.lavaHeat < 0.85 && cooling.lavaHeat > 0, '冷却时熔岩应逐渐降温');
await shot(page, 'stage-cooling.png');
report.stages.cooling = cooling;

for (const view of ['front', 'right', 'top']) {
  await page.locator(`[data-view="${view}"]`).click();
  await page.waitForTimeout(220);
  const viewState = await state(page);
  assert(viewState.view === view && viewState.cameraType === 'OrthographicCamera', `${view} 应使用正交相机`);
  await shot(page, `view-${view}.png`);
}
report.interaction.orthographicViews = 'passed';

await step(page, 22);
const settled = await state(page);
assert(settled.phase === 'dormant' && settled.lavaHeat === 0, '自然冷却后应回到休眠');
assert(settled.particles.sparks === 0 && settled.particles.smoke === 0 && settled.particles.bombs === 0, '自然冷却后不应有粒子残留');

const rounds = [];
for (let i = 0; i < 3; i++) {
  await page.locator(`[data-preset="${['light', 'sustained', 'strong'][i]}"]`).click();
  await blurActive(page);
  await page.keyboard.press('Space');
  await step(page, 26);
  const roundState = await state(page);
  assert(roundState.phase === 'dormant', `第 ${i + 1} 轮未回到休眠`);
  assert(roundState.particles.sparks === 0 && roundState.particles.smoke === 0 && roundState.particles.bombs === 0, `第 ${i + 1} 轮有粒子残留`);
  rounds.push({ preset: roundState.preset, phase: roundState.phase, particles: roundState.particles });
}
report.interaction.multiRound = rounds;

await page.keyboard.press('r');
const reset = await state(page);
assert(reset.phase === 'dormant' && reset.pressure === 0 && reset.preset === 'sustained' && reset.lavaProgress === 0, '重置应恢复默认状态');
report.interaction.reset = 'passed';

async function comparePresets() {
  await page.keyboard.press('r');
  await page.locator('[data-preset="light"]').click();
  await blurActive(page);
  await page.keyboard.press('Space');
  await step(page, 2.4);
  const light = await state(page);
  await page.keyboard.press('r');
  await page.locator('[data-preset="strong"]').click();
  await blurActive(page);
  await page.keyboard.press('Space');
  await step(page, 2.4);
  const strong = await state(page);
  assert(strong.lavaProgress > light.lavaProgress + 0.1, '强喷熔岩应比轻喷推进更远');
  assert(strong.particles.smokeTop > light.particles.smokeTop + 0.5, '强喷灰柱应比轻喷更高');
  assert(strong.particles.sparkTop > light.particles.sparkTop + 0.3, '强喷火星应比轻喷更高');
  report.comparisons.lightVsStrong = { light: { lava: light.lavaProgress, smokeTop: light.particles.smokeTop, sparkTop: light.particles.sparkTop }, strong: { lava: strong.lavaProgress, smokeTop: strong.particles.smokeTop, sparkTop: strong.particles.sparkTop } };
}
await comparePresets();

async function compareWind() {
  const values = {};
  for (const [name, direction] of [['left', 270], ['right', 90]]) {
    await page.keyboard.press('r');
    await page.evaluate((value) => { window.__volcano.setParam('windDirection', value); window.__volcano.setParam('ash', 0.9); }, direction);
    await blurActive(page);
    await page.keyboard.press('Space');
    await step(page, 2.6);
    const result = await state(page);
    values[name] = result.particles.smokeCentroid.x;
  }
  assert(values.right > values.left + 0.15, `风向变化不明显: ${JSON.stringify(values)}`);
  report.comparisons.wind = values;
}
await compareWind();

async function compareViscosity() {
  const values = {};
  for (const [name, viscosity] of [['low', 0.1], ['high', 0.9]]) {
    await page.keyboard.press('r');
    await page.evaluate((value) => window.__volcano.setParam('viscosity', value), viscosity);
    await blurActive(page);
    await page.keyboard.press('Space');
    await step(page, 2.6);
    values[name] = (await state(page)).lavaProgress;
  }
  assert(values.low > values.high + 0.08, `黏度变化不明显: ${JSON.stringify(values)}`);
  report.comparisons.viscosity = values;
}
await compareViscosity();

await page.keyboard.press('r');
await page.setViewportSize({ width: 1024, height: 768 });
await page.waitForTimeout(300);
await page.locator('#paramsClose').click();
assert(await page.locator('#paramsPanel').evaluate((element) => element.classList.contains('collapsed')), '窄桌面参数面板应可收起');
await desktopContext.close();

const portraitContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const portrait = await portraitContext.newPage();
watch(portrait, 'portrait');
await portrait.goto(pageUrl);
await ready(portrait);
await portrait.waitForTimeout(300);
report.viewports.push({ name: '手机竖屏', width: 390, height: 844, mode: 'Chromium / SwiftShader / file:// / DPR 2' });
const portraitInitial = await state(portrait);
const portraitDock = await portrait.locator('.control-dock').boundingBox();
assert(portraitInitial.renderer.pixelRatio <= 1.5, '手机 DPR 应被限制');
assert(await portrait.locator('#paramsPanel').evaluate((element) => element.classList.contains('collapsed')), '手机竖屏参数抽屉应默认收起');
assert(portraitInitial.craterScreen.y < portraitDock.y, '手机竖屏控制区不应遮住火山口');
for (const selector of ['#eruptButton', '#chargeButton', '#pauseButton', '#resetButton']) assert(await portrait.locator(selector).isVisible(), `${selector} 应可见`);
await shot(portrait, 'mobile-portrait.png');
await portrait.locator('#chargeButton').hover();
await portrait.mouse.down();
await step(portrait, 0.8);
await portrait.mouse.up();
assert((await state(portrait)).pressure > 15, '手机蓄压按钮应可长按');
await portrait.locator('#eruptButton').tap();
await step(portrait, 1.2);
assert((await state(portrait)).phase === 'erupting', '手机喷发按钮应可触发');
await portrait.locator('#pauseButton').tap();
assert((await state(portrait)).paused, '手机暂停按钮应可冻结');
await portrait.locator('#pauseButton').tap();
await portrait.locator('#resetButton').tap();
assert((await state(portrait)).phase === 'dormant', '手机重置按钮应可清空');
await portrait.locator('#mobileParamsToggle').tap();
await portrait.waitForTimeout(350);
assert(await portrait.locator('#paramsPanel').evaluate((element) => element.classList.contains('open')), '手机参数抽屉应可展开');
const touchAction = await portrait.locator('#paramsPanel').evaluate((element) => getComputedStyle(element).touchAction);
assert(touchAction.includes('pan-y'), '参数区应允许独立纵向滚动');
await shot(portrait, 'mobile-portrait-params.png');
report.interaction.mobilePortrait = 'passed';
await portraitContext.close();

const landscapeContext = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const landscape = await landscapeContext.newPage();
watch(landscape, 'landscape');
await landscape.goto(pageUrl);
await ready(landscape);
await landscape.waitForTimeout(300);
report.viewports.push({ name: '手机横屏', width: 844, height: 390, mode: 'Chromium / SwiftShader / file:// / DPR 2' });
const landscapeInitial = await state(landscape);
const landscapeDock = await landscape.locator('.control-dock').boundingBox();
const landscapeViewport = await landscape.locator('#viewport').boundingBox();
assert(landscapeInitial.craterScreen.y < landscapeDock.y - 8, '横屏控制区不应盖住火山口');
assert(landscapeViewport.y + landscapeViewport.height <= landscapeDock.y + 1, '横屏取景范围应在控制区上方');
for (const selector of ['#eruptButton', '#chargeButton', '#pauseButton', '#resetButton']) assert(await landscape.locator(selector).isVisible(), `横屏 ${selector} 应可见`);
await shot(landscape, 'mobile-landscape.png');
await landscape.locator('#eruptButton').tap();
await step(landscape, 1.0);
assert((await state(landscape)).phase === 'erupting', '横屏喷发按钮应可触发');
await landscape.locator('#resetButton').tap();
report.interaction.mobileLandscape = 'passed';
await landscapeContext.close();

const standaloneContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const standalone = await standaloneContext.newPage();
watch(standalone, 'standalone');
await standalone.goto(standaloneUrl);
await ready(standalone);
await standalone.keyboard.press('Space');
await step(standalone, 1.0);
assert((await state(standalone)).phase === 'erupting', '独立单文件应可直接运行并喷发');
report.interaction.standalone = 'passed';
await standaloneContext.close();

report.errors = errors;
await writeFile(path.join(checksDir, 'verification.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify({ browser: report.browser, viewports: report.viewports, stages: Object.keys(report.stages), comparisons: report.comparisons, interaction: report.interaction, errors }, null, 2));
await browser.close();
if (errors.length) process.exitCode = 2;
