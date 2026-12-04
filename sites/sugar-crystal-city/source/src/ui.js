const colorNames = { mint: '薄荷', lilac: '淡紫', honey: '蜂蜜' };
const colorHex = { mint: '#9fe3c8', lilac: '#c5afe9', honey: '#f1cc7d' };
const weatherNames = { clear: '晴朗', cloudy: '多云', rain: '雨', snow: '雪' };

function hexToHue(hex) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  let hue = 0;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  return Math.round((hue * 60 + 360) % 360);
}

function hslToHex(hue, saturation = 0.65, lightness = 0.68) {
  const h = ((hue % 360) + 360) % 360 / 360;
  const s = saturation;
  const l = lightness;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const toHex = (value) => Math.round(value * 255).toString(16).padStart(2, '0');
  return `#${toHex(channel(h + 1 / 3))}${toHex(channel(h))}${toHex(channel(h - 1 / 3))}`;
}

function timeReadout(value) {
  if (value < 18) return '白天 · 10:24';
  if (value < 40) return '午后 · 16:10';
  if (value < 68) return '黄昏 · 18:42';
  if (value < 78) return '入夜 · 20:36';
  return '深夜 · 23:18';
}

function softName(value) {
  if (value < 25) return '紧实利落';
  if (value < 55) return '轻盈弹性';
  if (value < 80) return '柔软 Q 弹';
  return '极致软糯';
}

export function createUI(callbacks = {}) {
  const timeRange = document.querySelector('#time-range');
  const softRange = document.querySelector('#soft-range');
  const timeButtons = [...document.querySelectorAll('[data-time]')];
  const hueRange = document.querySelector('#hue-range');
  const weatherButtons = [...document.querySelectorAll('[data-weather]')];
  const weatherName = document.querySelector('#weather-name');
  const cruiseInputs = [...document.querySelectorAll('[data-cruise]')];
  const readout = document.querySelector('#time-readout');
  const colorName = document.querySelector('#color-name');
  const softLabel = document.querySelector('#soft-name');
  const shakeButton = document.querySelector('#shake-button');
  const bounceButton = document.querySelector('#bounce-button');

  const state = { time: 50, softness: 0.66, color: 'custom', customColor: colorHex.mint, weather: 'clear', cruise: true };

  function setTime(value) {
    state.time = Number(value);
    timeRange.value = String(state.time);
    document.querySelector('.app').dataset.uiTheme = state.time < 38 ? 'light' : 'dark';
    readout.textContent = timeReadout(state.time);
    const active = state.time < 25 ? 0 : state.time < 75 ? 50 : 100;
    timeButtons.forEach((button) => {
      button.classList.toggle('active', Number(button.dataset.time) === active);
    });
    callbacks.onTime?.(state.time / 100);
  }

  function setSoftness(value) {
    state.softness = Number(value) / 100;
    softRange.value = String(value);
    softLabel.textContent = softName(Number(value));
    callbacks.onSoftness?.(state.softness);
  }

  function setColor(name) {
    if (!colorHex[name]) return;
    state.color = 'custom';
    state.customColor = colorHex[name];
    hueRange.value = String(hexToHue(state.customColor));
    hueRange.style.setProperty('--thumb-color', state.customColor);
    colorName.textContent = state.customColor.toUpperCase();
    callbacks.onColor?.(state.customColor);
  }

  function setCustomColor(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
    state.color = 'custom';
    state.customColor = hex.toLowerCase();
    hueRange.value = String(hexToHue(state.customColor));
    hueRange.style.setProperty('--thumb-color', state.customColor);
    colorName.textContent = state.customColor.toUpperCase();
    callbacks.onColor?.(state.customColor);
  }

  function setWeather(name) {
    state.weather = weatherNames[name] ? name : 'clear';
    weatherName.textContent = weatherNames[state.weather];
    weatherButtons.forEach((button) => {
      const selected = button.dataset.weather === state.weather;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    callbacks.onWeather?.(state.weather);
  }

  function setCruise(value) {
    state.cruise = Boolean(value);
    cruiseInputs.forEach((input) => { input.checked = state.cruise; });
    callbacks.onCruise?.(state.cruise);
  }

  timeRange.addEventListener('input', () => setTime(timeRange.value));
  softRange.addEventListener('input', () => setSoftness(softRange.value));
  softRange.addEventListener('change', () => callbacks.onSoftnessPreview?.(state.softness));
  timeButtons.forEach((button) => button.addEventListener('click', () => setTime(button.dataset.time)));
  hueRange.addEventListener('input', () => setCustomColor(hslToHex(Number(hueRange.value))));
  weatherButtons.forEach((button) => button.addEventListener('click', () => setWeather(button.dataset.weather)));
  cruiseInputs.forEach((input) => input.addEventListener('change', () => setCruise(input.checked)));
  shakeButton.addEventListener('click', () => {
    callbacks.onShake?.();
    shakeButton.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }],
      { duration: 260, easing: 'ease-out' }
    );
  });
  bounceButton.addEventListener('click', () => {
    callbacks.onBounce?.();
    bounceButton.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(2px)' }, { transform: 'translateY(-2px)' }, { transform: 'translateY(0)' }],
      { duration: 320, easing: 'ease-out' }
    );
  });

  setTime(state.time);
  setSoftness(state.softness * 100);
  setCustomColor(state.customColor);
  setWeather(state.weather);
  setCruise(state.cruise);

  return { state, setTime, setSoftness, setColor, setCustomColor, setWeather, setCruise };
}
