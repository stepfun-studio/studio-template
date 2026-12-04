import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createInteriorScene } from './scene.js';
import { SEASONS, LATITUDE_DEG, solarPosition, daylightHours, smoothstep, formatTime, formatDayLength, periodLabel } from './lighting.js';
import './style.css';

const canvas = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const slider = document.querySelector('#time-slider');
const playButton = document.querySelector('#play');
const timeElement = document.querySelector('#time');
const periodElement = document.querySelector('#period');
const dayLengthElement = document.querySelector('#day-length');
const altitudeStatElement = document.querySelector('#altitude-stat');
const sunriseElement = document.querySelector('#sunrise');
const sunsetElement = document.querySelector('#sunset');
const seasonNoteElement = document.querySelector('#season-note');
const seasonButtons = [...document.querySelectorAll('.season-button')];
const detailsToggle = document.querySelector('#details-toggle');
const detailsPanel = document.querySelector('#details-panel');
const ceilingToggle = document.querySelector('#ceiling-toggle');
const decorateToggle = document.querySelector('#decorate-toggle');
const decoratePanel = document.querySelector('#decorate-panel');
const decorateClose = document.querySelector('#decorate-close');
const seasonalDecor = document.querySelector('#seasonal-decor');
const randomDecor = document.querySelector('#random-decor');
const resetDecor = document.querySelector('#reset-decor');
const decorateTabs = [...document.querySelectorAll('[data-decorate-tab]')];
const decorateColorPanel = document.querySelector('#decorate-color-panel');
const decorateFurniturePanel = document.querySelector('#decorate-furniture-panel');
const furnitureList = document.querySelector('#furniture-list');
const moveFurnitureButton = document.querySelector('#move-furniture');
const storeFurnitureButton = document.querySelector('#store-furniture');
const placeFurnitureButton = document.querySelector('#place-furniture');
const rotateFurnitureButton = document.querySelector('#rotate-furniture');
const resetFurnitureButton = document.querySelector('#reset-furniture');
const randomLayoutButton = document.querySelector('#random-layout');
const storeAllButton = document.querySelector('#store-all');
const placeAllButton = document.querySelector('#place-all');
const hint = document.querySelector('#scene-hint');
const introFade = document.querySelector('#intro-fade');
const skipIntroButton = document.querySelector('#skip-intro');
const previewBanner = document.querySelector('#preview-banner');
const previewBannerText = document.querySelector('#preview-banner-text');

const isCompact = window.matchMedia('(max-width: 760px)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(window.location.search);
const requestedTreeStyle = window.__TREE_STYLE__ || query.get('tree') || 'original';
const treeStyle = ['clay', 'facet'].includes(requestedTreeStyle) ? requestedTreeStyle : 'original';
const requestedBlossomStyle = window.__BLOSSOM_STYLE__ || query.get('blossom') || 'default';
const blossomStyle = ['petal', 'catkin'].includes(requestedBlossomStyle) ? requestedBlossomStyle : 'default';
const treeStyleNames = { original: '', clay: '黏土圆冠', facet: '折纸晶簇' };
const blossomStyleNames = { default: '', petal: '五瓣花簇', catkin: '下垂花穗' };
const variantName = [treeStyleNames[treeStyle], blossomStyleNames[blossomStyle]].filter(Boolean).join(' · ');
if (variantName) document.title = `栖光 · 四季之间 — ${variantName}`;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompact ? 1.5 : 1.8));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd8b29c);
scene.fog = new THREE.Fog(0xd8b29c, 15, 28);

const camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, 0.1, 60);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 4.7;
controls.maxDistance = 11;
controls.minPolarAngle = 0.82;
controls.maxPolarAngle = 1.5;
controls.minAzimuthAngle = -0.62;
controls.maxAzimuthAngle = 0.62;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.7;

const interior = createInteriorScene(scene, { treeStyle, blossomStyle });

const hemisphere = new THREE.HemisphereLight(0xfff1dd, 0x6b4a3a, 1.1);
scene.add(hemisphere);
const ambient = new THREE.AmbientLight(0xffe7cf, 0.28);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffd6a0, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(isCompact ? 1024 : 2048, isCompact ? 1024 : 2048);
sun.shadow.camera.left = -7;
sun.shadow.camera.right = 7;
sun.shadow.camera.top = 7;
sun.shadow.camera.bottom = -7;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 35;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 3;
sun.target.position.set(0, 0.5, -0.3);
scene.add(sun, sun.target);

const windowFill = new THREE.PointLight(0xffd9b0, 2.4, 9, 2);
windowFill.position.set(-0.35, 2.75, -2.75);
scene.add(windowFill);

const skyFill = new THREE.DirectionalLight(0xd8e7f0, 0.5);
skyFill.position.set(-3, 6, -8);
scene.add(skyFill);

const moonFill = new THREE.DirectionalLight(0x8fa8d8, 0);
moonFill.position.set(-5, 8, 4);
scene.add(moonFill);

const state = {
  targetTime: 15.5,
  displayTime: 15.5,
  targetSeason: 'autumn',
  declination: SEASONS.autumn.declination,
  targetDeclination: SEASONS.autumn.declination,
  playing: false,
  lastUiUpdate: 0,
  lastShadowTime: -100,
  lastShadowDeclination: -100,
  resetTween: null,
  intro: { phase: 'idle', previewStart: 0, duration: 5000, from: 5.5, to: 21.5, fadeTimer: null },
  frames: 0,
  fps: 0,
  fpsTime: 0,
};

function defaultView() {
  const aspect = window.innerWidth / window.innerHeight;
  if (aspect < 0.78) {
    return { position: new THREE.Vector3(0, 2.25, 9.1), target: new THREE.Vector3(0, 0.9, -1.0), fov: 50 };
  }
  if (window.innerHeight < 560 && aspect > 1.3) {
    return { position: new THREE.Vector3(0.2, 2.3, 7.6), target: new THREE.Vector3(0, 1.25, -1.0), fov: 46 };
  }
  return { position: new THREE.Vector3(0.32, 2.28, 7.15), target: new THREE.Vector3(0, 1.28, -1.0), fov: 44 };
}

function applyDefaultView(immediate = true) {
  const view = defaultView();
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
  if (immediate || reducedMotion) {
    camera.position.copy(view.position);
    controls.target.copy(view.target);
    controls.update();
    state.resetTween = null;
  } else {
    state.resetTween = {
      elapsed: 0,
      fromPosition: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPosition: view.position,
      toTarget: view.target,
    };
  }
}

applyDefaultView(true);

function setPlaying(playing) {
  state.playing = playing;
  playButton.classList.toggle('is-playing', playing);
  playButton.setAttribute('aria-pressed', String(playing));
  playButton.setAttribute('aria-label', playing ? '暂停光影播放' : '播放一天的光影');
}

function setTime(value, pause = true) {
  state.targetTime = THREE.MathUtils.clamp(Number(value), 0, 24);
  slider.value = String(state.targetTime);
  if (pause) setPlaying(false);
  updateUi(true);
}

function setSeason(season) {
  if (!SEASONS[season]) return;
  state.targetSeason = season;
  state.targetDeclination = SEASONS[season].declination;
  seasonButtons.forEach((button) => {
    const active = button.dataset.season === season;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  seasonNoteElement.textContent = SEASONS[season].note;
  updateUi(true);
}

const previewLabel = (time) => {
  if (time < 8) return '晨光';
  if (time < 11) return '上午';
  if (time < 14) return '正午';
  if (time < 17.5) return '午后';
  if (time < 20) return '暮色';
  return '夜灯';
};
const finishIntro = () => {
  if (state.intro.fadeTimer) window.clearTimeout(state.intro.fadeTimer);
  state.intro.fadeTimer = null;
  state.intro.phase = 'idle';
  previewBanner.hidden = true;
  skipIntroButton.hidden = true;
  introFade.hidden = true;
  document.body.classList.remove('intro-active', 'is-previewing');
  controls.enabled = true;
  applyDefaultView(true);
  state.targetTime = 15.5;
  state.displayTime = 15.5;
  slider.value = '15.5';
  setPlaying(false);
  updateUi(true);
};
const startIntroPreview = () => {
  state.intro.phase = 'preview';
  state.intro.previewStart = performance.now();
  state.targetTime = state.intro.from;
  state.displayTime = state.intro.from;
  slider.value = String(state.intro.from);
  previewBannerText.textContent = previewLabel(state.intro.from);
  previewBanner.hidden = false;
  document.body.classList.add('is-previewing');
  setPlaying(false);
  updateUi(true);
};
const startIntro = (force = false) => {
  if (state.intro.phase !== 'idle' || reducedMotion || (!force && query.get('intro') === '0')) return;
  state.intro.phase = 'fade';
  introFade.hidden = false;
  introFade.classList.remove('is-ready');
  document.body.classList.add('intro-active');
  skipIntroButton.hidden = false;
  void introFade.offsetWidth;
  introFade.classList.add('is-ready');
  state.intro.fadeTimer = window.setTimeout(() => {
    introFade.hidden = true;
    startIntroPreview();
  }, 650);
};
skipIntroButton.addEventListener('click', finishIntro);

slider.addEventListener('input', (event) => setTime(event.target.value));
slider.addEventListener('pointerdown', () => setPlaying(false));
playButton.addEventListener('click', () => setPlaying(!state.playing));
seasonButtons.forEach((button) => button.addEventListener('click', () => setSeason(button.dataset.season)));
detailsToggle.addEventListener('click', () => {
  const expanded = detailsToggle.getAttribute('aria-expanded') === 'true';
  detailsToggle.setAttribute('aria-expanded', String(!expanded));
  detailsToggle.title = expanded ? '展开光影详情' : '收起光影详情';
  detailsPanel.hidden = expanded;
});

let ceilingVisible = true;
ceilingToggle.addEventListener('click', () => {
  ceilingVisible = !ceilingVisible;
  interior.setCeilingVisible(ceilingVisible);
  ceilingToggle.setAttribute('aria-pressed', String(ceilingVisible));
  ceilingToggle.textContent = ceilingVisible ? '屋顶 · 显示' : '屋顶 · 隐藏';
});

let selectedFurnitureKey = null;
let furnitureMoveMode = false;
let activeDecorateTab = 'color';
const setDecorateOpen = (open) => {
  decoratePanel.hidden = !open;
  decorateToggle.setAttribute('aria-pressed', String(open));
  decorateToggle.setAttribute('aria-label', open ? '关闭家具布置' : '打开家具布置');
  if (!open) setFurnitureMoveMode(false);
};
decorateToggle.addEventListener('click', () => setDecorateOpen(decoratePanel.hidden));
decorateClose.addEventListener('click', () => setDecorateOpen(false));

const syncSwatches = (colors) => {
  document.querySelectorAll('.swatches').forEach((group) => {
    const activeColor = colors[group.dataset.target];
    group.querySelectorAll('button').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.color.toLowerCase() === activeColor.toLowerCase());
    });
  });
};
const disableSeasonalDecor = () => {
  seasonalDecor.setAttribute('aria-pressed', 'false');
  interior.setSeasonalFurniture(false);
};
document.querySelectorAll('.swatches button').forEach((button) => {
  button.addEventListener('click', () => {
    disableSeasonalDecor();
    const colors = interior.setFurnitureColor(button.parentElement.dataset.target, button.dataset.color);
    syncSwatches(colors);
  });
});
randomDecor.addEventListener('click', () => {
  disableSeasonalDecor();
  syncSwatches(interior.randomizeFurniture());
});
resetDecor.addEventListener('click', () => {
  disableSeasonalDecor();
  syncSwatches(interior.resetFurniture());
});
seasonalDecor.addEventListener('click', () => {
  const enabled = seasonalDecor.getAttribute('aria-pressed') !== 'true';
  seasonalDecor.setAttribute('aria-pressed', String(enabled));
  const result = interior.setSeasonalFurniture(enabled);
  syncSwatches(result.colors);
});

const setFurnitureMoveMode = (enabled) => {
  furnitureMoveMode = Boolean(enabled) && !decoratePanel.hidden && activeDecorateTab === 'furniture';
  moveFurnitureButton.setAttribute('aria-pressed', String(furnitureMoveMode));
  canvas.style.cursor = furnitureMoveMode ? 'grab' : (activeDecorateTab === 'furniture' && !decoratePanel.hidden ? 'pointer' : 'default');
};
const renderFurnitureList = () => {
  const items = interior.getFurnitureItems();
  furnitureList.innerHTML = items.map((item) => `
    <button class="furniture-item${item.selected ? ' is-selected' : ''}" type="button" data-furniture-key="${item.key}">
      <span>${item.name}</span><small>${item.stored ? '已收纳' : '在房间'}</small>
    </button>`).join('');
  furnitureList.querySelectorAll('[data-furniture-key]').forEach((button) => {
    button.addEventListener('click', () => selectFurniture(button.dataset.furnitureKey));
  });
  const selected = items.find((item) => item.key === selectedFurnitureKey);
  moveFurnitureButton.disabled = !selected || selected.stored;
  storeFurnitureButton.disabled = !selected || selected.stored;
  placeFurnitureButton.disabled = !selected || !selected.stored;
  rotateFurnitureButton.disabled = !selected || selected.stored;
  resetFurnitureButton.disabled = !selected;
  if (!selected || selected.stored) setFurnitureMoveMode(false);
};
const selectFurniture = (key) => {
  selectedFurnitureKey = key;
  interior.selectFurniture(key);
  renderFurnitureList();
};
const setDecorateTab = (tab) => {
  activeDecorateTab = tab;
  decorateTabs.forEach((button) => {
    const active = button.dataset.decorateTab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
  decorateColorPanel.hidden = tab !== 'color';
  decorateFurniturePanel.hidden = tab !== 'furniture';
  canvas.style.cursor = tab === 'furniture' ? 'pointer' : 'default';
  if (tab === 'furniture') {
    if (!selectedFurnitureKey) selectFurniture(interior.getFurnitureItems()[0]?.key || null);
    renderFurnitureList();
  } else {
    setFurnitureMoveMode(false);
  }
};
decorateTabs.forEach((button) => button.addEventListener('click', () => setDecorateTab(button.dataset.decorateTab)));
moveFurnitureButton.addEventListener('click', () => setFurnitureMoveMode(!furnitureMoveMode));
storeFurnitureButton.addEventListener('click', () => {
  if (!selectedFurnitureKey) return;
  interior.setFurnitureStored(selectedFurnitureKey, true);
  setFurnitureMoveMode(false);
  renderFurnitureList();
});
placeFurnitureButton.addEventListener('click', () => {
  if (!selectedFurnitureKey) return;
  interior.setFurnitureStored(selectedFurnitureKey, false);
  renderFurnitureList();
});
rotateFurnitureButton.addEventListener('click', () => {
  if (!selectedFurnitureKey) return;
  interior.rotateFurniture(selectedFurnitureKey);
  renderFurnitureList();
});
resetFurnitureButton.addEventListener('click', () => {
  if (!selectedFurnitureKey) return;
  interior.resetFurnitureTransform(selectedFurnitureKey);
  renderFurnitureList();
});
randomLayoutButton.addEventListener('click', () => {
  interior.randomizeFurnitureLayout();
  renderFurnitureList();
});
storeAllButton.addEventListener('click', () => {
  interior.setAllFurnitureStored(true);
  setFurnitureMoveMode(false);
  renderFurnitureList();
});
placeAllButton.addEventListener('click', () => {
  interior.setAllFurnitureStored(false);
  renderFurnitureList();
});

const furnitureRaycaster = new THREE.Raycaster();
const furniturePointer = new THREE.Vector2();
const furnitureFloorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const furniturePlanePoint = new THREE.Vector3();
let draggingFurniture = null;
const updateFurniturePointer = (event) => {
  const rect = canvas.getBoundingClientRect();
  furniturePointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  furniturePointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  furnitureRaycaster.setFromCamera(furniturePointer, camera);
};
const findFurnitureHit = (event) => {
  updateFurniturePointer(event);
  const hits = furnitureRaycaster.intersectObjects(interior.root.children, true);
  for (const hit of hits) {
    let object = hit.object;
    while (object) {
      if (object.userData.furnitureKey) return { key: object.userData.furnitureKey, point: hit.point };
      object = object.parent;
    }
  }
  return null;
};
canvas.addEventListener('pointerdown', (event) => {
  if (decoratePanel.hidden || activeDecorateTab !== 'furniture') return;
  const hit = findFurnitureHit(event);
  if (!hit) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  selectFurniture(hit.key);
  const item = interior.getFurnitureItems().find((entry) => entry.key === hit.key);
  if (!item || item.stored || !furnitureMoveMode) return;
  if (!furnitureRaycaster.ray.intersectPlane(furnitureFloorPlane, furniturePlanePoint)) return;
  draggingFurniture = {
    key: hit.key,
    pointerId: event.pointerId,
    offsetX: item.position[0] - furniturePlanePoint.x,
    offsetZ: item.position[2] - furniturePlanePoint.z,
  };
  controls.enabled = false;
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = 'grabbing';
}, { capture: true });
canvas.addEventListener('pointermove', (event) => {
  if (!draggingFurniture) return;
  event.preventDefault();
  updateFurniturePointer(event);
  if (!furnitureRaycaster.ray.intersectPlane(furnitureFloorPlane, furniturePlanePoint)) return;
  interior.moveFurniture(
    draggingFurniture.key,
    furniturePlanePoint.x + draggingFurniture.offsetX,
    furniturePlanePoint.z + draggingFurniture.offsetZ,
  );
}, { capture: true });
const finishFurnitureDrag = (event) => {
  if (!draggingFurniture) return;
  if (canvas.hasPointerCapture(draggingFurniture.pointerId)) canvas.releasePointerCapture(draggingFurniture.pointerId);
  draggingFurniture = null;
  controls.enabled = true;
  canvas.style.cursor = furnitureMoveMode ? 'grab' : 'default';
  renderFurnitureList();
};
canvas.addEventListener('pointerup', finishFurnitureDrag, { capture: true });
canvas.addEventListener('pointercancel', finishFurnitureDrag, { capture: true });

document.querySelector('#reset-view').addEventListener('click', () => applyDefaultView(false));
document.querySelector('#fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Fullscreen can be unavailable in embedded previews; the scene remains usable.
  }
});

let hintTimer = window.setTimeout(() => hint.classList.add('is-hidden'), 9000);
canvas.addEventListener('pointerdown', () => {
  hint.classList.add('is-hidden');
  window.clearTimeout(hintTimer);
}, { once: true });

function updateUi(force = false) {
  const now = performance.now();
  if (!force && now - state.lastUiUpdate < 90) return;
  state.lastUiUpdate = now;
  const display = state.targetTime >= 23.999 ? '24:00' : formatTime(state.targetTime);
  timeElement.textContent = display;
  const length = daylightHours(state.declination);
  const sunrise = 12 - length / 2;
  const sunset = 12 + length / 2;
  const sunVector = solarPosition(state.displayTime, state.declination);
  const altitudeRaw = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(sunVector.y, -1, 1)));
  const altitude = Math.round(altitudeRaw);
  periodElement.textContent = periodLabel(state.displayTime, altitudeRaw, sunrise, sunset);
  dayLengthElement.textContent = formatDayLength(length);
  sunriseElement.textContent = formatTime(sunrise);
  sunsetElement.textContent = formatTime(sunset);
  altitudeStatElement.textContent = `${altitude}°`;
  document.documentElement.style.setProperty('--dawn', `${(sunrise / 24) * 100}%`);
  document.documentElement.style.setProperty('--dusk', `${(sunset / 24) * 100}%`);
}

function updateLighting(delta) {
  const timeBlend = 1 - Math.exp(-delta * 13);
  let difference = state.targetTime - state.displayTime;
  if (difference > 12) difference -= 24;
  if (difference < -12) difference += 24;
  state.displayTime = (state.displayTime + difference * timeBlend + 24) % 24;
  state.declination = THREE.MathUtils.lerp(state.declination, state.targetDeclination, 1 - Math.exp(-delta * 3.4));

  const sunVector = solarPosition(state.displayTime, state.declination);
  const daylight = smoothstep(-0.075, 0.11, sunVector.y);
  const night = 1 - smoothstep(-0.12, 0.1, sunVector.y);
  const highSun = smoothstep(0.04, 0.62, sunVector.y);

  sun.position.copy(sunVector).multiplyScalar(15);
  sun.intensity = daylight * 3.25;
  sun.color.set(0xff9856).lerp(new THREE.Color(0xfff0cf), highSun);
  hemisphere.intensity = 0.2 + daylight * 1.01;
  hemisphere.color.set(0x8fa5c7).lerp(new THREE.Color(0xfff1dd), daylight);
  hemisphere.groundColor.set(0x30384b).lerp(new THREE.Color(0x8a6048), daylight);
  ambient.intensity = 0.1 + daylight * 0.22;
  windowFill.intensity = daylight * 2.8;
  skyFill.intensity = 0.08 + daylight * 0.5;
  moonFill.intensity = night * 0.28;
  renderer.toneMappingExposure = 0.8 + daylight * 0.3;
  scene.background.set(0x253048).lerp(new THREE.Color(0xd8b29c), daylight);
  scene.fog.color.copy(scene.background);

  interior.updateBeam(sunVector, daylight);
  interior.updateSky(sunVector, night);
  interior.updateLamp(night);
  interior.updateSeason(state.targetSeason, delta);

  if (Math.abs(state.displayTime - state.lastShadowTime) > 0.002 || Math.abs(state.declination - state.lastShadowDeclination) > 0.002) {
    renderer.shadowMap.needsUpdate = true;
    state.lastShadowTime = state.displayTime;
    state.lastShadowDeclination = state.declination;
  }
  return { sunVector, daylight, night };
}

function onResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  const view = defaultView();
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 760 ? 1.5 : 1.8));
  renderer.setSize(width, height, false);
}

window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);

const clock = new THREE.Clock();
let elapsed = 0;
let firstFrame = true;

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  elapsed += delta;
  if (state.intro.phase === 'preview') {
    const progress = Math.min(1, (performance.now() - state.intro.previewStart) / state.intro.duration);
    const eased = progress * progress * (3 - 2 * progress);
    state.targetTime = THREE.MathUtils.lerp(state.intro.from, state.intro.to, eased);
    state.displayTime = state.targetTime;
    slider.value = String(state.targetTime);
    previewBannerText.textContent = previewLabel(state.targetTime);
    if (progress >= 1) finishIntro();
  }
  if (state.playing) {
    state.targetTime = (state.targetTime + delta * 0.42) % 24;
    slider.value = String(state.targetTime);
  }

  if (state.resetTween) {
    state.resetTween.elapsed += delta;
    const progress = Math.min(1, state.resetTween.elapsed / 0.85);
    const eased = progress * progress * (3 - 2 * progress);
    camera.position.lerpVectors(state.resetTween.fromPosition, state.resetTween.toPosition, eased);
    controls.target.lerpVectors(state.resetTween.fromTarget, state.resetTween.toTarget, eased);
    if (progress >= 1) state.resetTween = null;
  }

  const lightState = updateLighting(delta);
  interior.updateParticles(delta, elapsed, lightState.daylight);
  controls.update();
  updateUi();
  renderer.render(scene, camera);

  state.frames += 1;
  state.fpsTime += delta;
  if (state.fpsTime >= 1) {
    state.fps = Math.round(state.frames / state.fpsTime);
    state.frames = 0;
    state.fpsTime = 0;
  }

  if (firstFrame) {
    firstFrame = false;
    window.setTimeout(() => {
      loading.classList.add('is-ready');
      window.setTimeout(startIntro, 850);
    }, 250);
  }
}

renderer.setAnimationLoop(animate);

window.__roomDebug = {
  setTime,
  setSeason,
  getFurnitureBounds: interior.getFurnitureBounds,
  moveFurniture: interior.moveFurniture,
  rotateFurniture: interior.rotateFurniture,
  randomizeFurnitureLayout: interior.randomizeFurnitureLayout,
  startIntro,
  skipIntro: finishIntro,
  getState: () => {
    const length = daylightHours(state.declination);
    const sunrise = 12 - length / 2;
    const sunset = 12 + length / 2;
    const altitude = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(solarPosition(state.displayTime, state.declination).y, -1, 1)));
    return {
      time: state.displayTime,
      targetTime: state.targetTime,
      season: state.targetSeason,
      declination: state.declination,
      daylightHours: length,
      sunrise: formatTime(sunrise),
      sunset: formatTime(sunset),
      period: periodLabel(state.displayTime, altitude, sunrise, sunset),
      sunAltitude: altitude,
      playing: state.playing,
      introPhase: state.intro.phase,
      fps: state.fps,
      meshes: interior.objectCount,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      latitude: LATITUDE_DEG,
      treeStyle: interior.treeStyle,
      blossomStyle: interior.blossomStyle,
      ceilingVisible: interior.getCeilingVisible(),
      furnitureColors: interior.getFurnitureColors(),
      seasonalFurniture: interior.isSeasonalFurniture(),
      furniture: interior.getFurnitureItems(),
      sunPatch: interior.getSunPatchState(),
    };
  },
  renderer,
  scene,
  camera,
  controls,
};
