// 801 科学家 · 尺寸常量、缓动、材质工具（静态层 science801.js / 宇宙层 science801-cosmos.js 共用）
// 房间内皮 x -7.69…3.19 · z -3.69…3.9（前沿开口）· 墙高 3.2 · 右隔墙门洞 z 1.4…3.6
import * as T from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const R = { x0: -7.69, x1: 3.19, zb: -3.69, zf: 3.9, h: 3.2, cx: -2.25 };
export const DESK = { x: -6.05, z: -3.1, w: 3.0, d: 1.05, top: 0.78 };
export const SCOPE = { x: -6.95, z: -3.05 };                        // 显微镜底座中心（桌面上）
export const STAGE_Y = 0.2165;                                        // 载玻片上表面（相对桌面）
export const SAMPLE = new T.Vector3(SCOPE.x, DESK.top + STAGE_Y, SCOPE.z + 0.03);   // 样本滴中心 = 一镜到底的原点
export const MON = { x: -5.45, z: -3.2, y: 1.27, w: 1.04, h: 0.64, ry: 0.22 };       // 显示器屏幕中心
export const DNA = { x: -2.75, z: -0.55, y0: 0.78, y1: 2.72, r: 0.36, bp: 26 };
export const TELE = { x: 1.45, z: -1.35, pivotY: 1.32 };
export const TELE_DIR = new T.Vector3(-0.42, 1, -0.3).normalize();   // 镜筒轴：斜指向天花
export const ORBIT = { x: -4.15, y: 1.78, z: -1.85, r: 0.17 };        // 光点的小轨道
export const STOOL = { x: -6.1, z: -2.05 };

export const COL = { bg: '#04070c', ink: '#0a121a', panel: '#0d1822', cyan: '#5fe3f0', blue: '#4a86ff', white: '#e8f6ff', gold: '#f0c463', pale: '#9edbde', dim: '#1d4a5a' };

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const sm = (a, b, t) => clamp01((t - a) / (b - a));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const eOut = (t) => 1 - Math.pow(1 - t, 3);
export const eIn = (t) => t * t * t;
export const lerp = (a, b, k) => a + (b - a) * k;
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
export function paint(w, h, draw) { const c = canvas(w, h); draw(c.getContext('2d'), w, h); return tex(c); }

// ——— 发光线（LineSegments2）：分辨率每帧刷新 ———
export const lineMats = [];
export function lineMat(color = COL.cyan, width = 1.4, opacity = 1) {
  const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending });
  m.resolution.set(innerWidth, innerHeight); lineMats.push(m); return m;
}
export function lines(parent, pos, color, width, opacity) {
  const l = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), lineMat(color, width, opacity));
  l.raycast = () => {}; parent.add(l); return l;
}
// 网格硬边 → 线段（局部坐标，相对 root）
export function edgesOf(meshes, root, thresh = 25) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(), m = new T.Matrix4(), v = new T.Vector3(), pos = [];
  for (const o of meshes) {
    const e = new T.EdgesGeometry(o.geometry, thresh), a = e.getAttribute('position');
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
    e.dispose();
  }
  return pos;
}
// 折线 → 线段数组
export function polySeg(pts, closed = false, out = []) {
  for (let i = 0; i < pts.length - 1 + (closed ? 1 : 0); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; out.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  return out;
}

// ——— 发光点（ShaderMaterial）：点径按世界尺寸透视缩放，钳在 1…max 像素；比 min 像素还小时淡出 ———
export const VIEW_H = { value: 800 };
export function pointsMat({ color = '#ffffff', size = 1, max = 8, min = 1.2, opacity = 1, fixed = false, additive = true } = {}) {
  return new T.ShaderMaterial({
    uniforms: { uColor: { value: new T.Color(color) }, uSize: { value: size }, uMax: { value: max }, uMin: { value: min }, uOpacity: { value: opacity }, uFixed: { value: fixed ? 1 : 0 }, uViewH: VIEW_H, uTime: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float aSize; attribute vec3 aColor;
      uniform float uSize, uMax, uMin, uFixed, uViewH, uTime;
      varying vec3 vC; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float s = uFixed > 0.5 ? aSize * uSize : aSize * uSize * projectionMatrix[1][1] * uViewH * 0.5 / max(-mv.z, 1e-9);
        float tw = uFixed > 0.5 ? 0.75 + 0.25 * sin(uTime * (1.3 + fract(aSize * 91.7) * 2.0) + position.x * 0.37) : 1.0;
        vA = clamp(s / uMin, 0.0, 1.0) * tw;
        gl_PointSize = clamp(s, 1.0, uMax);
        vC = aColor;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d); a = a * a * (0.6 + 0.4 * step(d, 0.35));
        gl_FragColor = vec4(vC * uColor, a * vA * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
  });
}
// pts: [[x,y,z,size,colorHex|Color], ...]
export function points(parent, pts, opts) {
  const n = pts.length, pos = new Float32Array(n * 3), sz = new Float32Array(n), col = new Float32Array(n * 3), c = new T.Color();
  pts.forEach((p, i) => { pos.set([p[0], p[1], p[2]], i * 3); sz[i] = p[3] ?? 1; c.set(p[4] ?? '#ffffff'); col.set([c.r, c.g, c.b], i * 3); });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aSize', new T.BufferAttribute(sz, 1)); g.setAttribute('aColor', new T.BufferAttribute(col, 3));
  const o = new T.Points(g, pointsMat(opts)); o.raycast = () => {}; o.frustumCulled = false; parent.add(o); return o;
}

// ——— 暗色实体（填充）：轻微受光，看得出体积 ———
const darkMats = new Map();
export function dark(color = COL.panel, emissive = 0.0) {
  const k = color + emissive;
  if (!darkMats.has(k)) darkMats.set(k, new T.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35, emissive: color, emissiveIntensity: emissive }));
  return darkMats.get(k);
}
export const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false });
export const additive = (color, opacity = 1, side = T.FrontSide) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side, toneMapped: false });

export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
export function rodBetween(parent, a, b, r, mat, seg = 10) {
  const d = b.clone().sub(a), m = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); parent.add(m); return m;
}
// 文字标注贴片（透明底，发光字）
export function label(parent, lines_, x, y, z, h, color = COL.pale, ry = 0) {
  const fs = 44, c = canvas(1024, 64 * lines_.length + 16), g = c.getContext('2d');
  g.font = `500 ${fs}px ui-monospace,"SF Mono",Menlo,monospace`;
  const w = Math.max(...lines_.map((s) => g.measureText(s).width)) + 24;
  c.width = Math.ceil(w); g.font = `500 ${fs}px ui-monospace,"SF Mono",Menlo,monospace`; g.textBaseline = 'top';
  g.shadowColor = 'rgba(95,227,240,.9)'; g.shadowBlur = 10;
  lines_.forEach((s, i) => { g.fillStyle = i ? 'rgba(200,240,244,.95)' : '#f2fbff'; g.fillText(s, 12, 8 + i * 64); });
  const t = tex(c), m = new T.Mesh(new T.PlaneGeometry((h * 1.35 * c.width) / c.height, h * 1.35), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry; m.raycast = () => {}; parent.add(m); return m;
}
