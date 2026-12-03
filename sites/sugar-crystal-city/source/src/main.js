import './style.css';
import { createWorld } from './world.js';
import { createInteraction } from './interaction.js';
import { createUI } from './ui.js';

const host = document.querySelector('#canvas-host');
const loading = document.querySelector('#loading');
const errorPanel = document.querySelector('#webgl-error');
const quality = {
  mobile: window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760
};

let targetTime = 0.5;
let actualTime = 0.5;
let interaction = null;
let world = null;

const ui = createUI({
  onTime: (value) => { targetTime = value; },
  onColor: (name) => world?.setJellyColor(name),
  onWeather: (name) => world?.setWeather(name),
  onSoftnessPreview: (value) => interaction?.previewSoftness(value),
  onShake: () => interaction?.triggerShake(),
  onBounce: () => interaction?.triggerBounce(),
  onCruise: (value) => interaction?.setCruise(value)
});

try {
  world = createWorld(host, quality);
  interaction = createInteraction({
    canvas: world.renderer.domElement,
    camera: world.camera,
    shell: world.shell,
    jellyRoot: world.jellyRoot,
    shellGroup: world.shellGroup,
    getSoftness: () => ui.state.softness,
    onManualCamera: (value) => ui.setCruise(value)
  });
  interaction.setCruise(ui.state.cruise);
  world.setJellyColor(ui.state.customColor);
  world.setWeather(ui.state.weather);
} catch (error) {
  console.error(error);
  loading.classList.add('done');
  errorPanel.hidden = false;
}

let previous = performance.now();
let elapsed = 0;
let firstFrame = true;

function animate(now) {
  const delta = Math.min(0.12, Math.max(0.001, (now - previous) / 1000));
  previous = now;
  elapsed += delta;
  actualTime += (targetTime - actualTime) * (1 - Math.exp(-delta * 6.5));

  let remaining = delta;
  while (remaining > 0) {
    const step = Math.min(0.02, remaining);
    interaction?.update(step);
    remaining -= step;
  }
  world?.update(elapsed, delta, actualTime);
  world?.render();

  if (firstFrame) {
    firstFrame = false;
    requestAnimationFrame(() => {
      setTimeout(() => loading.classList.add('done'), 280);
    });
  }
}

if (world) {
  world.renderer.setAnimationLoop(animate);
  world.renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    errorPanel.hidden = false;
  });
}

window.__sugarCity = {
  get world() { return world; },
  get interaction() { return interaction; },
  get state() { return { ...ui.state, targetTime, actualTime }; },
  setTime: (value) => ui.setTime(value),
  setColor: (value) => ui.setColor(value),
  setCustomColor: (value) => ui.setCustomColor(value),
  setWeather: (value) => ui.setWeather(value),
  setCruise: (value) => ui.setCruise(value),
  triggerShake: () => interaction?.triggerShake(),
  triggerBounce: () => interaction?.triggerBounce()
};
