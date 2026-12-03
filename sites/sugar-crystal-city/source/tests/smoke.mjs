import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const part = process.argv[2] || 'desktop';
await mkdir('artifacts', { recursive: true });
let browser = await chromium.launch({ headless: true });
const results = [];
const errors = [];
const mobileErrors = [];

async function ready(page) {
  page.setDefaultTimeout(120000);
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(6000);
  await page.waitForFunction(() => window.__sugarCity?.world && document.querySelector('#loading')?.classList.contains('done'), null, { timeout: 120000, polling: 500 });
  await page.waitForTimeout(500);
}

async function ballCenter(page) {
  return page.evaluate(() => {
    const { world } = window.__sugarCity;
    const canvas = world.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    const position = world.shell.getWorldPosition(world.camera.position.clone()).project(world.camera);
    return {
      x: rect.left + (position.x + 1) * rect.width / 2,
      y: rect.top + (1 - position.y) * rect.height / 2,
      width: rect.width,
      height: rect.height
    };
  });
}

async function cameraDistance(page) {
  return page.evaluate(() => {
    const { world } = window.__sugarCity;
    return world.camera.position.length();
  });
}

if (part === 'desktop') {
const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await desktop.newPage();
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
console.log('验收进度：桌面初始化');
await ready(page);
await page.screenshot({ path: 'artifacts/desktop-default.png' });
const initial = await page.evaluate(() => {
  const road = window.__sugarCity.world.city.root.getObjectByName('地面公路');
  const geometry = road.geometry;
  const positions = geometry.attributes.position.array;
  const indices = geometry.index.array;
  const a = [positions[indices[0] * 3], positions[indices[0] * 3 + 1], positions[indices[0] * 3 + 2]];
  const b = [positions[indices[1] * 3], positions[indices[1] * 3 + 1], positions[indices[1] * 3 + 2]];
  const c = [positions[indices[2] * 3], positions[indices[2] * 3 + 1], positions[indices[2] * 3 + 2]];
  const u = b.map((value, index) => value - a[index]);
  const v = c.map((value, index) => value - a[index]);
  return {
    vehicles: window.__sugarCity.world.city.vehicles.length,
    buildings: window.__sugarCity.world.city.root.children.filter((child) => child.userData.building).length,
    cruise: window.__sugarCity.state.cruise,
    defaultTime: window.__sugarCity.state.time,
    defaultColor: window.__sugarCity.state.color,
    defaultCustomColor: window.__sugarCity.state.customColor,
    defaultWeather: window.__sugarCity.state.weather,
    sphereScale: window.__sugarCity.world.shell.scale.toArray(),
    sphereRadius: window.__sugarCity.world.shell.geometry.boundingSphere.radius,
    panelBackground: getComputedStyle(document.querySelector('.panel')).backgroundColor,
    timeSectionLeft: document.querySelector('.time-section').getBoundingClientRect().left,
    colorSectionLeft: document.querySelector('.color-section').getBoundingClientRect().left,
    shellTransmission: window.__sugarCity.world.shell.material.transmission,
    shellIOR: window.__sugarCity.world.shell.material.ior,
    shellRoughness: window.__sugarCity.world.shell.material.roughness,
    shellDispersion: window.__sugarCity.world.shell.material.dispersion,
    shellSSS: Boolean(window.__sugarCity.world.shell.material.userData.shader),
    bokehEnabled: window.__sugarCity.world.bokeh.enabled,
    bridgeLight: window.__sugarCity.world.city.bridgeLightMaterial.opacity,
    tailTrail: window.__sugarCity.world.city.taillightTrailMaterial.opacity,
    christmasTrees: window.__sugarCity.world.city.christmasTreeCount,
    christmasLight: window.__sugarCity.world.city.christmasMaterials[0].opacity,
    landmarkLight: window.__sugarCity.world.city.accentMaterials[0].opacity,
    groundClearance: window.__sugarCity.world.city.roadClearances.ground,
    bridgeClearance: window.__sugarCity.world.city.roadClearances.bridge,
    errorVisible: !document.querySelector('#webgl-error').hidden,
    roadOpaque: !road.material.transparent && road.material.opacity === 1,
    roadFacesUp: u[2] * v[0] - u[0] * v[2] > 0
  };
});
results.push({ test: '桌面默认画面', ...initial });
if (!initial.roadOpaque || !initial.roadFacesUp) throw new Error('道路材质或面朝向异常');
if (initial.defaultTime !== 50 || initial.defaultColor !== 'custom' || initial.defaultCustomColor !== '#9fe3c8' || initial.defaultWeather !== 'clear') throw new Error('默认视觉状态不正确');
if (initial.sphereScale.some((value) => Math.abs(value - 1) > 0.001) || Math.abs(initial.sphereRadius - 3.45) > 0.02) throw new Error('球壳不是正圆球体');
if (initial.panelBackground !== 'rgba(0, 0, 0, 0)' || initial.colorSectionLeft <= initial.timeSectionLeft + 300) throw new Error('桌面悬浮左右布局未生效');
if (initial.shellTransmission < 0.9 || Math.abs(initial.shellIOR - 1.33) > 0.02 || initial.shellRoughness > 0.1 || initial.shellDispersion <= 0 || !initial.shellSSS) throw new Error('果冻物理材质参数不足');
if (!initial.bokehEnabled || initial.bridgeLight <= 0 || initial.tailTrail <= 0) throw new Error('后期或城市灯光细节未启用');
if (initial.buildings < 10 || initial.christmasTrees < 3 || initial.christmasLight <= 0 || initial.landmarkLight <= 0) throw new Error('城市建筑或节日灯光不足');
if (initial.groundClearance <= 0.28 || initial.bridgeClearance <= 0.275) throw new Error('道路与建筑仍然穿模');

const enclosure = await page.evaluate(() => {
  const { world } = window.__sugarCity;
  const Vector = world.camera.position.constructor;
  world.city.root.updateWorldMatrix(true, true);
  world.shell.updateWorldMatrix(true, false);
  let maxRatio = 0;
  let worst = '';
  world.city.root.traverse((object) => {
    if (!object.isMesh || object.isInstancedMesh || !object.geometry) return;
    const vertices = object.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const point = new Vector(vertices.getX(i), vertices.getY(i), vertices.getZ(i)).applyMatrix4(object.matrixWorld);
      world.shell.worldToLocal(point);
          const normalizedY = point.y / 3.45;
          const radial = Math.hypot(point.x, point.z);
          const allowed = Math.abs(normalizedY) <= 1
            ? 3.45 * Math.sqrt(Math.max(0, 1 - normalizedY * normalizedY))
            : 0;
      const ratio = allowed > 0 ? radial / allowed : 99;
      if (ratio > maxRatio) {
        maxRatio = ratio;
        worst = object.name || object.type;
      }
    }
  });
  return { maxRatio, worst, enclosed: maxRatio <= 1.02 };
});
results.push({ test: '城市完整罩在球壳内', ...enclosure });
if (!enclosure.enclosed) throw new Error('城市仍有穿出球壳的部分');
const customColor = await page.evaluate(async () => {
  const input = document.querySelector('#hue-range');
  input.value = '330';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 120));
  return {
    state: window.__sugarCity.state.color,
    hex: window.__sugarCity.state.customColor,
    applied: window.__sugarCity.world.shell.material.attenuationColor.getHexString(),
    label: document.querySelector('#color-name').textContent
  };
});
results.push({ test: '自定义果冻色', ...customColor });
if (customColor.state !== 'custom' || !/^#[0-9a-f]{6}$/.test(customColor.hex) || customColor.label !== customColor.hex.toUpperCase() || customColor.applied === '9fe3c8') throw new Error('自定义果冻色未生效');
await page.evaluate(() => window.__sugarCity.setColor('mint'));
await page.evaluate(() => { window.__sugarCity.world.bokeh.enabled = false; });

console.log('验收进度：昼夜灯光');
await page.evaluate(() => document.querySelector('[data-time="0"]').click());
await page.waitForTimeout(900);
await page.screenshot({ path: 'artifacts/desktop-day.png' });
const day = await page.evaluate(() => ({ time: window.__sugarCity.state.actualTime, windows: window.__sugarCity.world.city.windowMaterials.map((material) => material.opacity), car: window.__sugarCity.world.city.vehicles[0].group.position.toArray() }));
results.push({ test: '白天灯光', ...day });

for (let value = 0; value <= 50; value += 5) {
  await page.locator('#time-range').evaluate((input, next) => {
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await page.waitForTimeout(90);
}
await page.waitForTimeout(500);
await page.screenshot({ path: 'artifacts/desktop-dusk.png' });
const dusk = await page.evaluate(() => ({ time: window.__sugarCity.state.actualTime, windows: window.__sugarCity.world.city.windowMaterials.map((material) => material.opacity), car: window.__sugarCity.world.city.vehicles[0].group.position.toArray() }));
results.push({ test: '黄昏连续拖动与车流', ...dusk, carMoved: JSON.stringify(day.car) !== JSON.stringify(dusk.car) });

await page.evaluate(() => document.querySelector('[data-time="100"]').click());
await page.waitForTimeout(1000);
await page.screenshot({ path: 'artifacts/desktop-night.png' });
const night = await page.evaluate(() => ({ time: window.__sugarCity.state.actualTime, windows: window.__sugarCity.world.city.windowMaterials.map((material) => material.opacity) }));
results.push({ test: '深夜灯光', ...night });

console.log('验收进度：天气切换');
for (const name of ['cloudy', 'rain', 'snow']) {
  await page.evaluate((weatherName) => document.querySelector(`[data-weather="${weatherName}"]`).click(), name);
  await page.waitForTimeout(850);
  const weather = await page.evaluate(() => window.__sugarCity.world.getWeatherState());
  results.push({ test: `天气-${name}`, ...weather });
  if (weather.target !== name) throw new Error(`天气切换失败：${name}`);
}
await page.evaluate(() => document.querySelector('[data-weather="clear"]').click());
await page.waitForTimeout(350);

console.log('验收进度：鼠标拖拽回弹');
const center = await ballCenter(page);
await page.mouse.move(center.x, center.y);
await page.mouse.down();
await page.mouse.move(center.x + 120, center.y - 25, { steps: 12 });
await page.waitForTimeout(120);
const dragScale = await page.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
await page.screenshot({ path: 'artifacts/desktop-jelly-drag.png' });
await page.mouse.up();
await page.waitForTimeout(300);
const reboundScale = await page.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
await page.screenshot({ path: 'artifacts/desktop-jelly-rebound.png' });
await page.waitForTimeout(2200);
const restScale = await page.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
results.push({ test: '鼠标拖拽回弹', dragScale, reboundScale, restScale });

console.log('验收进度：软硬度差异');
async function dragWithSoftness(value) {
  await page.locator('#soft-range').evaluate((input, next) => {
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  const point = await ballCenter(page);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 120, point.y, { steps: 10 });
  await page.waitForTimeout(140);
  const scale = await page.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
  await page.mouse.up();
  await page.waitForTimeout(450);
  const rebound = await page.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
  return { scale, rebound };
}
const hardResult = await dragWithSoftness(0);
const softResult = await dragWithSoftness(100);
const hardScale = hardResult.scale;
const softScale = softResult.scale;
const clearlyDifferent = softScale[0] - hardScale[0] > 0.15;
results.push({ test: '软硬度实际改变形变', hardScale, softScale, hardRebound: hardResult.rebound, softRebound: softResult.rebound, clearlyDifferent });
if (!clearlyDifferent) throw new Error('软硬度两端的形变差异不足');

console.log('验收进度：镜头与动作按钮');
const stage = await page.locator('#stage').boundingBox();
const beforeOrbit = await page.evaluate(() => window.__sugarCity.world.camera.position.toArray());
await page.mouse.move(stage.x + 45, stage.y + stage.height * 0.55);
await page.mouse.down();
await page.mouse.move(stage.x + 145, stage.y + stage.height * 0.5, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(350);
const afterOrbit = await page.evaluate(() => ({ position: window.__sugarCity.world.camera.position.toArray(), cruise: window.__sugarCity.state.cruise }));
results.push({ test: '空白处旋转并暂停巡游', beforeOrbit, afterOrbit });

const beforeZoom = await cameraDistance(page);
await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
await page.mouse.wheel(0, -280);
await page.waitForTimeout(400);
const afterZoom = await cameraDistance(page);
results.push({ test: '滚轮缩放', beforeZoom, afterZoom });

await page.evaluate(() => document.querySelector('#shake-button').click());
await page.waitForTimeout(100);
const shakeScale = await page.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
await page.evaluate(() => document.querySelector('#bounce-button').click());
await page.waitForTimeout(120);
const bounceY = await page.evaluate(() => window.__sugarCity.world.jellyRoot.position.y);
await page.waitForTimeout(320);
const bounceSquash = await page.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
results.push({ test: '动作按钮', shakeScale, bounceY, bounceSquash });
console.log(JSON.stringify(results, null, 2));

await desktop.close();
} else {
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
console.log('验收进度：手机初始化');
const mobilePage = await mobile.newPage();
mobilePage.on('pageerror', (error) => mobileErrors.push(error.message));
mobilePage.on('console', (message) => { if (message.type() === 'error') mobileErrors.push(message.text()); });
await ready(mobilePage);
console.log('验收进度：手机布局');
const mobileLayout = await mobilePage.evaluate(() => {
  const stage = document.querySelector('#stage').getBoundingClientRect();
  const panel = document.querySelector('.panel').getBoundingClientRect();
  return {
    viewport: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    stage: { top: stage.top, width: stage.width, height: stage.height },
    panel: { top: panel.top, width: panel.width },
    vehicles: window.__sugarCity.world.city.vehicles.length,
    pixelRatio: window.__sugarCity.world.renderer.getPixelRatio(),
    shadows: window.__sugarCity.world.renderer.shadowMap.enabled,
    bokehEnabled: window.__sugarCity.world.bokeh.enabled
  };
});
results.push({ test: '手机布局与性能档位', ...mobileLayout });
if (mobileLayout.bokehEnabled) throw new Error('手机端应关闭景深后处理');

console.log('验收进度：手机触屏操作');
const mobileCenter = await ballCenter(mobilePage);
const cdp = await mobile.newCDPSession(mobilePage);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mobileCenter.x, y: mobileCenter.y }] });
for (let i = 1; i <= 8; i++) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mobileCenter.x + i * 10, y: mobileCenter.y - i * 2 }] });
}
await mobilePage.waitForTimeout(100);
const mobileDragScale = await mobilePage.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await mobilePage.waitForTimeout(300);
const mobileReboundScale = await mobilePage.evaluate(() => window.__sugarCity.world.shellGroup.scale.toArray());
results.push({ test: '手机单指拖拽回弹', mobileDragScale, mobileReboundScale });
console.log('验收进度：手机双指缩放');

const beforePinch = await cameraDistance(mobilePage);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mobileCenter.x - 35, y: mobileCenter.y }, { x: mobileCenter.x + 35, y: mobileCenter.y }] });
for (let i = 1; i <= 3; i++) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mobileCenter.x - 35 - i * 3, y: mobileCenter.y }, { x: mobileCenter.x + 35 + i * 3, y: mobileCenter.y }] });
}
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await mobilePage.waitForTimeout(300);
const afterPinch = await cameraDistance(mobilePage);
results.push({ test: '手机双指缩放', beforePinch, afterPinch });
console.log('验收进度：手机控件与夜景截图');

await mobilePage.evaluate(() => document.querySelector('[data-time="100"]').click());
await mobilePage.waitForTimeout(900);
await mobilePage.evaluate(() => {
  window.scrollTo(0, 0);
  const hue = document.querySelector('#hue-range');
  hue.value = '330';
  hue.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('[data-weather="rain"]').click();
  document.querySelector('#shake-button').click();
  document.querySelector('#bounce-button').click();
});
results.push({ test: '手机控件点按', color: await mobilePage.evaluate(() => window.__sugarCity.state.color), weather: await mobilePage.evaluate(() => window.__sugarCity.state.weather) });

results.push({ test: '浏览器错误', desktop: errors, mobile: mobileErrors });
console.log(JSON.stringify(results, null, 2));
await mobile.close();
}
await browser.close();
