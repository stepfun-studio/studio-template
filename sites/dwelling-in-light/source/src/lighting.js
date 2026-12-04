import * as THREE from 'three';

export const LATITUDE_DEG = 45;
export const LATITUDE = THREE.MathUtils.degToRad(LATITUDE_DEG);
const WINDOW_YAW = THREE.MathUtils.degToRad(-25);

export const SEASONS = {
  spring: { name: '春', label: '春分', declination: 0, note: '春分 · 昼夜均长' },
  summer: { name: '夏', label: '夏至', declination: 23.44, note: '夏至 · 昼长夜短' },
  autumn: { name: '秋', label: '秋分', declination: 0, note: '秋分 · 昼夜均长' },
  winter: { name: '冬', label: '冬至', declination: -23.44, note: '冬至 · 昼短夜长' },
};

export function solarPosition(time, declinationDeg) {
  const declination = THREE.MathUtils.degToRad(declinationDeg);
  const hourAngle = THREE.MathUtils.degToRad((time - 12) * 15);
  const east = -Math.cos(declination) * Math.sin(hourAngle);
  const north = Math.cos(LATITUDE) * Math.sin(declination) - Math.sin(LATITUDE) * Math.cos(declination) * Math.cos(hourAngle);
  const up = Math.sin(LATITUDE) * Math.sin(declination) + Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(hourAngle);
  const x = east * Math.cos(WINDOW_YAW) + north * Math.sin(WINDOW_YAW);
  const z = -east * Math.sin(WINDOW_YAW) + north * Math.cos(WINDOW_YAW);
  return new THREE.Vector3(x, up, z).normalize();
}

export function daylightHours(declinationDeg) {
  const declination = THREE.MathUtils.degToRad(declinationDeg);
  const cosine = -Math.tan(LATITUDE) * Math.tan(declination);
  if (cosine <= -1) return 24;
  if (cosine >= 1) return 0;
  return (2 * THREE.MathUtils.radToDeg(Math.acos(cosine))) / 15;
}

export function smoothstep(min, max, value) {
  const x = THREE.MathUtils.clamp((value - min) / (max - min), 0, 1);
  return x * x * (3 - 2 * x);
}

export function formatTime(value) {
  const normalized = ((value % 24) + 24) % 24;
  const totalMinutes = Math.round(normalized * 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function formatDayLength(hours) {
  const totalMinutes = Math.round(hours * 60);
  return `${Math.floor(totalMinutes / 60)}时${String(totalMinutes % 60).padStart(2, '0')}分`;
}

export function periodLabel(time, altitudeDeg, sunrise, sunset) {
  if (altitudeDeg < -6) return time < 5 ? '深夜' : '夜晚';
  const beforeSunrise = time < sunrise;
  const afterSunset = time > sunset;
  if (beforeSunrise || afterSunset) {
    if (altitudeDeg < 0) return beforeSunrise ? '黎明' : '黄昏';
    return beforeSunrise ? '清晨' : '傍晚';
  }
  if (altitudeDeg < 7) return time < 12 ? '清晨' : '傍晚';
  if (time < 11) return '上午';
  if (time < 14) return '正午';
  if (time < 17) return '午后';
  if (altitudeDeg > 12) return '午后';
  return '傍晚';
}
