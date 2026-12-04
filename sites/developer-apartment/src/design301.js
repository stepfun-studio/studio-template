// 301 设计师：整间房是一个打开着的设计文件。
// 后墙是「栖居」家具 App 的原型流程（01 登录 → 05 完成），03 详情空着；
// 共创时刻：AI 光标点中灯台上的手稿 → 五个图层升起、对齐、合成 → 飞上后墙补齐 03 →
// 原型连线接通 → 家具一件件吸附归位（蓝色选框 + 红色间距）→ 整间房被选中：1086 × 760。
// 平时可以点选房间里的任何东西：蓝框、手柄、名字和尺寸，和在 Figma 里一样。
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { material } from './primitives.js';
import * as A from './design301-art.js';
const { FIG } = A;

// ——— 尺寸（米，房间局部坐标）———
// 房间内皮 x -7.68…3.19 · z -3.69…3.9（前沿开口）· 墙高 3.2。家具按真实尺寸约 1.0–1.4 倍，便于全景辨认。
const WALL = { z: -3.655, x0: -7.655, x1: 3.165, h: 3.2, front: 3.9 };
const FR = { xs: [-6.4, -4.75, -3.1, -1.45, 0.2], y: 2.0, w: 0.816, h: 1.45, z: WALL.z + 0.014 };
// 图层 1.3 × 2.31（与手机屏同比例）；扇形展开：沿法线拉开景深，沿横向错开成一手牌
const LY = { w: 1.3, h: 2.31, rx: -0.5, ry: 0.3, base: new T.Vector3(-3.25, 1.72, 0.35), sep: 0.16, side: 0.5, lift: 0.03, fan: 0.07 };
const SK = { x: -2.35, y: 0.937, z: 0.3, w: 0.45, h: 0.63, ry: 0.12 };
const TL = { fly: 1.0, rise: 1.2, riseDur: 1.0, stag: 0.18, align: 3.5, alignEnd: 4.35, flash: 4.45, flyEnd: 5.75, wire: 5.8, snap0: 6.75, gap: 0.42, snapDur: 0.8, box: 10.0, boxEnd: 10.5, cmt: 11.0, end: 12.6, pre: 0.9 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, t) => clamp01((t - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out3 = (t) => 1 - Math.pow(1 - t, 3);
const back = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
const V = (x, y, z) => new T.Vector3(x, y, z);

// ——— 几何小工具 ———
function tex(c) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
function mesh(p, geo, mat, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, mat?.isMaterial ? mat : material(mat)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
const bx = (p, x, y, z, w, h, d, c) => mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
const rbx = (p, x, y, z, w, h, d, r, c) => mesh(p, new RoundedBoxGeometry(w, h, d, 3, r), c, x, y, z);
const cyl = (p, x, y, z, rt, rb, h, c, seg = 24) => mesh(p, new T.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
const sph = (p, x, y, z, r, c) => mesh(p, new T.SphereGeometry(r, 18, 12), c, x, y, z);
function tube(p, pts, r, c, seg = 48) { const curve = Array.isArray(pts) ? new T.CatmullRomCurve3(pts) : pts; return mesh(p, new T.TubeGeometry(curve, seg, r, 8), c); }
function rodTo(p, a, b, r, c) { const d = b.clone().sub(a), m = cyl(p, 0, 0, 0, r, r, d.length(), c, 8); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; }
function group(p, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; }
// 印刷品：吃灯光，带一点自发光保证白纸仍是白的
function printMat(c, glow = 0.32) { const t = tex(c); return new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: glow, roughness: 0.86, alphaTest: 0.5 }); }
function plane(p, w, h, mat, x = 0, y = 0, z = 0) { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.receiveShadow = true; p.add(m); return m; }
const noShadow = (m) => { m.userData.noShadow = true; return m; };

// ——— 胖线（屏幕像素宽度）———
const lineMats = [];
function fatMat(color, width = 2, depthTest = false) {
  const m = new LineMaterial({ color, linewidth: width, transparent: true, depthTest, depthWrite: false });
  lineMats.push(m); return m;
}
function fat(pos, mat, order = 990) {
  const l = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), mat);
  l.renderOrder = order; l.frustumCulled = false; l.raycast = () => {}; return l;
}
// 单位立方体 12 条边：用 position/scale 套到任意包围盒上（线宽是屏幕像素，不受缩放影响）
const CUBE = (() => { const P = []; for (const y of [-0.5, 0.5]) for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) P.push([x, y, z]); const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]; return E.flatMap(([i, j]) => [...P[i], ...P[j]]); })();
const RECT = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 0];

// ——— 屏幕空间大小的标签（Sprite）———
const sized = [];
function sprite(art, order = 1000) {
  const m = new T.SpriteMaterial({ map: tex(art.c), depthTest: false, depthWrite: false, transparent: true });
  const s = new T.Sprite(m); if (art.center) s.center.set(...art.center);
  s.renderOrder = order; s.raycast = () => {}; s.userData.px = [art.c.width, art.c.height]; s.userData.pop = 1; sized.push(s); return s;
}
function setArt(s, art) { s.material.map.dispose(); s.material.map = tex(art.c); s.userData.px = [art.c.width, art.c.height]; if (art.center) s.center.set(...art.center); }

// ——— 点选登记 ———
const picks = [];
function reg(obj, name, dims, live = false) { const e = { name, dims, obj, live, box: null }; picks.push(e); if (live) obj.userData.pick = e; return obj; }

// ================= 家具与物件 =================
function desk(p) {
  const g = group(p, -7.2, 0, -2.0), top = '#e9e2d6', leg = '#2f3236';
  rbx(g, 0, 0.735, 0, 0.9, 0.04, 2.4, 0.012, top);
  for (const dz of [-1.1, 1.1]) { bx(g, -0.05, 0.36, dz, 0.7, 0.03, 0.04, leg); for (const dx of [-0.36, 0.3]) bx(g, dx, 0.36, dz, 0.04, 0.72, 0.04, leg); }
  reg(g, '书桌', '240 × 90');
  return g;
}
function monitor(p, screen) {
  const g = group(p, -7.33, 0.755, -2.08); g.rotation.y = 0.93; const k = '#26282c';
  rbx(g, 0, 0.012, 0, 0.32, 0.02, 0.22, 0.008, k);
  bx(g, 0, 0.2, -0.05, 0.05, 0.38, 0.03, k);
  rbx(g, 0, 0.6, -0.02, 1.02, 0.6, 0.035, 0.01, k);
  const s = plane(g, 0.98, 0.551, noShadow(new T.MeshBasicMaterial({ map: tex(screen) })), 0, 0.6, 0.0); s.position.z = 0.0;
  reg(g, '显示器', '32″ · 71 × 42');
}
function tablet(p) {
  const g = group(p, -6.97, 0.755, -1.88); g.rotation.y = 0.25;
  rbx(g, 0, 0.008, 0, 0.3, 0.012, 0.44, 0.01, '#1f2124');
  plane(g, 0.24, 0.36, noShadow(new T.MeshBasicMaterial({ color: '#33363b' })), 0, 0.0145, 0).rotation.x = -Math.PI / 2;
  const pen = rodTo(g, V(0.2, 0.012, -0.12), V(0.17, 0.012, 0.16), 0.007, '#2b2b2b'); pen.castShadow = false;
  reg(g, '数位板', '45 × 30');
}
function swatches(p) {
  const g = group(p, -7.06, 0.758, -1.06), cols = [FIG.BLUE, FIG.PURPLE, FIG.RED, '#ff8a00', FIG.YELLOW, FIG.GREEN, '#1e1e1e'];
  cols.forEach((c, i) => { const s = group(g); s.rotation.y = -0.9 + i * 0.3; s.position.y = i * 0.004; bx(s, 0, 0, -0.13, 0.055, 0.003, 0.26, c); bx(s, 0, 0, -0.025, 0.055, 0.0031, 0.05, '#ffffff'); });
  cyl(g, 0, 0.02, 0, 0.012, 0.012, 0.04, '#9a9a9a', 10);
  reg(g, '潘通色卡', 'PANTONE · 7 色');
}
function smalls(p) {
  // 马克杯
  const m = group(p, -7.45, 0.755, -0.92);
  mesh(m, new T.LatheGeometry([V(0, 0), V(0.045, 0), V(0.048, 0.11), V(0.044, 0.11), V(0.041, 0.006), V(0, 0.006)].map((v) => new T.Vector2(v.x, v.y)), 24), material('#f1eee8', { side: T.DoubleSide }));
  const h = mesh(m, new T.TorusGeometry(0.03, 0.007, 6, 16, Math.PI), '#f1eee8', 0.05, 0.056, 0); h.rotation.z = -Math.PI / 2;
  cyl(m, 0, 0.09, 0, 0.041, 0.041, 0.004, '#4a3527');
  // 速写本（摊开）
  const b = group(p, -7.0, 0.755, -2.78); b.rotation.y = -0.2;
  bx(b, 0, 0.006, 0, 0.3, 0.012, 0.42, '#2c2c2c');
  bx(b, 0.0, 0.014, 0, 0.29, 0.004, 0.41, '#faf8f2');
  for (let i = 0; i < 4; i++) bx(b, 0.02, 0.0165, -0.12 + i * 0.07, 0.18 - (i % 2) * 0.05, 0.001, 0.008, '#9aa0a8');
  // 手机支架 + 手机（亮着 02 首页）
  const ph = group(p, -7.42, 0.755, -1.4); ph.rotation.y = 1.2;
  bx(ph, 0, 0.01, 0, 0.1, 0.02, 0.09, '#cfcac0');
  const body = group(ph, 0, 0.11, 0.0); body.rotation.x = -0.25;
  rbx(body, 0, 0, 0, 0.085, 0.175, 0.008, 0.006, '#1c1c1e');
  plane(body, 0.077, 0.167, noShadow(new T.MeshBasicMaterial({ map: tex(A.screenHome()), alphaTest: 0.5 })), 0, 0, 0.0045);
}
// 台灯：本身就是一条贝塞尔路径——两端锚点、控制柄都画出来
function bezierLamp(p) {
  const g = group(p, -7.4, 0.755, -3.0); g.rotation.y = 0.6;
  cyl(g, 0, 0.012, 0, 0.09, 0.1, 0.024, '#2c2c2c');
  const P0 = V(0, 0.02, 0), P1 = V(0, 0.62, 0.02), P2 = V(0.12, 0.72, 0.36), P3 = V(0.05, 0.5, 0.42);
  tube(g, new T.CubicBezierCurve3(P0, P1, P2, P3), 0.011, '#2c2c2c', 40);
  const shade = mesh(g, new T.CylinderGeometry(0.035, 0.1, 0.12, 24, 1, true), material('#2c2c2c', { side: T.DoubleSide }), P3.x, P3.y - 0.04, P3.z);
  shade.castShadow = true;
  sph(g, P3.x, P3.y - 0.07, P3.z, 0.03, material('#fff6dc', { emissive: '#fff1c9', emissiveIntensity: 1.2 }));
  // 锚点（白方块蓝边）与手柄
  for (const a of [P0, P3]) { bx(g, a.x, a.y + 0.02, a.z, 0.035, 0.035, 0.035, '#ffffff'); }
  const hm = new T.MeshBasicMaterial({ color: FIG.BLUE });
  for (const [a, c] of [[P0, P1], [P3, P2]]) { rodTo(g, a.clone().setY(a.y + 0.02), c, 0.003, hm).castShadow = false; mesh(g, new T.SphereGeometry(0.014, 12, 8), hm, c.x, c.y, c.z).castShadow = false; }
  reg(g, '台灯', '贝塞尔路径 · 2 锚点');
}
function chair(p) {
  const g = group(p, -6.3, 0, -1.75); g.rotation.y = 1.28; const k = '#3a3d43', m = '#8d9096';
  rbx(g, 0, 0.47, 0, 0.5, 0.08, 0.5, 0.03, k);
  rbx(g, 0, 0.86, 0.25, 0.46, 0.58, 0.06, 0.03, k);
  bx(g, 0, 0.6, 0.24, 0.05, 0.22, 0.04, m);
  cyl(g, 0, 0.27, 0, 0.025, 0.025, 0.38, m, 10);
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; rodTo(g, V(0, 0.09, 0), V(Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3), 0.017, m); sph(g, Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, 0.028, '#1c1c1c'); }
  for (const s of [-1, 1]) { bx(g, s * 0.26, 0.64, 0.02, 0.04, 0.02, 0.3, k); bx(g, s * 0.26, 0.56, 0.08, 0.02, 0.16, 0.02, m); }
  return reg(g, '办公椅', '60 × 60', true);
}
function sofa(p) {
  const g = group(p, -7.2, 0, 1.7), fab = material('#ebe4d6', { roughness: 1 }), L = 2.2;
  rbx(g, 0.02, 0.22, 0, 0.86, 0.24, L, 0.06, fab);
  for (const z of [-0.51, 0.51]) rbx(g, 0.08, 0.41, z, 0.72, 0.15, 1.0, 0.07, material('#f2ede3', { roughness: 1 }));
  rbx(g, -0.33, 0.64, 0, 0.22, 0.5, L - 0.08, 0.09, fab);
  for (const s of [-1, 1]) rbx(g, 0.02, 0.42, s * (L / 2 - 0.1), 0.86, 0.44, 0.2, 0.09, fab);
  for (const dx of [-0.36, 0.38]) for (const s of [-1, 1]) cyl(g, dx, 0.05, s * (L / 2 - 0.12), 0.022, 0.016, 0.1, '#7a5a3a', 10);
  const a = rbx(g, -0.16, 0.66, -0.55, 0.13, 0.38, 0.38, 0.08, FIG.BLUE); a.rotation.x = 0.12; a.rotation.z = -0.2;
  const b = rbx(g, -0.16, 0.66, 0.6, 0.13, 0.36, 0.36, 0.08, FIG.YELLOW); b.rotation.x = -0.15; b.rotation.z = -0.22;
  return reg(g, '沙发', '220 × 90', true);
}
function coffeeTable(p) {
  const g = group(p, -5.88, 0, 1.7);
  cyl(g, 0, 0.395, 0, 0.45, 0.45, 0.04, material('#f4f2ee', { roughness: 0.32 }), 40);
  cyl(g, 0, 0.2, 0, 0.11, 0.14, 0.36, '#e6e1d8', 24);
  cyl(g, 0, 0.015, 0, 0.26, 0.26, 0.03, '#e6e1d8', 32);
  const bk = group(g, -0.12, 0.415, 0.1); bk.rotation.y = 0.3;
  bx(bk, 0, 0.015, 0, 0.24, 0.03, 0.17, FIG.RED); bx(bk, 0.01, 0.042, 0, 0.21, 0.024, 0.15, '#f2f0ea'); bx(bk, 0.01, 0.042, 0.076, 0.21, 0.024, 0.002, '#1e1e1e');
  mesh(g, new T.LatheGeometry([[0, 0], [0.05, 0], [0.065, 0.06], [0.04, 0.16], [0.028, 0.2], [0.032, 0.21]].map(([x, y]) => new T.Vector2(x, y)), 24), material('#2f6fd6', { roughness: 0.3 }), 0.17, 0.415, -0.1);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; rodTo(g, V(0.17, 0.6, -0.1), V(0.17 + Math.cos(a) * 0.12, 0.86 + i * 0.05, -0.1 + Math.sin(a) * 0.1), 0.006, '#6b5a3c'); sph(g, 0.17 + Math.cos(a) * 0.12, 0.87 + i * 0.05, -0.1 + Math.sin(a) * 0.1, 0.025, '#f4f0e6'); }
  return reg(g, '茶几', 'Ø 90', true);
}
function pouf(p) {
  const g = group(p, -5.3, 0, 2.98);
  const s = sph(g, 0, 0.2, 0, 0.32, material('#d7a432', { roughness: 1 })); s.scale.set(1, 0.62, 1);
  const r = mesh(g, new T.TorusGeometry(0.3, 0.012, 6, 40), '#b88a24', 0, 0.22, 0); r.rotation.x = Math.PI / 2;
  return reg(g, '坐墩', 'Ø 60', true);
}
function floorLamp(p) {
  const g = group(p, -7.28, 0, 3.32); const steel = material('#c8c9cc', { roughness: 0.35, metalness: 0.6 });
  cyl(g, 0, 0.03, 0, 0.19, 0.2, 0.06, material('#f1efe9', { roughness: 0.3 }), 32);
  const arm = tube(g, new T.QuadraticBezierCurve3(V(0, 0.05, 0), V(0.05, 2.75, 0.1), V(1.15, 2.02, -1.28)), 0.016, steel, 64);
  arm.userData.noCollide = true;
  const sh = mesh(g, new T.SphereGeometry(0.24, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), material('#f3f1ec', { side: T.DoubleSide, roughness: 0.6 }), 1.15, 2.0, -1.28);
  sh.userData.noCollide = true;
  sph(g, 1.15, 1.93, -1.28, 0.06, material('#fff6dc', { emissive: '#fff1c9', emissiveIntensity: 1.4 })).userData.noCollide = true;
  return reg(g, '落地灯', '高 210', true);
}
function rug(p) {
  const g = group(p, -2.3, 0, 2.86);
  rbx(g, 0, 0.006, 0, 3.6, 0.012, 0.82, 0.005, '#f7f6f2');
  plane(g, 3.6, 0.82, new T.MeshStandardMaterial({ map: tex(A.toolbar()), roughness: 1, transparent: true }), 0, 0.0135, 0).rotation.x = -Math.PI / 2;
  return reg(g, '地毯', '360 × 82', true);
}
// 同一株植物的三个变体（Figma 组件集）
function plants(p) {
  const g = group(p, 1.72, 0, -2.95);
  const xs = [-0.86, 0, 0.86];
  const kinds = [{ n: 7, c: ['#4f9a62', '#3f8a52'], s: 1, droop: 0 }, { n: 12, c: ['#3f8a52', '#2f7a46', '#5aa66c'], s: 1.25, droop: 0 }, { n: 6, c: ['#c9a24a', '#a98f45', '#86904a'], s: 0.85, droop: 0.5 }];
  const names = ['植物 · 状态=默认', '植物 · 状态=茂盛', '植物 · 状态=缺水'];
  xs.forEach((x, k) => {
    const pg = group(g, x, 0, 0), K = kinds[k];
    mesh(pg, new T.LatheGeometry([[0, 0], [0.15, 0], [0.2, 0.36], [0.205, 0.38], [0.19, 0.38]].map(([a, b]) => new T.Vector2(a, b)), 28), material('#ece7df', { side: T.DoubleSide }));
    cyl(pg, 0, 0.355, 0, 0.19, 0.19, 0.01, '#5a4632', 20);
    for (let i = 0; i < K.n; i++) {
      const a = i * 2.4 + k, r = (0.22 + (i % 3) * 0.08) * K.s, y = (0.75 + (i % 4) * 0.13) * K.s - K.droop * (0.15 + (i % 2) * 0.1);
      const tip = V(Math.cos(a) * r, y, Math.sin(a) * r);
      rodTo(pg, V(0, 0.36, 0), tip, 0.009, '#5b7a45');
      const leaf = sph(pg, tip.x, tip.y, tip.z, 0.15 * K.s, K.c[i % K.c.length]);
      leaf.scale.set(0.55, 1.3 - K.droop * 0.4, 0.3); leaf.rotation.set(K.droop * 1.2, -a, a * 0.3 + K.droop);
    }
    reg(pg, names[k], '组件 · 3 个变体', true);
  });
  // 地面上的紫色虚线框（不参与碰撞与点选）
  const frame = plane(g, 2.72, 1.2, new T.MeshBasicMaterial({ map: tex(A.componentSet(xs, 2.72)), transparent: true, depthWrite: false }), 0, 0.012, 0.0);
  frame.rotation.x = -Math.PI / 2; frame.userData.noPick = true; frame.renderOrder = 1;
  return { g, xs };
}
function credenza(p) {
  const g = group(p, -4.3, 0, WALL.z + 0.22), wood = material('#c49a6c', { roughness: 0.7 });
  rbx(g, 0, 0.36, 0, 3.6, 0.5, 0.42, 0.015, wood);
  for (let i = 0; i < 4; i++) { bx(g, -1.35 + i * 0.9, 0.36, 0.212, 0.86, 0.46, 0.004, '#b98f62'); bx(g, -1.35 + i * 0.9, 0.5, 0.218, 0.12, 0.012, 0.012, '#2c2c2c'); }
  for (const x of [-1.7, 1.7]) for (const z of [-0.16, 0.16]) bx(g, x, 0.055, z, 0.03, 0.11, 0.03, '#2c2c2c');
  // 竖排书 + 横躺书
  const books = ['#1e1e1e', '#f24822', '#efe9dc', '#0d99ff', '#d8cfbd', '#9747ff', '#efe9dc'];
  books.forEach((c, i) => bx(g, -1.62 + i * 0.045, 0.61 + (i % 3) * 0.015, 0.0, 0.035, 0.22 + (i % 3) * 0.03, 0.17, c));
  bx(g, -1.08, 0.625, 0, 0.26, 0.03, 0.2, '#14ae5c'); bx(g, -1.08, 0.655, 0, 0.24, 0.03, 0.19, '#ffcd29');
  // 小雕塑：球 + 圆柱 + 拱
  cyl(g, -0.55, 0.66, 0, 0.06, 0.06, 0.12, '#f24822', 20); sph(g, -0.55, 0.78, 0, 0.065, '#0d99ff');
  const arc = mesh(g, new T.TorusGeometry(0.09, 0.025, 8, 24, Math.PI), '#ffcd29', -0.32, 0.61, 0); arc.rotation.y = 0.4;
  // 斜靠的画：一张色块构成
  const art = group(g, 0.4, 0.61, -0.06); art.rotation.x = -0.13;
  bx(art, 0, 0.33, 0, 0.62, 0.66, 0.025, '#1e1e1e');
  plane(art, 0.56, 0.6, printMat(A.canvas(280, 300, (c, W, H) => { c.fillStyle = '#f3efe6'; c.fillRect(0, 0, W, H); c.fillStyle = FIG.BLUE; c.fillRect(0, 0, W * 0.55, H * 0.6); c.fillStyle = FIG.YELLOW; c.beginPath(); c.arc(W * 0.7, H * 0.68, 70, 0, 7); c.fill(); c.fillStyle = FIG.RED; c.fillRect(W * 0.12, H * 0.75, 60, 60); })), 0, 0.33, 0.0135);
  // 音箱
  rbx(g, 1.35, 0.76, -0.02, 0.22, 0.32, 0.2, 0.02, '#e8e4dc'); cyl(g, 1.35, 0.72, 0.085, 0.06, 0.06, 0.01, '#3a3a3a', 24).rotation.x = Math.PI / 2;
  reg(g, '矮柜', '360 × 42');
}
function lightbox(p) {
  const g = group(p, -2.3, 0, 0.3), steel = '#2d3035';
  rbx(g, 0, 0.9, 0, 1.6, 0.05, 0.95, 0.012, '#f4f3ef');
  const glow = plane(g, 1.42, 0.78, noShadow(new T.MeshBasicMaterial({ color: '#fff9ec' })), 0, 0.9255, 0); glow.rotation.x = -Math.PI / 2;
  for (const x of [-0.74, 0.74]) for (const z of [-0.41, 0.41]) bx(g, x, 0.44, z, 0.035, 0.88, 0.035, steel);
  bx(g, 0, 0.26, 0, 1.46, 0.02, 0.82, '#c49a6c');
  [['#f4f0e6', -0.1], ['#d9c7a3', 0.06], ['#f4f0e6', 0.22]].forEach(([c, z], i) => { const r = cyl(g, -0.2 + i * 0.12, 0.31, z, 0.04, 0.04, 0.9, c, 16); r.rotation.z = Math.PI / 2; r.rotation.y = 0.1 * i; });
  reg(g, '看图灯台', '160 × 95');
  // 手稿（被灯台从下面照亮）
  const s = plane(p, SK.w, SK.h, noShadow(new T.MeshBasicMaterial({ map: tex(A.sketch()) })), SK.x, SK.y, SK.z);
  s.rotation.set(-Math.PI / 2, 0, SK.ry);
  reg(s, '手绘草图', 'A3 · 297 × 420');
}
function walls(p) {
  // 左墙：书桌上方的软木情绪板
  const mb = plane(p, 2.3, 1.087, printMat(A.moodboard(), 0.2), WALL.x0 + 0.03, 2.15, -2.0); mb.rotation.y = Math.PI / 2;
  bx(p, WALL.x0 + 0.012, 2.15, -2.0, 0.02, 1.13, 2.34, '#b8956b');
  reg(mb, '情绪板', '230 × 109');
  // 便利贴墙
  const notes = group(p);
  const texts = [[['大图', '要更大'], '小林'], [['按钮', '用品牌蓝'], '阿杰'], [['价格', '红色醒目'], '小林'], [['留白', '再多一点'], 'AI'], [['评分', '放标题下'], '小林'], [['3 色', '可选'], '阿杰'], [['加入', '收藏?'], '小林'], [['周五', '交付'], '阿杰']];
  texts.forEach(([l, who], i) => {
    const col = i % 3, row = Math.floor(i / 3), m = plane(notes, 0.26, 0.26, printMat(A.sticky(A.STICKY_COLORS[i % 6], l, who), 0.25), WALL.x0 + 0.02 + i * 0.0005, 2.24 - row * 0.33, -0.43 + col * 0.33 + (row === 2 ? 0.16 : 0));
    m.rotation.set(0, Math.PI / 2, ((i * 37) % 7 - 3) * 0.02);
  });
  reg(notes, '便利贴', '8 张 · 76 × 76 mm');
  // 沙发上方：包豪斯海报
  const po = plane(p, 0.85, 1.19, printMat(A.poster(), 0.24), WALL.x0 + 0.03, 2.05, 1.7); po.rotation.y = Math.PI / 2;
  bx(p, WALL.x0 + 0.012, 2.05, 1.7, 0.02, 1.23, 0.89, '#1e1e1e');
  reg(po, '海报', '85 × 119');
  // 右隔墙（朝室内）：颜色 / 文字样式板，走进房间才看得到
  const sb = plane(p, 1.8, 1.08, printMat(A.styleBoard(), 0.3), WALL.x1 - 0.015, 1.75, -1.4); sb.rotation.y = -Math.PI / 2;
  reg(sb, '样式板', '6 色 · 3 字');
}
// 后墙：原型流程
function prototypeWall(p) {
  const shots = [A.screenLogin(), A.screenHome(), null, A.screenCart(), A.screenDone()];
  const shadowM = new T.MeshBasicMaterial({ map: tex(A.frameShadow()), transparent: true, depthWrite: false });
  const names = ['01 登录', '02 首页', '03 详情', '04 购物车', '05 完成'];
  const out = { slot: null, wires: [] };
  FR.xs.forEach((x, i) => {
    plane(p, FR.w * 1.36, FR.h * 1.19, shadowM, x, FR.y - 0.03, FR.z - 0.008).renderOrder = 1;
    const lab = plane(p, 1.2, 0.135, new T.MeshBasicMaterial({ map: tex(A.label(names[i], { color: i === 2 ? FIG.BLUE : '#6f6f6f', weight: 600 })), transparent: true, depthWrite: false }), x - FR.w / 2 + 0.6, FR.y + FR.h / 2 + 0.1, FR.z);
    lab.userData.noPick = true;
    if (i === 2) {
      const slot = plane(p, FR.w, FR.h, new T.MeshBasicMaterial({ map: tex(A.screenSlot()), transparent: true, depthWrite: false }), x, FR.y, FR.z + 0.002);
      slot.userData.noBatch = true; slot.userData.noPick = true; out.slot = slot; return;
    }
    const f = plane(p, FR.w, FR.h, printMat(shots[i], 0.36), x, FR.y, FR.z);
    reg(f, `原型稿 ${names[i]}`, '375 × 812 pt');
  });
  // 流程起点
  const pill = plane(p, 0.62, 0.13, new T.MeshBasicMaterial({ map: tex(A.label('购物流程', { color: '#fff', bg: FIG.BLUE, size: 40, weight: 600, w: 320, h: 68, icon: '▶' })), transparent: true, depthWrite: false }), FR.xs[0] - FR.w / 2 + 0.31, FR.y + FR.h / 2 + 0.29, FR.z);
  pill.userData.noPick = true;
  // 原型连线：起点圆点 → 贝塞尔 → 箭头。02→03、03→04 等 03 补齐后才接通
  const wm = new T.MeshBasicMaterial({ color: FIG.BLUE });
  const from = [0.5, 0.34, 0.93, 0.93], zc = FR.z + 0.03;
  for (let i = 0; i < 4; i++) {
    const a = V(FR.xs[i] + FR.w / 2 - 0.06, FR.y + FR.h * (0.5 - from[i]), zc), b = V(FR.xs[i + 1] - FR.w / 2 - 0.02, FR.y, zc);
    const curve = new T.CubicBezierCurve3(a, a.clone().add(V(0.45, 0, 0.06)), b.clone().add(V(-0.45, 0, 0.06)), b);
    const g = group(p);
    const tb = new T.Mesh(new T.TubeGeometry(curve, 40, 0.011, 6), wm); g.add(tb);
    const dot = new T.Mesh(new T.SphereGeometry(0.028, 14, 10), wm); dot.position.copy(a); g.add(dot);
    const head = new T.Mesh(new T.ConeGeometry(0.035, 0.08, 14), wm); head.position.copy(b).add(V(-0.03, 0, 0)); head.rotation.z = -Math.PI / 2; g.add(head);
    g.traverse((o) => { o.userData.noPick = true; });
    if (i === 1 || i === 2) { g.userData.noBatch = true; out.wires.push({ g, tb, dot, head, n: tb.geometry.index.count }); }
  }
  // 05「继续逛逛」→ 这间房真正的门（点击 → 401）
  const a = V(FR.xs[4] + FR.w / 2 - 0.06, FR.y + FR.h * (0.5 - 0.64), zc), d = V(WALL.x1 - 0.05, 1.35, 2.5);
  const noodle = new T.CubicBezierCurve3(a, a.clone().add(V(0.9, 0, 0.2)), V(2.7, 1.6, 0.6), d);
  const ng = group(p); ng.add(new T.Mesh(new T.TubeGeometry(noodle, 80, 0.011, 6), wm));
  const nd = new T.Mesh(new T.SphereGeometry(0.028, 14, 10), wm); nd.position.copy(a); ng.add(nd);
  const nh = new T.Mesh(new T.ConeGeometry(0.035, 0.08, 14), wm); nh.position.copy(d); nh.quaternion.setFromUnitVectors(V(0, 1, 0), noodle.getTangent(1)); ng.add(nh);
  ng.traverse((o) => { o.userData.noPick = true; });
  out.doorEnd = d;
  return out;
}
// 地面：12 栏布局网格
function columns(p) {
  const m = new T.MeshBasicMaterial({ color: '#ff5f97', transparent: true, opacity: 0.06, depthWrite: false });
  const g = group(p); g.userData.noBatch = true;
  const L = WALL.x1 - WALL.x0, margin = 0.3, gut = 0.12, cw = (L - 2 * margin - 11 * gut) / 12;
  for (let i = 0; i < 12; i++) { const c = plane(g, cw, 7.45, m, WALL.x0 + margin + cw / 2 + i * (cw + gut), 0.004, 0.12); c.rotation.x = -Math.PI / 2; c.receiveShadow = false; }
  g.traverse((o) => { o.userData.noPick = true; });
  return m;
}
// 03 详情：五个图层 + 合成稿
function layers(p) {
  const arts = A.screenDetailLayers(), L = [];
  arts.forEach((c, i) => {
    const m = new T.Mesh(new T.PlaneGeometry(LY.w, LY.h), new T.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false, side: T.DoubleSide }));
    m.renderOrder = 10 + i; m.userData.noBatch = true; m.userData.noPick = true; m.visible = false; p.add(m);
    m.add(fat(RECT.map((v, k) => v * (k % 3 === 0 ? LY.w : k % 3 === 1 ? LY.h : 1)), fatMat(FIG.BLUE, 1.5, true), 20 + i));
    L.push(m);
  });
  const comp = new T.Mesh(new T.PlaneGeometry(LY.w, LY.h), printMat(A.screenDetail(), 0.36));
  comp.receiveShadow = true; comp.userData.noBatch = true; comp.visible = false; p.add(comp);
  const flash = new T.Mesh(new T.PlaneGeometry(LY.w * 1.04, LY.h * 1.03), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  flash.position.z = 0.004; flash.renderOrder = 30; flash.raycast = () => {}; comp.add(flash);
  reg(comp, '原型稿 03 详情', '375 × 812 pt', true);
  return { L, comp, flash };
}

// ================= 模块 =================
export const design = {
  done: store.get('apt-301') === '1', t: null, frozen: false, pre: false, room: null, ov: null, sel: null, built: false,
  parts: null, onGo: null,
  // rooms.js 调用：搭建全部物件（会动的标记 noBatch）
  build(p) {
    const monitorArt = A.figmaUI([A.screenLogin(), A.screenHome(), A.screenDetail(), A.screenCart(), A.screenDone()]);
    desk(p); monitor(p, monitorArt); tablet(p); swatches(p); smalls(p); bezierLamp(p);
    credenza(p); lightbox(p); walls(p);
    const proto = prototypeWall(p), grid = columns(p), ly = layers(p);
    const furn = [sofa(p), coffeeTable(p), pouf(p), chair(p), rug(p), plants(p).g, floorLamp(p)];
    // 凌乱的初始位置：dx, dz, 转角
    const mess = [[0.5, 0.35, 0.3], [0.6, -0.5, 0], [0.7, -0.55, 0], [0.7, 0.7, 1.4], [0.5, -0.45, 0.25], [-0.5, 0.4, -0.2], [0.45, -0.35, 0.45]];
    this.parts = { proto, grid, ly, furn: furn.map((o, k) => ({ o, final: { p: o.position.clone(), r: o.rotation.y }, mess: { p: o.position.clone().add(V(mess[k][0], 0, mess[k][1])), r: o.rotation.y + mess[k][2] } })) };
    for (const f of furn) { f.userData.noBatch = true; f.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); }
    this.built = true;
  },
  // 合批之前：静态物件的包围盒（房间局部坐标）记下来，合批后靠它点选
  prepare(room) {
    if (!this.built) return;
    room.updateWorldMatrix(true, true);
    const inv = room.matrixWorld.clone().invert();
    for (const e of picks) if (!e.live) { e.box = new T.Box3().setFromObject(e.obj).applyMatrix4(inv); e.obj = null; }
    // 门：原型连线的终点，点一下就去 401（门洞 z 1.4…3.6，高 2.4）
    picks.push({ name: '门', dims: '点击 → 401', go: 3, box: new T.Box3(V(WALL.x1 - 0.1, 0, 1.4), V(WALL.x1 + 0.2, 2.4, 3.6)) });
    // 家具最终位置的包围盒：红色间距线与 AI 光标的落点
    const { furn } = this.parts;
    for (const f of furn) { f.box = new T.Box3().setFromObject(f.o).applyMatrix4(inv); }
  },
  // 合批之后：叠加层（光标、评论、选框、标注）
  attach(room) {
    if (!this.built) return;
    this.room = room;
    const ov = new T.Group(); ov.name = '301-overlay'; room.add(ov); this.ov = ov;
    const P = this.parts;
    // 图层名字
    P.tags = A.LAYER_NAMES.map((n) => { const s = sprite(A.pillArt(n, FIG.BLUE, '#fff', 22)); s.center.set(0, 1); ov.add(s); return s; });
    // 光标
    const ai = A.cursorArt('AI', FIG.PURPLE); P.ai = sprite(ai, 1010); ov.add(P.ai);
    P.lin = sprite(A.cursorArt('产品 · 小林', FIG.ORANGE), 1005); ov.add(P.lin);
    P.jie = sprite(A.cursorArt('开发 · 阿杰', FIG.GREEN), 1005); ov.add(P.jie);
    P.ripple = sprite(A.ringArt(FIG.PURPLE), 1004); P.ripple.center.set(0.5, 0.5); ov.add(P.ripple);
    // 评论
    const slotX = FR.xs[2];
    P.cDraft = sprite(A.commentArt('小林', FIG.ORANGE, '03 详情页还空着，今天能出吗？'), 1002); P.cDraft.position.set(slotX + FR.w / 2 - 0.05, FR.y + FR.h / 2 - 0.1, FR.z + 0.05); ov.add(P.cDraft);
    P.cLin = sprite(A.commentArt('小林', FIG.ORANGE, '这版可以上线了'), 1002); P.cLin.position.copy(P.cDraft.position); ov.add(P.cLin);
    P.cJie = sprite(A.commentArt('阿杰', FIG.GREEN, '收到，开始切图'), 1002); P.cJie.position.set(FR.xs[4] + FR.w / 2 - 0.05, FR.y + FR.h / 2 - 0.15, FR.z + 0.05); ov.add(P.cJie);
    P.door = sprite(A.pillArt('点击 → 401', FIG.BLUE, '#fff', 24), 1001); P.door.center.set(1, -0.3); P.door.position.copy(P.proto.doorEnd); ov.add(P.door);
    // 手稿高亮
    P.skBox = fat(RECT.map((v, k) => v * (k % 3 === 0 ? SK.w + 0.04 : k % 3 === 1 ? SK.h + 0.04 : 1)), fatMat(FIG.PURPLE, 2.5));
    P.skBox.position.set(SK.x, SK.y + 0.004, SK.z); P.skBox.rotation.set(-Math.PI / 2, 0, SK.ry); ov.add(P.skBox);
    // 每件家具的吸附选框
    P.snapBox = P.furn.map(() => { const l = fat(CUBE, fatMat(FIG.BLUE, 2)); ov.add(l); return l; });
    // 红色间距
    const F = P.furn.map((f) => f.box), y0 = 0.06;
    const meas = (a, b, ax) => {
      const len = a.distanceTo(b), tick = 0.07, pos = [...a.toArray(), ...b.toArray()];
      const perp = ax === 'x' ? V(0, 0, 1) : V(1, 0, 0);
      for (const q of [a, b]) pos.push(...q.clone().addScaledVector(perp, -tick).toArray(), ...q.clone().addScaledVector(perp, tick).toArray());
      const l = fat(pos, fatMat(FIG.RED, 2), 995); ov.add(l);
      const s = sprite(A.pillArt(`${Math.round(len * 100)}`, FIG.RED, '#fff', 24), 1003); s.center.set(0.5, 0.5); s.position.copy(a).add(b).multiplyScalar(0.5).add(V(0, 0.08, 0)); ov.add(s);
      return { l, s };
    };
    const lbBox = picks.find((e) => e.name === '看图灯台').box;
    const zMid = (F[0].min.z + F[0].max.z) / 2;
    P.meas = [
      { k: 1, ...meas(V(F[0].max.x, 0.42, zMid), V(F[1].min.x, 0.42, zMid), 'x') },                                   // 沙发—茶几
      { k: 4, ...meas(V(-2.3, y0, lbBox.max.z), V(-2.3, y0, F[4].min.z), 'z') },                                       // 灯台—地毯
      { k: 5, ...meas(V(F[5].min.x + 0.86 - 0.66 + 0.2 + 0.0, 0.2, -2.95), V(F[5].min.x + 0.86 + 0.2 + 0.2, 0.2, -2.95), 'x') },
    ];
    // 植物的间距：前两盆之间（盆口外沿）
    { const cx = P.furn[5].final.p.x, a = V(cx - 0.86 + 0.205, 0.2, -2.95), b = V(cx - 0.205, 0.2, -2.95); ov.remove(P.meas[2].l, P.meas[2].s); P.meas[2] = { k: 5, ...meas(a, b, 'x') }; }
    // 整间房被选中
    P.roomBox = fat(CUBE, fatMat(FIG.BLUE, 2.5)); P.roomBox.position.set((WALL.x0 + WALL.x1) / 2, WALL.h / 2, (WALL.z + WALL.front) / 2); P.roomBox.scale.set(WALL.x1 - WALL.x0, WALL.h, WALL.front - WALL.z); ov.add(P.roomBox);
    P.roomHandles = [];
    for (const x of [WALL.x0, WALL.x1]) for (const y of [0, WALL.h]) for (const z of [WALL.z, WALL.front]) { const h = sprite(A.handleArt(), 1006); h.center.set(0.5, 0.5); h.position.set(x, y, z); ov.add(h); P.roomHandles.push(h); }
    P.roomPill = sprite(A.pillArt('房间 · 1086 × 760', FIG.BLUE, '#fff', 28), 1006); P.roomPill.center.set(0.5, 1.25); P.roomPill.position.set((WALL.x0 + WALL.x1) / 2, 0, WALL.front); ov.add(P.roomPill);
    // 点选
    const sel = { box: fat(CUBE, fatMat(FIG.BLUE, 2)), handles: [], tag: sprite(A.pillArt(' ', FIG.BLUE), 1008), dims: sprite(A.pillArt(' ', FIG.BLUE), 1008), entry: null };
    ov.add(sel.box, sel.tag, sel.dims);
    for (let i = 0; i < 8; i++) { const h = sprite(A.handleArt(), 1007); h.center.set(0.5, 0.5); ov.add(h); sel.handles.push(h); }
    sel.tag.center.set(0, -0.25); sel.dims.center.set(0.5, 1.3);
    this.sel = sel; this.select(null);
    // AI 光标的路线
    const slot = V(slotX, FR.y, FR.z), stand = V(slotX + FR.w / 2 + 0.25, FR.y + 0.35, WALL.z + 0.3);
    const q = new T.Quaternion().setFromEuler(new T.Euler(LY.rx, LY.ry, 0, 'YXZ')), n = V(0, 0, 1).applyQuaternion(q), r = V(1, 0, 0).applyQuaternion(q), up = V(0, 1, 0).applyQuaternion(q);
    const E = [0, 1, 2, 3, 4].map((i) => LY.base.clone().addScaledVector(n, LY.sep * i).addScaledVector(r, LY.side * i).add(V(0, LY.lift * i, 0)));
    const qs = [0, 1, 2, 3, 4].map((i) => q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), (i - 2) * LY.fan)));
    const C = E[2].clone();
    const corner = (c, s = 1) => c.clone().addScaledVector(r, LY.w / 2 * s).addScaledVector(up, LY.h / 2 * 0.3);
    Object.assign(P, { q, qs, n, r, E, C, stand, slotPos: slot.clone().add(V(0, 0, 0.004)) });
    const sk = V(SK.x, SK.y, SK.z);
    const K = [[0, stand], [TL.fly, sk.clone().add(V(0.05, 0.02, 0.06))], [TL.rise + 0.4, sk.clone().add(V(0.25, 0.4, 0.2))], [TL.align - 0.3, corner(E[4])], [TL.alignEnd, corner(C)], [TL.flash + 0.15, corner(C)], [TL.flyEnd, slot.clone().add(V(FR.w / 2, -FR.h / 2 + 0.1, 0.05))], [TL.wire + 0.7, V(FR.xs[3] - FR.w / 2, FR.y, FR.z + 0.05)]];
    P.furn.forEach((f, k) => {
      const s = TL.snap0 + k * TL.gap, top = V((f.box.min.x + f.box.max.x) / 2, f.box.max.y + 0.05, (f.box.min.z + f.box.max.z) / 2);
      K.push([s - 0.08, top.clone().add(f.mess.p).sub(f.final.p)], [s + 0.3, top]);
    });
    K.push([TL.box, V(WALL.x0, WALL.h, WALL.front)], [TL.boxEnd + 0.2, V(WALL.x0, WALL.h, WALL.front)], [TL.end - 0.3, stand]);
    P.keys = K;
    this.pose(this.done ? TL.end : -1);
  },
  play(delay = 0) { this.pre = this.done && this.t == null; this.t = this.pre ? -TL.pre : -delay; this.frozen = false; this.select(null); },
  freeze(t) { this.t = t; this.frozen = true; this.pre = false; },
  reset(done) { this.t = null; this.frozen = false; this.pre = false; this.done = done; if (this.room) this.pose(done ? TL.end : -1); },
  get playing() { return this.t != null && !this.frozen; },
  // 由时间算出整间房的状态（可以冻结在任意一刻截图）
  pose(t) {
    const P = this.parts;
    // 预演阶段（重新对齐前，已完成的房间先被"打乱"）：d 从 1 落到 0
    const d = t < 0 ? (this.pre ? ease(clamp01(-t / TL.pre)) : 0) : null;
    // 图层
    const sk = V(SK.x, SK.y + 0.02, SK.z), flatQ = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, SK.ry, 0, 'XYZ'));
    const a = ease(sm(TL.align, TL.alignEnd, t));
    P.L = P.ly.L;
    P.ly.L.forEach((m, i) => {
      const s0 = TL.rise + i * TL.stag, rr = out3(sm(s0, s0 + TL.riseDur, t));
      m.visible = t >= s0 && t < TL.flash;
      if (!m.visible) { P.tags[i].visible = false; return; }
      const coll = P.C.clone().addScaledVector(P.n, (i - 2) * 0.012);
      m.position.lerpVectors(sk, P.E[i], rr).lerp(coll, a);
      const sway = Math.sin((t - s0) * 2.2 + i) * 0.035 * rr * (1 - a);
      m.quaternion.slerpQuaternions(flatQ, P.qs[i].clone().slerp(P.q, a), rr).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), sway));
      m.scale.setScalar(SK.w / LY.w + (1 - SK.w / LY.w) * rr);
      m.material.opacity = Math.min(1, rr * 1.8);
      m.children[0].material.opacity = Math.min(1, rr * 1.8) * (1 - a * 0.7);
      const tag = P.tags[i]; tag.visible = rr > 0.6 && a < 0.5; tag.material.opacity = clamp01((rr - 0.6) * 3) * (1 - a * 2);
      tag.position.copy(V(-LY.w / 2, LY.h / 2 - 0.06 - i * 0.4, 0).multiplyScalar(m.scale.x).applyQuaternion(m.quaternion).add(m.position));
    });
    // 合成稿：闪白 → 沿弧线飞上后墙
    const comp = P.ly.comp, slotScale = FR.w / LY.w;
    if (d != null) {
      comp.visible = d > 0.001; comp.position.copy(P.slotPos); comp.quaternion.identity(); comp.scale.setScalar(slotScale * d); P.ly.flash.material.opacity = 0;
    } else {
      comp.visible = t >= TL.flash;
      const f = ease(sm(TL.flash + 0.15, TL.flyEnd, t));
      const mid = P.C.clone().lerp(P.slotPos, 0.5).add(V(0, 0.9, 0.4));
      const u = 1 - f; comp.position.set(0, 0, 0).addScaledVector(P.C, u * u).addScaledVector(mid, 2 * u * f).addScaledVector(P.slotPos, f * f);
      comp.quaternion.slerpQuaternions(P.q, new T.Quaternion(), f);
      comp.scale.setScalar(1 + (slotScale - 1) * f);
      P.ly.flash.material.opacity = t >= TL.flash ? 1 - sm(TL.flash, TL.flash + 0.45, t) : 0;
    }
    P.proto.slot.material.opacity = d != null ? 1 - d : 1 - sm(TL.flyEnd - 0.25, TL.flyEnd, t);
    P.proto.slot.visible = P.proto.slot.material.opacity > 0.001;
    // 原型连线接通
    P.proto.wires.forEach((w, i) => {
      const k = d != null ? d : sm(TL.wire + i * 0.4, TL.wire + 0.45 + i * 0.4, t);
      w.g.visible = k > 0; w.dot.visible = k > 0; w.head.visible = k >= 1;
      w.tb.geometry.setDrawRange(0, Math.floor(k * w.n / 6) * 6);
    });
    // 家具吸附（ease-out-back，带一点点起跳）
    P.furn.forEach((f, k) => {
      const s0 = TL.snap0 + k * TL.gap, s = d != null ? d : sm(s0, s0 + TL.snapDur, t), e = d != null ? s : back(s);
      f.o.position.lerpVectors(f.mess.p, f.final.p, e); f.o.position.y = d != null ? 0 : Math.sin(Math.PI * s) * 0.06;
      f.o.rotation.y = f.mess.r + (f.final.r - f.mess.r) * e;
      f.s = s; f.on = d == null && t >= s0 - 0.05 && t < s0 + TL.snapDur + 0.35;
      f.fade = d == null ? 1 - sm(s0 + TL.snapDur, s0 + TL.snapDur + 0.35, t) : 0;
    });
    // 网格在吸附阶段亮起来
    const g = d != null ? 0 : sm(TL.snap0 - 0.3, TL.snap0 + 0.2, t) * (1 - sm(TL.box, TL.boxEnd + 0.5, t));
    P.grid.opacity = 0.06 + 0.2 * g;
    this.tt = t; this.dd = d;
  },
  update(dt, now, { camera, active, mobile }) {
    if (!this.room) return;
    if (this.playing) {
      this.t += dt;
      if (this.t >= TL.flyEnd && !this.done) { this.done = true; store.set('apt-301', '1'); }
      if (this.t >= TL.end) { this.t = null; this.pre = false; }
    }
    const t = this.t == null ? (this.done ? TL.end : -1) : this.t;
    this.pose(t);
    const P = this.parts, ov = this.ov, d = this.dd;
    ov.visible = active;
    if (!active) return;
    // —— 叠加层 ——
    const fadeIn = (a, b) => sm(a, b, t), fadeOut = (a, b) => 1 - sm(a, b, t);
    // 手稿高亮 + 点击涟漪
    const sk = d != null ? 0 : fadeIn(TL.fly - 0.1, TL.fly + 0.1) * fadeOut(TL.rise + 1.0, TL.rise + 1.5);
    P.skBox.visible = sk > 0; P.skBox.material.opacity = sk;
    const rp = sm(TL.fly, TL.fly + 0.7, t); P.ripple.visible = d == null && rp > 0 && rp < 1; P.ripple.position.set(SK.x, SK.y + 0.02, SK.z); P.ripple.userData.pop = 0.4 + rp * 1.1; P.ripple.material.opacity = 1 - rp;
    // 吸附选框
    const b3 = new T.Box3(), inv = this.room.matrixWorld.clone().invert();
    P.furn.forEach((f, k) => {
      const l = P.snapBox[k]; l.visible = f.on && f.fade > 0;
      if (!l.visible) return;
      b3.setFromObject(f.o).applyMatrix4(inv); fitBox(l, b3); l.material.opacity = f.fade;
    });
    // 红色间距：跟着对应家具出现，整房选中后淡出；完成态不显示
    for (const m of P.meas) {
      const s0 = TL.snap0 + m.k * TL.gap + TL.snapDur * 0.7, o = d != null ? 0 : fadeIn(s0, s0 + 0.25) * fadeOut(TL.cmt, TL.cmt + 0.5);
      m.l.visible = m.s.visible = o > 0; m.l.material.opacity = o; m.s.material.opacity = o;
    }
    // 整间房选中
    const rb = d != null ? 0 : fadeIn(TL.box, TL.box + 0.3) * fadeOut(TL.cmt + 0.3, TL.cmt + 0.8);
    P.roomBox.visible = rb > 0; P.roomBox.material.opacity = rb;
    for (const h of P.roomHandles) { h.visible = rb > 0; h.material.opacity = rb; }
    P.roomPill.visible = rb > 0; P.roomPill.material.opacity = rb;
    // 评论
    const draft = d != null ? 1 - d : fadeOut(TL.flyEnd - 0.4, TL.flyEnd - 0.1);
    const c1 = d != null ? d : sm(TL.cmt, TL.cmt + 0.3, t), c2 = d != null ? d : sm(TL.cmt + 0.35, TL.cmt + 0.65, t);
    pop(P.cDraft, draft); pop(P.cLin, c1); pop(P.cJie, c2);
    // AI 光标
    const K = P.keys; let pos = P.stand;
    if (d == null && t >= 0 && t < TL.end) {
      let i = 0; while (i < K.length - 1 && t > K[i + 1][0]) i++;
      if (i >= K.length - 1) pos = K[K.length - 1][1];
      else { const [ta, pa] = K[i], [tb, pb] = K[i + 1]; const e = ease(sm(ta, tb, t)); pos = pa.clone().lerp(pb, e); pos.y += Math.sin(Math.PI * e) * Math.min(0.5, pa.distanceTo(pb) * 0.15); }
    }
    P.ai.position.copy(pos); P.ai.position.y += Math.sin(now * 1.7) * 0.025;
    const click = (d == null && t >= 0) ? Math.max(bump(t, TL.fly), ...P.furn.map((_, k) => bump(t, TL.snap0 + k * TL.gap - 0.04))) : 0;
    P.ai.userData.pop = 1 - 0.18 * click;
    // 同事的光标：在前两张、后两张稿子附近闲逛
    P.lin.position.set(FR.xs[0] - 0.55 + Math.sin(now * 0.5) * 0.15, FR.y + 0.3 + Math.sin(now * 0.8) * 0.15, FR.z + 0.1);
    P.jie.position.set(FR.xs[3] + 0.2 + Math.sin(now * 0.43 + 1) * 0.25, FR.y - 0.1 + Math.cos(now * 0.6) * 0.15, FR.z + 0.1);
    // 贴墙的标注只在墙的正面看得到（从墙后绕过来时不穿墙显示）
    const cl = this.room.worldToLocal(camera.position.clone());
    const front = cl.z > WALL.z; P.lin.visible = P.jie.visible = front;
    if (!front) for (const s of [P.cDraft, P.cLin, P.cJie]) s.visible = false;
    P.door.visible = cl.x < WALL.x1;
    // 点选框跟着活动的物件走
    if (this.sel.entry) this.drawSel();
    // —— 屏幕像素大小 ——
    const px = mobile ? 0.3 : 0.42, k = 2 * Math.tan(T.MathUtils.degToRad(camera.fov) / 2) / innerHeight;
    const cp = camera.position, dir = new T.Vector3(); camera.getWorldDirection(dir);
    const w = new T.Vector3();
    for (const s of sized) {
      if (!s.visible) continue;
      s.getWorldPosition(w); const depth = Math.max(0.05, w.sub(cp).dot(dir)), f = px * k * depth * s.userData.pop;
      s.scale.set(s.userData.px[0] * f, s.userData.px[1] * f, 1);
    }
    for (const m of lineMats) m.resolution.set(innerWidth, innerHeight);
  },
  // —— 点选 ——
  pick(ray) {
    if (!this.room) return false;
    const hits = ray.intersectObject(this.room, true).filter((h) => {
      if (!h.object.isMesh) return false;
      for (let o = h.object; o; o = o.parent) { if (!o.visible || o.userData.noPick || o === this.ov) return false; if (o === this.room) break; }
      return true;
    });
    if (!hits.length) { this.select(null); return false; }
    const h = hits[0];
    for (let o = h.object; o && o !== this.room; o = o.parent) if (o.userData.pick) { this.select(o.userData.pick); return true; }
    const p = this.room.worldToLocal(h.point.clone()), b = new T.Box3();
    let best = null, bv = Infinity;
    for (const e of picks) {
      if (e.live || !e.box) continue;
      b.copy(e.box).expandByScalar(0.04); if (!b.containsPoint(p)) continue;
      const s = b.getSize(new T.Vector3()), v = s.x * s.y * s.z; if (v < bv) { bv = v; best = e; }
    }
    if (best?.go != null && this.onGo) { this.select(null); this.onGo(best.go); return true; }
    this.select(best); return !!best;
  },
  select(e) {
    const s = this.sel; if (!s) return;
    s.entry = e;
    const vis = !!e; s.box.visible = s.tag.visible = s.dims.visible = vis; s.handles.forEach((h) => (h.visible = vis));
    if (!e) return;
    setArt(s.tag, A.pillArt(e.name, FIG.BLUE, '#fff', 26)); s.tag.center.set(0, -0.25);
    setArt(s.dims, A.pillArt(e.dims, FIG.BLUE, '#fff', 26)); s.dims.center.set(0.5, 1.3);
    this.drawSel();
  },
  clearPick() { this.select(null); },
  drawSel() {
    const s = this.sel, e = s.entry, b = new T.Box3();
    if (e.live) { if (!e.obj.visible) { this.select(null); return; } b.setFromObject(e.obj).applyMatrix4(this.room.matrixWorld.clone().invert()); } else b.copy(e.box);
    b.expandByScalar(0.02);
    fitBox(s.box, b);
    let i = 0; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) s.handles[i++].position.set(x, y, z);
    s.tag.position.set(b.min.x, b.max.y, b.max.z);
    s.dims.position.set((b.min.x + b.max.x) / 2, b.min.y, b.max.z);
  },
};
function fitBox(l, b) { b.getCenter(l.position); const s = b.getSize(new T.Vector3()); l.scale.set(Math.max(s.x, 1e-3), Math.max(s.y, 1e-3), Math.max(s.z, 1e-3)); }
function pop(s, k) { s.visible = k > 0.001; s.material.opacity = Math.min(1, k * 2); s.userData.pop = 0.6 + 0.4 * back(clamp01(k)); }
function bump(t, at) { const x = (t - at) / 0.12; return x > -1 && x < 1 ? 1 - Math.abs(x) : 0; }
export { TL as DESIGN_TL };
