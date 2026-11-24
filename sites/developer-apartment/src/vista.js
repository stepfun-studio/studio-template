// 窗景：走进任何一层（第一人称）时，窗外是同一条巴黎街，但每层是一天里不同的时刻。
//
// 构成（由近到远）：
//   street.js 的街道（复用开场那条街：人行道、路灯、报亭……整组随楼层下移 index*H，窗台正好落在该层）
//   对街一排奥斯曼楼（正对窗户开一条小街，街尽头看得到铁塔）+ 两侧行道树、路灯
//   城市屋顶（合并成两块网格：墙 + 孟莎屋顶；墙上的窗格在着色器里按世界坐标画，夜里随机亮灯）
//   天际线环（半径 320 的圆筒，一张 canvas：埃菲尔铁塔、圣心堂、荣军院、先贤祠、圣母院……）
//   天空球（跟着相机：渐变、太阳、云、星、月）
// 每层一个时段（PRESETS）：只改 uniform 与少量材质颜色，几何与贴图只建一次、各层共用。
// 只在第一人称时可见；全景与单间视图完全不受影响（STAGE 的覆写在离开时恢复）。
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { H } from './layout.js';
import { STAGE, staged } from './stage.js';
import { tree, lamp, neighbor, morris, bench, bx, cyl, Y, rng } from './street.js';
import { inverseToneMapped } from './post.js';
import { batch } from './batch.js';

const EXPO = 1.06;
// 设计色（屏幕上最终看到的颜色）→ 色调映射之前的线性值：天空、远景直接按设计稿出色
const D = (hex) => inverseToneMapped(hex, EXPO);
const RING = { r: 320, h: 140, cx: -1, W: 4096, Hc: 512 };
const CENTER = new T.Vector2(-1, 0);          // 窗景的中心（小街中线）：远景淡出、天际线环都以它为圆心

// ——— 每层一个时段 ———
// sun / moon：[方位角, 仰角]（弧度）。方位角 0 = 窗户正前方（+z），正值 = 向右（-x）
// tint：街道受光部分的色调；night：窗灯 / 路灯亮度；fade：远景淡入雾色的起止半径
const PRESETS = [
  { name: '101 春晨', zen: '#8db7e2', hor: '#f5dade', haze: '#eadcdc', sun: [-0.8, 0.2], sunCol: [1.7, 1.3, 1.15], glow: 0.55, sunSize: 0.03,
    cloud: 0.32, streak: 0.2, cloudCol: '#fff6f4', cloudDark: '#d6bfca', ring: '#aaa3b8', accent: '#b48a5a', tint: [1.04, 0.98, 1.0], night: 0, lamps: 0,
    leaf: ['#f4bfcd', '#e9a5bb'], fade: [70, 300], petals: true },
  { name: '201 蓝调时刻', zen: '#1d2f63', hor: '#c99aa6', haze: '#6d6d96', sun: [0.5, -0.07], sunCol: [1.2, 0.55, 0.45], glow: 0.45, sunSize: 0.03,
    cloud: 0.22, streak: 0.6, cloudCol: '#8d86b2', cloudDark: '#39416c', ring: '#363e68', accent: '#5d5470', tint: [0.36, 0.4, 0.66], night: 0.9, lamps: 1,
    leaf: ['#4d6a58', '#425e4d'], fade: [55, 260] },
  { name: '301 晴朗清晨', zen: '#4a8fd6', hor: '#d3e6f2', haze: '#d5e2ea', sun: [-1.0, 0.42], sunCol: [1.8, 1.7, 1.5], glow: 0.45, sunSize: 0.03,
    cloud: 0.46, streak: 0.0, cloudCol: '#ffffff', cloudDark: '#b3c2d3', ring: '#9eadbf', accent: '#b8955c', tint: [1, 1, 1.02], night: 0, lamps: 0,
    leaf: ['#93b266', '#7e9f57'], fade: [75, 300] },
  { name: '401 正午', zen: '#2a7ee2', hor: '#bfe1f6', haze: '#cde3f1', sun: [0.4, 1.2], sunCol: [1.6, 1.55, 1.4], glow: 0.2, sunSize: 0.03,
    cloud: 0.38, streak: 0.0, cloudCol: '#ffffff', cloudDark: '#a9bfd6', ring: '#98adc4', accent: '#c29a55', tint: [1.06, 1.04, 1.0], night: 0, lamps: 0,
    leaf: ['#7cae4f', '#6b9d45'], fade: [80, 300], balloons: true },
  { name: '501 紫粉日落', zen: '#46397f', hor: '#f7a48c', haze: '#d293a6', sun: [0.22, 0.04], sunCol: [2.6, 1.3, 0.9], glow: 1.0, sunSize: 0.045,
    cloud: 0.42, streak: 0.85, cloudCol: '#ffb39c', cloudDark: '#77588c', ring: '#7a6589', accent: '#d48b5c', tint: [1.0, 0.76, 0.86], night: 0.3, lamps: 0.6,
    leaf: ['#7d8a5d', '#6c7a50'], fade: [65, 290] },
  { name: '601 金色时刻', zen: '#6c9bd0', hor: '#f9d49b', haze: '#ead0a3', sun: [-0.3, 0.1], sunCol: [2.7, 1.95, 1.1], glow: 0.85, sunSize: 0.04,
    cloud: 0.26, streak: 0.4, cloudCol: '#ffe3b2', cloudDark: '#bd977f', ring: '#ab957f', accent: '#e2a64e', tint: [1.16, 0.97, 0.76], night: 0.1, lamps: 0,
    leaf: ['#c4a24a', '#b48c3e'], fade: [70, 300] },
  { name: '701 雾', zen: '#b4c0c9', hor: '#dde1e2', haze: '#d8dddf', sun: [-0.4, 0.5], sunCol: [0.5, 0.5, 0.5], glow: 0.12, sunSize: 0.04,
    cloud: 0.78, streak: 0.3, cloudCol: '#eef0f1', cloudDark: '#a8b2b9', ring: '#c2c9cd', accent: '#b9bbb6', tint: [0.9, 0.94, 1.0], night: 0.15, lamps: 0.3,
    leaf: ['#8b9b87', '#7d8f7b'], fade: [22, 150] },
  { name: '801 星夜', zen: '#050a20', hor: '#243058', haze: '#1b2444', sun: [0, -0.6], sunCol: [0, 0, 0], glow: 0, sunSize: 0.03,
    cloud: 0.14, streak: 0.5, cloudCol: '#2c3662', cloudDark: '#0e1430', ring: '#131a35', accent: '#f0b257', tint: [0.17, 0.21, 0.4], night: 1, lamps: 1,
    leaf: ['#22342f', '#1c2c28'], fade: [60, 280], stars: 1, moon: [0.55, 0.42], beam: true, sparkle: true },
  { name: '顶楼 日落', zen: '#5468ab', hor: '#ffc09a', haze: '#e6b4a8', sun: [0.55, 0.07], sunCol: [2.7, 1.6, 1.0], glow: 1.0, sunSize: 0.045,
    cloud: 0.34, streak: 0.7, cloudCol: '#ffc6a6', cloudDark: '#956c8e', ring: '#8a7590', accent: '#f0b060', tint: [1.12, 0.85, 0.8], night: 0.2, lamps: 0.5,
    leaf: ['#8a8a55', '#787a4c'], fade: [70, 300] },
];
const dirOf = ([az, el], v = new T.Vector3()) => v.set(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

// ——— 天空球 ———
const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = /* glsl */`
uniform vec3 uZen, uHor, uHaze, uSunDir, uSunCol, uCloudCol, uCloudDark, uMoonDir;
uniform float uGlow, uSunSize, uCloud, uStreak, uStars, uMoon, uTime;
varying vec3 vDir;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = mix(uHor, uZen, pow(clamp(h, 0.0, 1.0), 0.5));
  col = mix(col, uHaze, smoothstep(0.015, -0.05, h));                 // 地平线以下：雾色（与远景淡出同色）
  float cs = dot(d, uSunDir), up = smoothstep(-0.15, 0.04, uSunDir.y);
  col += uSunCol * uGlow * up * (0.22 * pow(max(cs, 0.0), 5.0) + 0.45 * pow(max(cs, 0.0), 40.0)) * smoothstep(-0.08, 0.02, h);
  float disc = smoothstep(cos(uSunSize), cos(uSunSize * 0.8), cs) * up * smoothstep(-0.005, 0.004, h);
  if (h > 0.0 && uCloud > 0.0) {
    vec2 p = d.xz / (h + 0.07);
    p = vec2(p.x, p.y * (1.0 + uStreak * 2.5)) * 0.55 + uTime * vec2(0.010, 0.003);
    float n = fbm(p), n2 = fbm(p + normalize(uSunDir.xz + 1e-4) * 0.06);
    float c = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.25, n) * smoothstep(0.0, 0.1, h);
    float lit = clamp(0.55 + (n - n2) * 5.0, 0.0, 1.0);
    vec3 cc = mix(uCloudDark, uCloudCol, lit) + uSunCol * uGlow * up * 0.35 * pow(max(cs, 0.0), 3.0);
    col = mix(col, cc, c * 0.92);
    disc *= 1.0 - c;
  }
  col = mix(col, uSunCol * 3.0 + 0.5, disc);
  if (uStars > 0.0 && h > 0.0) {
    vec3 q = d * 95.0, cell = floor(q);
    float r = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float s = step(0.975, r) * smoothstep(0.2, 0.0, length(fract(q) - 0.5)) * (0.55 + 0.45 * sin(uTime * 1.7 + r * 90.0));
    col += vec3(0.85, 0.92, 1.25) * s * uStars * smoothstep(0.04, 0.3, h) * (0.6 + 2.5 * fract(r * 37.0));
  }
  if (uMoon > 0.0) {
    float cm = dot(d, uMoonDir);
    col += vec3(0.55, 0.62, 0.85) * uMoon * (0.08 * pow(max(cm, 0.0), 30.0) + 0.25 * pow(max(cm, 0.0), 400.0));
    float md = smoothstep(cos(0.032), cos(0.028), cm);
    vec3 t = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), b = cross(t, uMoonDir);
    vec2 mp = vec2(dot(d, t), dot(d, b)) * 60.0;
    col = mix(col, vec3(2.4, 2.35, 2.15) * (0.82 + 0.18 * noise(mp * 3.0 + 4.0)), md * uMoon);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ——— 天际线环 ———
// canvas 通道：R = 远近（0 近、1 最远，越远越接近雾色）· G = 铜金色（铁塔、荣军院金顶；夜里亮成金色）· B = 夜里亮灯的窗
const RING_FRAG = /* glsl */`
uniform sampler2D uMap; uniform vec3 uNear, uHaze, uAccent, uLit; uniform float uNight, uSparkle, uTime;
varying vec2 vUv;
void main(){
  vec4 t = texture2D(uMap, vec2(1.0 - vUv.x, vUv.y));
  if (t.a < 0.02) discard;
  vec3 col = mix(uNear, uHaze, t.r);
  col = mix(col, uAccent, t.g * (1.0 - 0.6 * uNight));
  col += uLit * (t.b * 1.1 + t.g * 1.5) * uNight;
  if (uSparkle > 0.0) {
    vec2 c = floor(vUv * vec2(${RING.W}.0, ${RING.Hc}.0) / 1.5) + floor(uTime * 9.0) * 17.0;
    float r = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
    col += vec3(4.0, 3.8, 3.4) * step(0.988, r) * step(0.45, t.g) * uSparkle;
  }
  col = mix(col, uHaze, (1.0 - smoothstep(0.0, 0.3, vUv.y)) * 0.45);
  gl_FragColor = vec4(col, t.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function ringTexture() {
  const { W, Hc } = RING, c = document.createElement('canvas'); c.width = W; c.height = Hc;
  const g = c.getContext('2d'), r = rng(2027);
  const kx = W / (2 * Math.PI * RING.r), ky = Hc / RING.h;   // 每"环面米"多少像素
  const X = (az) => W * (0.5 + az / (2 * Math.PI));          // 方位角 → 横坐标（中间 = 窗户正前方）
  const py = (m) => Hc - m * ky;
  const rgb = (R, G = 0, B = 0) => `rgb(${R},${G},${B})`;
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, py(y)) : g.moveTo(x, py(y)))); g.closePath(); g.fill(); };
  const rect = (x0, w, y0, y1, fill) => { g.fillStyle = fill; g.fillRect(x0, py(y1), w, py(y0) - py(y1)); };
  const ell = (x, y, rx, ry, fill, a0 = Math.PI, a1 = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, py(y), rx * kx, ry * ky, 0, a0, a1 + (a1 < a0 ? 2 * Math.PI : 0)); g.closePath(); g.fill(); };
  // 一圈屋顶轮廓：孟莎屋顶 + 烟囱，偶尔一座小穹顶 / 尖塔；lit：夜里亮灯的窗点
  function band(R, h0, h1, lit) {
    let x = -20;
    while (x < W + 20) {
      const w = (12 + r() * 26) * kx, eave = h0 + r() * (h1 - h0), roof = 2.5 + r() * 3, ins = Math.min(w * 0.3, 1.6 * kx);
      poly([[x, 0], [x, eave], [x + ins, eave + roof], [x + w - ins, eave + roof], [x + w, eave], [x + w, 0]], rgb(R));
      for (let i = 0, n = Math.floor(r() * 3); i < n; i++) rect(x + ins + r() * (w - 2 * ins - 2 * kx), 1.2 * kx, eave + roof - 0.3, eave + roof + 1 + r() * 1.4, rgb(R));
      const q = r();
      if (q < 0.035) { ell(x + w / 2, eave + roof, 4 + r() * 3, 5 + r() * 3, rgb(R)); rect(x + w / 2 - 0.6 * kx, 1.2 * kx, eave + roof + 4, eave + roof + 9, rgb(R)); }
      else if (q < 0.06) { const t = eave + roof + 10 + r() * 12; poly([[x + w / 2 - 2.2 * kx, eave + roof], [x + w / 2, t], [x + w / 2 + 2.2 * kx, eave + roof]], rgb(R)); }
      if (lit) for (let yy = 3; yy < eave - 1; yy += 3.1) for (let xx = x + 1.5 * kx; xx < x + w - 1.5 * kx; xx += 3.3 * kx) if (r() < lit) rect(xx, Math.max(1, 1.1 * kx), yy, yy + 1.5, rgb(R, 0, 255));
      x += w;
    }
  }
  // 远山与蒙马特高地（圣心堂所在的小山）
  const SC = -0.62;
  const hill = (x) => 34 * Math.exp(-(((x - X(SC)) / (0.2 * W / (2 * Math.PI))) ** 2));
  { const pts = [[0, 0]]; for (let x = 0; x <= W; x += 8) pts.push([x, 25 + 6 * Math.sin(x * 0.004) + 4 * Math.sin(x * 0.0113 + 1) + hill(x)]); pts.push([W, 0]); poly(pts, rgb(246)); }
  band(236, 22, 32, 0.08);
  // 圣心堂：山顶上的白色穹顶群 + 钟楼
  { const x = X(SC), b = hill(x) + 22, s = rgb(214, 0, 70);
    rect(x - 15 * kx, 30 * kx, b - 12, b + 8, s); rect(x + 13 * kx, 5 * kx, b, b + 26, s); ell(x + 15.5 * kx, b + 26, 2.6, 4, s);
    rect(x - 4 * kx, 8 * kx, b + 8, b + 15, s); ell(x, b + 15, 6, 12, s); rect(x - 0.9 * kx, 1.8 * kx, b + 26, b + 31, s);
    for (const dx of [-10, -6, 6, 10]) { rect(x + (dx - 2) * kx, 4 * kx, b + 8, b + 11, s); ell(x + dx * kx, b + 11, 2.2, 3.6, s); } }
  // 中景屋顶（偶有亮窗）
  band(205, 14, 26, 0.3);
  // 先贤祠（正后方，跨过贴图接缝：左右各画一次）
  for (const x of [0, W]) { const s = rgb(196, 0, 40);
    rect(x - 24 * kx, 48 * kx, 0, 30, s); poly([[x - 9 * kx, 30], [x, 35], [x + 9 * kx, 30]], s);
    rect(x - 10 * kx, 20 * kx, 30, 42, s); rect(x - 8 * kx, 16 * kx, 42, 45, s); ell(x, 45, 8.5, 9, s); rect(x - 1.2 * kx, 2.4 * kx, 53, 59, s); ell(x, 59, 1.6, 2.2, s); }
  // 圣母院（右后方）：双塔 + 尖塔
  { const x = X(2.45), s = rgb(200, 0, 50);
    rect(x - 20 * kx, 40 * kx, 0, 30, s); rect(x - 20 * kx, 7 * kx, 30, 44, s); rect(x - 10 * kx, 7 * kx, 30, 44, s);
    poly([[x + 4 * kx, 30], [x + 6 * kx, 30], [x + 5 * kx, 58]], s); poly([[x + 2 * kx, 30], [x + 5 * kx, 37], [x + 8 * kx, 30]], s); }
  // 蒙帕纳斯大楼（左后方）
  { const x = X(-2.35); rect(x - 9 * kx, 18 * kx, 0, 66, rgb(222, 0, 0)); for (let yy = 4; yy < 64; yy += 2.6) for (let xx = x - 8 * kx; xx < x + 8 * kx; xx += 1.6 * kx) if (r() < 0.45) rect(xx, kx, yy, yy + 1.2, rgb(222, 0, 255)); }
  // 荣军院（右前方）：金顶
  { const x = X(0.6), s = rgb(178, 0, 30), gold = rgb(160, 255, 0);
    rect(x - 26 * kx, 52 * kx, 0, 20, s); rect(x - 8 * kx, 16 * kx, 20, 32, s); rect(x - 9 * kx, 18 * kx, 32, 34, s);
    ell(x, 34, 8.6, 10.5, gold); rect(x - 1.4 * kx, 2.8 * kx, 44, 50, gold); poly([[x - 0.6 * kx, 50], [x, 60], [x + 0.6 * kx, 50]], gold); }
  // 近景屋顶（最深，窗灯最多）
  band(170, 6, 16, 0.4);
  // 埃菲尔铁塔（正前方，小街尽头）：外轮廓 → 抠掉拱门与腿间空隙 → 格构镂空 → 三层平台
  { const x = X(0), top = 98, hw = (h) => 21 * Math.pow(Math.max(0, 1 - h / top), 2.25) + 0.7, s = rgb(130, 170, 60);
    const pts = []; for (let h = 0; h <= top; h += 1) pts.push([x - hw(h) * kx, h]); for (let h = top; h >= 0; h -= 1) pts.push([x + hw(h) * kx, h]);
    poly(pts, s); rect(x - 0.45 * kx, 0.9 * kx, top, top + 14, s);
    g.globalCompositeOperation = 'destination-out';
    ell(x, 0, hw(0) * 0.6, 14, '#000');
    poly([[x - hw(17) * 0.55 * kx, 17], [x, 44], [x + hw(17) * 0.55 * kx, 17]], 'rgba(0,0,0,0.75)');
    g.fillStyle = 'rgba(0,0,0,0.55)';
    for (let h = 2; h < 88; h += 3.2) { const w = hw(h); for (let dx = -w + 1.3; dx < w - 1.3; dx += 2.6) { const cx = x + dx * kx, cy = py(h + 1.6); g.beginPath(); g.moveTo(cx, cy - 1.1 * ky); g.lineTo(cx + 0.9 * kx, cy); g.lineTo(cx, cy + 1.1 * ky); g.lineTo(cx - 0.9 * kx, cy); g.fill(); } }
    g.globalCompositeOperation = 'source-over';
    for (const [h, t] of [[17, 2.4], [37, 1.8], [82, 1.3]]) rect(x - (hw(h) + 1.2) * kx, (hw(h) + 1.2) * 2 * kx, h, h + t, s);
    rect(x - 1.6 * kx, 3.2 * kx, top - 2, top + 1, s); }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; t.premultiplyAlpha = false;
  return t;
}

// ——— 城市屋顶：一圈街区（避开街道与已有建筑），墙 + 屋顶各合成一块网格（顶点色），不投影 ———
const KEEP_OUT = [
  [-100, 70, -60, 4.56],     // 主楼所在街区（street.js 的邻楼）
  [-1e3, 1e3, 4, 25.5],      // 正面街 + 对面人行道
  [14.5, 24.5, -1e3, 1e3],   // 右侧街
  [-6, 4, 20, 1e3],          // 正对窗户的小街
  [-100, 72, 25.5, 46],      // 对街那排楼（下面 OPP）
  [-24, 16, 44, 92],
];
function cityMeshes(M) {
  const r = rng(4242), walls = [], roofs = [];
  const WALL = ['#e9e0cf', '#e3d8c4', '#ddd1bb', '#efe7d8', '#d8ccb6'], ROOF = ['#8a959b', '#7c878e', '#96a0a5', '#6f7a82'];
  const paint = (geo, hex) => { const c = new T.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo; };
  const box = (x0, x1, y0, y1, z0, z1, hex, list) => { const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed(); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); list.push(paint(g, hex)); };
  const mansard = (x0, x1, z0, z1, y0, y1, ins, hex) => {
    const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * ins); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * ins); }
    const ng = g.toNonIndexed(); ng.computeVertexNormals(); ng.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); roofs.push(paint(ng, hex));
  };
  const blocked = (x0, x1, z0, z1) => KEEP_OUT.some(([a, b, c, d]) => x1 > a - 1 && x0 < b + 1 && z1 > c - 1 && z0 < d + 1);
  for (let i = -7; i <= 6; i++) for (let j = -7; j <= 6; j++) {
    const bx0 = CENTER.x + 5 + 48 * i, bx1 = bx0 + 38, bz0 = 27 + 48 * j, bz1 = bz0 + 36;
    for (const [z0, z1] of [[bz0, bz0 + 18], [bz0 + 18, bz1]]) {
      let x = bx0;
      while (x < bx1 - 4) {
        const x1 = Math.min(bx1, x + 9 + r() * 10), cx = (x + x1) / 2 - CENTER.x, cz = (z0 + z1) / 2;
        const d = Math.hypot(cx, cz);
        if (d < 300 && !blocked(x, x1, z0, z1)) {
          const eave = 14 + r() * 8 + (d > 150 ? r() * 4 : 0), roof = 3 + r() * 1.6;
          box(x + 0.1, x1 - 0.1, Y.walk, eave, z0 + 0.1, z1 - 0.1, WALL[Math.floor(r() * WALL.length)], walls);
          mansard(x - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, eave, eave + roof, Math.min(1.6, (x1 - x) / 2 - 0.5), ROOF[Math.floor(r() * ROOF.length)]);
          for (let k = 0, n = 1 + Math.floor(r() * 2); k < n; k++) { const cxx = x + 1 + r() * (x1 - x - 2), czz = z0 + 4 + r() * 10; box(cxx - 0.4, cxx + 0.4, eave + roof - 0.5, eave + roof + 1.1, czz - 0.9, czz + 0.9, WALL[0], walls); }
        }
        x = x1;
      }
    }
  }
  const wallM = staged(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), 'street');
  const roofM = staged(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 }), 'street');
  // 墙上的窗格：按世界坐标画（每 2.2m 一扇、每层 3m），白天略深，夜里随机一半亮灯
  const stagePatch = wallM.onBeforeCompile;
  wallM.onBeforeCompile = (sh, rd) => {
    stagePatch(sh, rd);
    sh.uniforms.uBase = VU.uBase;
    sh.fragmentShader = sh.fragmentShader
      .replace('uniform float uClip', 'uniform float uBase; uniform float uClip')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wn = normalize(cross(dFdx(vStageW), dFdy(vStageW)));
        float ly = vStageW.y - uBase, along = abs(wn.x) > abs(wn.z) ? vStageW.z : vStageW.x;
        vec2 wc = vec2(along / 2.2, (ly - 4.0) / 3.0), wf = fract(wc);
        float winMask = step(abs(wn.y), 0.5) * step(4.0, ly) * step(0.3, wf.x) * step(wf.x, 0.7) * step(0.22, wf.y) * step(wf.y, 0.82);
        float winHash = fract(sin(dot(floor(wc), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= 1.0 - 0.42 * winMask;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uLit * uNight * winMask * step(winHash, 0.42) * (0.55 + winHash);`);
  };
  wallM.customProgramCacheKey = () => 'stage-street-city';
  const mk = (list, m) => { const geo = mergeGeometries(list, false); list.forEach((x) => x.dispose()); const o = new T.Mesh(geo, m); o.receiveShadow = true; o.castShadow = false; o.customDepthMaterial = m.userData.depthMaterial; return o; };
  return [mk(walls, wallM), mk(roofs, roofM)];
}
const VU = { uBase: { value: 0 } };

// ——— 对街：一排奥斯曼楼（面向窗户），正中留一条小街；小街两侧再排两进 ———
const OPP = [
  { x0: -96, x1: -62, z0: 25.5, z1: 46, eave: 17.6, roof: 4.0, tone: 'n3', faces: ['-z'], seed: 40 },
  { x0: -62, x1: -41, z0: 25.5, z1: 46, eave: 18.3, roof: 4.2, tone: 'n2', faces: ['-z'], seed: 41 },
  { x0: -41, x1: -24, z0: 25.5, z1: 46, eave: 17.2, roof: 3.9, tone: 'n1', faces: ['-z'], seed: 42 },
  { x0: -24, x1: -6, z0: 25.5, z1: 44, eave: 18.6, roof: 4.2, tone: 'n3', faces: ['-z', '+x'], seed: 43 },
  { x0: 4, x1: 14.5, z0: 25.5, z1: 44, eave: 17.8, roof: 4.0, tone: 'n4', faces: ['-z', '-x', '+x'], seed: 44 },
  { x0: 24.5, x1: 44, z0: 25.5, z1: 46, eave: 18.4, roof: 4.1, tone: 'n2', faces: ['-z', '-x'], seed: 45 },
  { x0: 44, x1: 70, z0: 25.5, z1: 46, eave: 17.4, roof: 4.0, tone: 'n1', faces: ['-z'], seed: 46 },
  { x0: -24, x1: -6, z0: 44, z1: 68, eave: 17.9, roof: 4.0, tone: 'n1', faces: ['+x'], seed: 47 },
  { x0: 4, x1: 14.5, z0: 44, z1: 66, eave: 18.8, roof: 4.3, tone: 'n3', faces: ['-x'], seed: 48 },
  { x0: -22, x1: -6, z0: 68, z1: 92, eave: 18.4, roof: 4.1, tone: 'n4', faces: ['+x'], seed: 49 },
  { x0: 4, x1: 16, z0: 66, z1: 92, eave: 17.3, roof: 3.9, tone: 'n2', faces: ['-x'], seed: 50 },
];
// 路灯：街上原有的（只补夜里的光晕）+ 窗景新加的
const OLD_LAMPS = [[-2.5, 10.0], [-22, 10.0], [-48, 10.0], [12.6, 9.6], [14.0, -5.5], [25.0, -2]];
const NEW_LAMPS = [[-44, 21.3], [-27, 21.3], [-9, 21.3], [7, 21.3], [30, 21.3], [50, 21.3], [-5.2, 50], [3.2, 64], [-5.2, 80]];

// 一张径向渐变贴图（光晕 / 光池 / 花瓣共用）
function radialTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, s]) => gr.addColorStop(o, s));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function petalTex() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 13, 7, 0.6, 0, 7); g.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// 热气球：车削出的球囊（竖条纹贴图）+ 吊篮
function balloon(colors) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  colors.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 256 / colors.length, 0, 256 / colors.length + 1, 64); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16, y = -1 + 2.15 * a; pts.push(new T.Vector2(Math.max(0.05, Math.sin(Math.PI * Math.min(1, a * 1.12)) * (a < 0.35 ? 0.45 + a * 1.55 : 1)), y)); }
  const grp = new T.Group();
  const env = new T.Mesh(new T.LatheGeometry(pts, 24), new T.MeshStandardMaterial({ map: t, roughness: 0.7 }));
  env.scale.setScalar(7); grp.add(env);
  const bk = new T.Mesh(new T.BoxGeometry(1.6, 1.3, 1.6), new T.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.9 })); bk.position.y = -9.6; grp.add(bk);
  return grp;
}

export function createVista({ street, paper }) {
  const M = street.userData.M;
  const group = new T.Group(); group.name = 'vista'; group.visible = false;
  const U = {
    uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uHaze: { value: new T.Color() },
    uSunDir: { value: new T.Vector3() }, uSunCol: { value: new T.Color() }, uGlow: { value: 0 }, uSunSize: { value: 0.03 },
    uCloud: { value: 0 }, uStreak: { value: 0 }, uCloudCol: { value: new T.Color() }, uCloudDark: { value: new T.Color() },
    uStars: { value: 0 }, uMoon: { value: 0 }, uMoonDir: { value: new T.Vector3(0, 1, 0) }, uTime: { value: 0 },
  };
  const sky = new T.Mesh(new T.SphereGeometry(900, 48, 24), new T.ShaderMaterial({ uniforms: U, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: T.BackSide, depthWrite: false }));
  sky.renderOrder = -1000; sky.frustumCulled = false; sky.visible = false; sky.name = 'vista-sky';

  // 天际线环
  const RU = { uMap: { value: ringTexture() }, uNear: { value: new T.Color() }, uHaze: U.uHaze, uAccent: { value: new T.Color() }, uLit: STAGE.uLit, uNight: STAGE.uNight, uSparkle: { value: 0 }, uTime: U.uTime };
  const ringGeo = new T.CylinderGeometry(RING.r, RING.r, RING.h, 160, 1, true, Math.PI, Math.PI * 2); ringGeo.translate(RING.cx, RING.h / 2 + Y.walk, 0);
  const ring = new T.Mesh(ringGeo, new T.ShaderMaterial({ uniforms: RU, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: RING_FRAG, side: T.BackSide, transparent: true, depthWrite: false }));
  ring.renderOrder = -900; ring.frustumCulled = false; group.add(ring);

  // 远处地面：沿用街道的石块路面材质，铺到天际线环脚下（120 以内被街道盖住，接缝看不到）
  const groundGeo = new T.PlaneGeometry(720, 720); groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(CENTER.x, Y.road - 0.06, 0);
  { const p = groundGeo.attributes.position, uv = groundGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); }   // 与街道的盒投影 UV 同一尺度（米）
  const ground = new T.Mesh(groundGeo, M.road); ground.receiveShadow = true; ground.userData.noBatch = true;

  // 对街 + 行道树 + 路灯（合批）
  const leafA = staged(new T.MeshStandardMaterial({ color: '#8c9c6c', roughness: 0.9 }), 'street');
  const leafB = staged(new T.MeshStandardMaterial({ color: '#7d9061', roughness: 0.9 }), 'street');
  const lantern = staged(new T.MeshStandardMaterial({ color: '#30332f', roughness: 0.5, emissive: '#ffc988', emissiveIntensity: 0 }), 'street');
  const MV = { ...M, leaf: leafA, leaf2: leafB }, ML = { ...M, iron: lantern };   // 灯笼单独一份材质：立面栏杆也用 M.iron，不能跟着亮
  const fac = new T.Group();
  for (const o of OPP) neighbor(fac, MV, o);
  // 近侧行道树：窗前留空（二楼正好在树冠高度，挡窗只剩一团暗绿）
  [[-15, 8.9], [-23, 21.9]].forEach(([x, z], i) => tree(fac, MV, x, z, 60 + i));
  // 对面人行道：正对窗户的一段（x -20…12）不种，低楼层不被树冠挡
  [-88, -78, -56, -48, -40, -32, -24, 30, 38, 56, 64].forEach((x, i) => tree(fac, MV, x, 21.9, 70 + i));
  for (const [x, z] of NEW_LAMPS) lamp(fac, ML, x, z);
  morris(fac, MV, 19.5 - 3.5, 23.2); bench(fac, MV, -15, 22.4, true); bench(fac, MV, 33, 22.4, true);
  // 对街一间咖啡馆：条纹遮阳篷 + 两张小圆桌
  { const x0 = -40, x1 = -27, z = 25.5, out = 1.8, hi = 3.0, lo = 2.45;
    const sheet = new T.PlaneGeometry(x1 - x0, Math.hypot(out, hi - lo)); sheet.rotateX(-Math.PI / 2 + Math.atan2(hi - lo, out)); sheet.translate((x0 + x1) / 2, (hi + lo) / 2, z - out / 2);
    const aw = new T.Mesh(sheet, M.awning); fac.add(aw);
    for (const x of [-37.5, -33.5, -29.5]) { cyl(fac, x, Y.walk, z - 1.3, 0.2, 0.2, 0.03, M.iron, 12); cyl(fac, x, Y.walk + 0.03, z - 1.3, 0.03, 0.03, 0.66, M.iron, 8); cyl(fac, x, Y.walk + 0.69, z - 1.3, 0.32, 0.32, 0.035, M.marble, 20); } }
  fac.updateMatrixWorld(true);
  batch(fac);
  fac.traverse((o) => { if (o.isMesh) o.castShadow = o.material === leafA || o.material === leafB || o.material === M.trunk; });
  group.add(fac);
  group.add(ground);
  const [cityWalls, cityRoofs] = cityMeshes(M); group.add(cityWalls, cityRoofs);

  // 夜里的路灯光晕 + 地上的光池
  const haloM = new T.PointsMaterial({ size: 2.4, sizeAttenuation: true, map: radialTex([[0, 'rgba(255,236,200,1)'], [0.25, 'rgba(255,200,130,0.55)'], [1, 'rgba(255,170,90,0)']]), blending: T.AdditiveBlending, depthWrite: false, transparent: true });
  const poolM = new T.MeshBasicMaterial({ map: radialTex([[0, 'rgba(255,210,150,0.9)'], [0.5, 'rgba(255,190,120,0.3)'], [1, 'rgba(255,170,90,0)']]), blending: T.AdditiveBlending, depthWrite: false, transparent: true });
  // 光晕一组点、光池合成一块网格：两次绘制
  const lights = new T.Group(); group.add(lights);
  const LAMPS = [...OLD_LAMPS, ...NEW_LAMPS];
  const halo = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(LAMPS.flatMap(([x, z]) => [x, Y.walk + 4.15, z]), 3)), haloM);
  halo.frustumCulled = false; lights.add(halo);
  const pools = mergeGeometries(LAMPS.map(([x, z]) => { const g = new T.CircleGeometry(3.4, 24); g.rotateX(-Math.PI / 2); g.translate(x, Y.walk + 0.03, z); return g; }));
  lights.add(new T.Mesh(pools, poolM));

  // 铁塔探照灯（801）：两束反向的光，绕塔尖缓慢旋转
  const beamGeo = new T.PlaneGeometry(1, 1); beamGeo.translate(0.5, 0, 0);
  const beamM = new T.ShaderMaterial({
    uniforms: { uO: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uO; varying vec2 vUv; void main(){ float a = (1.0 - vUv.x) * (1.0 - vUv.x) * (1.0 - pow(abs(vUv.y - 0.5) * 2.0, 1.5)); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a * uO * 0.55, 1.0); }',
  });
  const beam = new T.Group(); beam.position.set(RING.cx, Y.walk + 96, RING.r - 2); group.add(beam);
  for (const s of [0, Math.PI]) for (const rx of [0, Math.PI / 2]) {
    const b = new T.Mesh(beamGeo, beamM); b.scale.set(420, 9, 1); b.rotation.set(rx, s, 0.16, 'YXZ'); b.renderOrder = -800; b.frustumCulled = false; beam.add(b);
  }
  // 热气球（401）
  const balloons = new T.Group(); group.add(balloons);
  const BAL = [[-46, 96, 150, ['#e8553e', '#f6c343', '#e8553e', '#3a7fc1']], [22, 112, 190, ['#2f9e8f', '#f4efe2', '#2f9e8f', '#f4efe2']], [-6, 128, 260, ['#f19a3e', '#c33d5a', '#5a3fa0']], [64, 90, 140, ['#f6c343', '#3a7fc1']], [-90, 104, 210, ['#c33d5a', '#f4efe2']]];
  for (const [x, y, z, cols] of BAL) { const b = balloon(cols); b.position.set(x, y, z); b.userData.base = [x, y, z]; balloons.add(b); }
  // 花瓣（101）：窗前慢慢飘落
  const NP = 260, pp = new Float32Array(NP * 3), seeds = new Float32Array(NP), pr = rng(11);
  for (let i = 0; i < NP; i++) { pp[i * 3] = -10 + pr() * 16; pp[i * 3 + 1] = pr() * 9; pp[i * 3 + 2] = 4.8 + pr() * 9; seeds[i] = pr(); }
  const petalGeo = new T.BufferGeometry(); petalGeo.setAttribute('position', new T.BufferAttribute(pp, 3));
  const petals = new T.Points(petalGeo, new T.PointsMaterial({ map: petalTex(), color: '#f7c3d1', size: 0.13, transparent: true, depthWrite: false, alphaTest: 0.1 }));
  petals.frustumCulled = false; group.add(petals);

  let index = -1, preset = null;
  const saved = { fade: STAGE.uFade.value.clone(), fadeC: STAGE.uFadeC.value.clone(), clip: STAGE.uClip.value };
  // 每帧都要压一遍：办公桌世界里 uClip=0（街道收进底座），舞台动画也会改它
  const enforce = (P) => { STAGE.uClip.value = 1000; STAGE.uFade.value.set(...P.fade); STAGE.uFadeC.value.copy(CENTER); STAGE.uPaper.value.copy(U.uHaze.value); STAGE.uTint.value.setRGB(...P.tint); STAGE.uNight.value = P.night; };
  function apply(P) {
    U.uZen.value.copy(D(P.zen)); U.uHor.value.copy(D(P.hor)); U.uHaze.value.copy(D(P.haze));
    dirOf(P.sun, U.uSunDir.value); U.uSunCol.value.setRGB(...P.sunCol); U.uGlow.value = P.glow; U.uSunSize.value = P.sunSize;
    U.uCloud.value = P.cloud; U.uStreak.value = P.streak; U.uCloudCol.value.copy(D(P.cloudCol)); U.uCloudDark.value.copy(D(P.cloudDark));
    U.uStars.value = P.stars || 0; U.uMoon.value = P.moon ? 1 : 0; if (P.moon) dirOf(P.moon, U.uMoonDir.value);
    RU.uNear.value.copy(D(P.ring)); RU.uAccent.value.copy(D(P.accent)); RU.uSparkle.value = P.sparkle ? 1 : 0;
    STAGE.uLit.value.setRGB(1.0, 0.62, 0.3).multiplyScalar(1.6); enforce(P);
    leafA.color.set(P.leaf[0]); leafB.color.set(P.leaf[1]);
    lantern.emissiveIntensity = P.lamps * 2.2;
    haloM.opacity = P.lamps; poolM.opacity = P.lamps * 0.7; lights.visible = P.lamps > 0;
    beam.visible = !!P.beam; balloons.visible = !!P.balloons; petals.visible = !!P.petals;
  }
  function restore() {
    STAGE.uTint.value.setRGB(1, 1, 1); STAGE.uNight.value = 0;
    STAGE.uFade.value.copy(saved.fade); STAGE.uFadeC.value.copy(saved.fadeC); STAGE.uPaper.value.copy(paper); STAGE.uClip.value = saved.clip;
    STAGE.uLit.value.setRGB(1, 0.7, 0.4);
  }
  return {
    group, sky, PRESETS,
    get index() { return index; },
    get active() { return index >= 0; },
    // i：楼层（0–8），-1 关闭。整条街随楼层下移，窗台正好落在该层
    set(i) {
      if (i === index) return;
      index = i; group.visible = sky.visible = i >= 0;
      if (i < 0) { preset = null; restore(); street.position.y = 0; return; }
      if (!preset) saved.clip = STAGE.uClip.value;
      preset = PRESETS[i]; apply(preset);
      const y = -i * H; group.position.y = street.position.y = y; VU.uBase.value = y;
      petals.position.y = i * H;   // 花瓣在这一层的窗前
    },
    update(dt, t, camera) {
      if (index < 0) return;
      enforce(preset); U.uTime.value = t;
      sky.position.copy(camera.position);
      if (beam.visible) { beam.rotation.y = t * 0.32; beamM.uniforms.uO.value = 0.6; }
      if (balloons.visible) balloons.children.forEach((b, k) => { const [x, y, z] = b.userData.base; b.position.set(x + Math.sin(t * 0.05 + k) * 6, y + Math.sin(t * 0.3 + k * 2) * 1.5, z); });
      if (petals.visible) {
        const a = petalGeo.attributes.position, p = a.array;
        for (let k = 0; k < NP; k++) {
          const s = seeds[k];
          p[k * 3 + 1] -= dt * (0.35 + s * 0.35);
          p[k * 3] += dt * (0.25 + Math.sin(t * (0.8 + s) + s * 20) * 0.35);
          p[k * 3 + 2] += dt * Math.cos(t * 0.6 + s * 30) * 0.15;
          if (p[k * 3 + 1] < -0.2) { p[k * 3 + 1] = 8 + s; p[k * 3] = -10 + ((s * 9301 + t * 7) % 16); }
          if (p[k * 3] > 7) p[k * 3] -= 17;
        }
        a.needsUpdate = true;
      }
    },
  };
}
