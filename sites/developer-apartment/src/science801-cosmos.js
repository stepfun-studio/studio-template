// 801 科学家 · 共创时刻：一镜到底从分子拉到星空（蛋白质 → 细胞 → 样本 → 显微镜 → 房间 → 房顶打开 → 城市 → 地球 → 星空）
// 以及望远镜视野（带环行星）、HUD / 光圈 / 白闪（DOM 覆盖层）
// 尺度参数 L = log10(画面半高, 房间单位)；所有镜头都由 L 推出 target / dir / half
import * as T from 'three';
import { R, MON, SAMPLE, TELE, TELE_DIR, ORBIT, COL, V, dark, glow, additive, mesh, lines, polySeg, points, pointsMat, sm, ease, eOut, clamp01, lerp, hash } from './science801-kit.js';
import { PROTEIN, rampColor, drawScreen, SCREEN, ringTex } from './science801-art.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { lineMat } from './science801-kit.js';

// ——— 时间线（秒）———
export const TL = {
  camIn: 0, camInEnd: 1.4,          // 推到显示器前
  dotGo: 0.5, dotIn: 1.6,           // 光点飞进屏幕
  foldA: 1.8, foldB: 5.6,           // 屏幕上折叠
  flashA: 5.55, cut: 5.9, flashB: 6.6,
  // 拉远各级：[开始, 到达, L]
  stops: [[7.0, 8.5, -2.35], [9.1, 10.5, -0.45], [10.9, 11.9, 0.81], [12.9, 14.5, 2.95], [15.4, 16.9, 4.0], [17.6, 18.9, 4.85]],
  roofA: 11.95, roofB: 13.0,
  done: 19.0,
  back: 20.7, backEnd: 23.0,        // 从星空飞回房间
  roofCloseA: 22.0, roofCloseB: 23.0,
  release: 23.0, releaseEnd: 23.8, end: 24.0,
};
const L0 = -3.8;
export function levelAt(t) {
  if (t < TL.cut) return null;
  if (t >= TL.back) return lerp(4.85, 0.81, ease(sm(TL.back, TL.backEnd, t)));
  let L = L0;
  for (const [a, b, l] of TL.stops) { if (t <= a) break; L = lerp(L, l, ease(sm(a, b, t))); }
  return L;
}
// 尺度 → 真实世界（log10 米）与名称
const REAL = [[-3.8, -8.4], [-2.35, -5.0], [-1.8, -3.0], [-0.45, -1.0], [0.81, 0.8], [2.95, 3.4], [4.0, 7.1], [4.85, 17.0]];
const NAMES = [[-3.2, '蛋白质 · PROTEIN 1UBQ'], [-2.0, '细胞 · CELL'], [-1.2, '样本 · SAMPLE'], [0.2, '显微镜 · MICROSCOPE'], [1.6, '801 · 房间 ROOM'], [3.4, '城市 · PARIS'], [4.4, '地球 · EARTH'], [9, '星空 · THE SKY']];
function realOf(L) { for (let i = 0; i < REAL.length - 1; i++) { const [a, ra] = REAL[i], [b, rb] = REAL[i + 1]; if (L <= b || i === REAL.length - 2) return lerp(ra, rb, clamp01((L - a) / (b - a))); } return 0; }
const nameOf = (L) => NAMES.find(([l]) => L < l)[1];

// ——— 关键位置（房间局部坐标）———
const PROT = SAMPLE.clone().add(V(0, 0.0016, 0));
const CELL = PROT.clone().add(V(-0.0011, 0, 0.0006));
const ROOMC = V(R.cx, 1.25, 0.1);
const GROUND = -23.8;                                     // 街面（801 在 8 楼）
const CITYC = V(R.cx, GROUND, 0);
const EARTH_R = 6000, EARTHC = V(R.cx, GROUND - EARTH_R - 0.6, 0);
const SUN = V(1, -0.18, -0.45).normalize();
const D = [V(0.12, 0.8, 0.6), V(0.26, 0.42, 1), V(0.4, 1.55, 1), V(0.32, 0.5, 1)].map((v) => v.normalize());

function camForL(L, aspect, mobile, now) {
  const k = mobile ? Math.max(1, 1.25 / aspect) : Math.max(1, 1.45 / aspect);
  const half = Math.pow(10, L) * k;
  const target = PROT.clone();
  target.lerp(ROOMC, ease(sm(-0.7, 0.81, L)));
  target.lerp(CITYC, ease(sm(1.0, 2.95, L)));
  target.lerp(EARTHC, ease(sm(3.0, 4.2, L)));
  const dir = D[0].clone();
  dir.lerp(D[1], ease(sm(-1.4, 0.6, L))).normalize();
  dir.lerp(D[2], ease(sm(0.95, 2.7, L))).normalize();
  dir.lerp(D[3], ease(sm(3.0, 4.4, L))).normalize();
  // 微观段：缓慢绕转，显得是活的
  const sw = (1 - sm(-1.5, -0.6, L)) * 0.35 * Math.sin((now || 0) * 0.25);
  dir.applyAxisAngle(V(0, 1, 0), sw);
  return { target, dir, half };
}

// 显示器屏幕正前方的取景
function monitorCam(aspect, mobile) {
  const n = V(Math.sin(MON.ry), 0, Math.cos(MON.ry));
  const target = V(MON.x, MON.y, MON.z).addScaledVector(n, -0.03);
  return { target, dir: n.clone().add(V(0, 0.07, 0)).normalize(), half: mobile ? Math.max(0.38, 0.62 / aspect) : Math.max(0.37, 0.6 / aspect) };
}
const roomFront = (aspect, mobile) => camForL(0.81, aspect, mobile, 0);

export function camAt(t, aspect, mobile) {
  if (t == null) return null;
  if (t >= TL.releaseEnd) return null;
  const tt = Math.max(0, t);
  if (tt < TL.cut) { const m = monitorCam(aspect, mobile); return { w: ease(sm(TL.camIn, TL.camInEnd, tt)), ...m }; }
  const L = levelAt(tt), c = camForL(L, aspect, mobile, tt - TL.cut);
  const w = 1 - ease(sm(TL.release, TL.releaseEnd, tt));
  return { w, ...c };
}
// 环境覆写：黑底、关地面、关移轴、near/far 随尺度
export function envAt(t, tele) {
  if (t != null && t >= TL.cut && t < TL.release + 0.15) return { cosmic: true };
  if (tele && teleView(tele)) return { cosmic: true };
  return null;
}

// ——— 望远镜 ———
export const TELE_T = { fly: 1.4, close: [1.05, 1.45], swap: 1.45, open: [1.6, 2.2], auto: 9.5, outClose: [0, 0.4], outSwap: 0.42, outOpen: [0.5, 0.95], outFly: [0.9, 2.0], outEnd: 2.05 };
const PV = V(TELE.x, TELE.pivotY, TELE.z), at = (k) => PV.clone().addScaledVector(TELE_DIR, k);
const PLANET = at(900), PLANET_R = 58;
const teleView = (tl) => (tl.out == null ? tl.t >= TELE_T.swap : tl.out < TELE_T.outSwap);
export function teleCam(tl, P, aspect, mobile) {
  const side = V(0, 1, 0).cross(TELE_DIR).normalize();
  const eyeCam = { target: at(0.1), dir: V(0.12, 0.3, 1).normalize(), half: 0.2 };
  if (teleView(tl)) {
    const drift = (tl.t - TELE_T.swap) * 0.02;
    const dir = TELE_DIR.clone().negate().applyAxisAngle(side, 0.32 + drift * 0.3).applyAxisAngle(TELE_DIR, 0.4).normalize();
    const k = mobile ? Math.max(1, 1.1 / aspect) : Math.max(1, 1.6 / aspect);
    return { w: 1, target: PLANET.clone(), dir, half: PLANET_R * 2.05 * k * (1 - Math.min(drift, 0.08)) };
  }
  let w;
  if (tl.out == null) w = ease(sm(0, TELE_T.fly, tl.t));
  else w = 1 - ease(sm(TELE_T.outFly[0], TELE_T.outFly[1], tl.out));
  return { w, ...eyeCam };
}
function irisOf(tl) {
  if (!tl) return 0;
  if (tl.out == null) return sm(TELE_T.close[0], TELE_T.close[1], tl.t) * (1 - sm(TELE_T.open[0], TELE_T.open[1], tl.t));
  return sm(TELE_T.outClose[0], TELE_T.outClose[1], tl.out) * (1 - sm(TELE_T.outOpen[0], TELE_T.outOpen[1], tl.out));
}

// ================= 构建 =================
function protein3d(parent) {
  const g = new T.Group(); g.position.copy(PROT); parent.add(g);
  const s = 1.15e-4 / 16; g.scale.setScalar(s);
  const P = PROTEIN, pos = [], col = [], c = new T.Color(), c2 = new T.Color();
  for (let i = 0; i < P.N - 1; i++) { const a = P.fold[i], b = P.fold[i + 1]; pos.push(a.x, a.y, a.z, b.x, b.y, b.z); rampColor(i / (P.N - 1), c); rampColor((i + 1) / (P.N - 1), c2); col.push(c.r, c.g, c.b, c2.r, c2.g, c2.b); }
  const geo = new LineSegmentsGeometry().setPositions(pos); geo.setColors(col);
  const m = lineMat('#ffffff', 3.2, 1); m.vertexColors = true;
  const l = new LineSegments2(geo, m); l.raycast = () => {}; g.add(l);
  const tube = mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(P.fold), 300, 0.9, 8), additive(COL.cyan, 0.12)); tube.renderOrder = 3;
  points(g, P.fold.map((p, i) => [p.x, p.y, p.z, i % 5 ? 1.1 : 1.8, '#' + rampColor(i / (P.N - 1), c).getHexString()]), { max: 16, min: 0.3 });
  // 周围拥挤的胞质：30 个邻居（只画点），水分子尘埃
  const nb = [], q = new T.Quaternion(), e = new T.Euler(), v = V();
  for (let k = 0; k < 34; k++) {
    const dirn = V(hash(k * 3.1) - 0.5, (hash(k * 5.3) - 0.5) * 0.6, hash(k * 7.7) - 0.5).normalize(), dist = 45 + hash(k + 9) * 160;
    const o = dirn.multiplyScalar(dist); q.setFromEuler(e.set(k, k * 2.1, k * 0.7)); const sc = 0.6 + hash(k + 4) * 0.7;
    const tint = ['#4a86ff', '#5fe3f0', '#9edbde', '#f0c463'][k % 4];
    for (let i = 0; i < P.N; i += 2) { v.copy(P.fold[i]).multiplyScalar(sc).applyQuaternion(q).add(o); nb.push([v.x, v.y, v.z, 1.2, tint]); }
  }
  for (let i = 0; i < 2500; i++) { const r = 30 + hash(i + 900) ** 0.5 * 260, a = hash(i + 901) * 7, b = Math.acos(2 * hash(i + 902) - 1); nb.push([r * Math.sin(b) * Math.cos(a), r * Math.cos(b) * 0.6, r * Math.sin(b) * Math.sin(a), 0.5, '#6aa9c0']); }
  const crowd = points(g, nb, { max: 7, min: 0.8, opacity: 0.55 });
  return { g, crowd, tubeM: tube.material, lineM: m };
}
function cellCloud(parent) {
  const g = new T.Group(); parent.add(g);
  const pts = [], rx = 0.0028, ry = 0.0028 * 0.55;
  const fib = (n, cx, cy, cz, ax, ay, az, size, color, jitter = 0) => { for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; const j = 1 + (hash(i * 1.3 + cx * 1e4) - 0.5) * jitter; pts.push([cx + Math.cos(a) * r * ax * j, cy + y * ay * j, cz + Math.sin(a) * r * az * j, size, color]); } };
  const c = CELL;
  fib(1600, c.x, c.y, c.z, rx, ry, rx, 2.6e-5, COL.cyan, 0.03);
  const nuc = c.clone().add(V(-0.0008, 0.0001, -0.0003));
  fib(700, nuc.x, nuc.y, nuc.z, 0.00085, 0.0006, 0.00085, 2.2e-5, COL.blue, 0.05);
  for (let i = 0; i < 260; i++) { const a = hash(i + 40) * 7, b = Math.acos(2 * hash(i + 41) - 1), r = 0.0006 * hash(i + 42) ** 0.4; pts.push([nuc.x + r * Math.sin(b) * Math.cos(a), nuc.y + r * Math.cos(b) * 0.7, nuc.z + r * Math.sin(b) * Math.sin(a), 1.8e-5, COL.gold]); }
  // 线粒体：拉长的小点团
  for (let k = 0; k < 9; k++) {
    const a = hash(k + 70) * 7, r = 0.0012 + hash(k + 71) * 0.0011, o = V(c.x + Math.cos(a) * r, c.y + (hash(k + 72) - 0.5) * 0.0008, c.z + Math.sin(a) * r);
    for (let i = 0; i < 70; i++) { const u = (i / 70 - 0.5) * 0.0006, ang = i * 0.9; pts.push([o.x + Math.cos(a + 1.4) * u + Math.cos(ang) * 6e-5, o.y + Math.sin(ang) * 6e-5, o.z + Math.sin(a + 1.4) * u, 1.6e-5, k % 3 ? '#e8f6ff' : COL.gold]); }
  }
  for (let i = 0; i < 1400; i++) { const a = hash(i + 300) * 7, b = Math.acos(2 * hash(i + 301) - 1), r = rx * 0.95 * hash(i + 302) ** 0.33; pts.push([c.x + r * Math.sin(b) * Math.cos(a), c.y + r * Math.cos(b) * 0.55, c.z + r * Math.sin(b) * Math.sin(a), 0.9e-5, '#6aa9c0']); }
  const self = points(g, pts, { max: 7, min: 0.6, opacity: 0.85 });
  // 样本滴里的其他细胞
  const others = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + 0.4, r = 0.0045 + hash(k + 500) * 0.005, cx = SAMPLE.x + Math.cos(a) * r, cz = SAMPLE.z + 0.0 + Math.sin(a) * r, s = 0.0016 + hash(k + 501) * 0.0012;
    for (let i = 0; i < 380; i++) { const y = 1 - (2 * (i + 0.5)) / 380, rr = Math.sqrt(1 - y * y), aa = i * 2.39996; others.push([cx + Math.cos(aa) * rr * s, SAMPLE.y + s * 0.55 + y * s * 0.5, cz + Math.sin(aa) * rr * s, 2.4e-5, k % 3 ? COL.cyan : COL.blue]); }
    for (let i = 0; i < 80; i++) { const aa = i * 2.39996, rr = Math.sqrt(i / 80) * s * 0.35; others.push([cx - s * 0.2 + Math.cos(aa) * rr, SAMPLE.y + s * 0.55, cz + Math.sin(aa) * rr, 2e-5, COL.blue]); }
  }
  const rest = points(g, others, { max: 6, min: 0.6, opacity: 0.8 });
  return { g, self, rest };
}
function roof(parent) {
  const g = new T.Group(); parent.add(g);
  const Dx = (R.x1 - R.x0) / 2 + 0.05, Dz = R.zf - R.zb + 0.3, M = dark('#0b1620', 0.05);
  const mk = (hx, sgn) => {
    const hinge = new T.Group(); hinge.position.set(hx, R.h + 0.02, (R.zb + R.zf) / 2); g.add(hinge);
    const slab = mesh(hinge, new T.BoxGeometry(Dx, 0.08, Dz), M, sgn * Dx / 2, 0.04, 0); slab.castShadow = false;
    const e = []; for (let i = 0; i <= 10; i++) { const z = -Dz / 2 + (i * Dz) / 10; e.push(0, 0.085, z, sgn * Dx, 0.085, z); }
    for (const x of [0, sgn * Dx]) e.push(x, 0.085, -Dz / 2, x, 0.085, Dz / 2);
    lines(hinge, e, COL.cyan, 1.2, 0.7);
    return hinge;
  };
  return { g, back: mk(R.x0 - 0.05, 1), front: mk(R.x1 + 0.05, -1) };
}
function tower(parent) {
  const g = new T.Group(); parent.add(g);
  const x0 = -7.9, x1 = 7.9, z0 = -3.9, z1 = 3.9, y0 = GROUND, y1 = 0;
  mesh(g, new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), dark('#0a141c'), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const e = []; const C = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [c, d] = C[(i + 1) % 4]; for (const y of [y0, y1]) e.push(a, y, b, c, y, d); e.push(a, y0, b, a, y1, b); }
  for (let f = 1; f < 7; f++) e.push(x0, y0 + f * 3.4, z1 + 0.01, x1, y0 + f * 3.4, z1 + 0.01);
  lines(g, e, COL.cyan, 1.2, 0.6);
  const w = []; for (let f = 0; f < 7; f++) for (let i = 0; i < 6; i++) if (hash(f * 7 + i) > 0.35) w.push([x0 + 1.3 + i * 2.6, y0 + 1.6 + f * 3.4, z1 + 0.05, 0.9, hash(f + i * 3) > 0.7 ? COL.white : COL.gold]);
  points(g, w, { max: 9, min: 0.5 });
  return g;
}
function city(parent) {
  const g = new T.Group(); g.position.copy(CITYC); parent.add(g);
  const RAD = 720;
  const ground = mesh(g, new T.CircleGeometry(RAD * 1.4, 96), new T.MeshBasicMaterial({ color: '#05090e', transparent: true, depthWrite: true }), 0, -0.05, 0); ground.rotation.x = -Math.PI / 2;
  // 塞纳河：一条弯曲带
  const river = (x) => 120 * Math.sin(x / 260 + 0.6) - 60;
  const rv = [], rp = [];
  for (let i = 0; i <= 80; i++) { const x = -RAD * 1.3 + (i / 80) * RAD * 2.6, z = river(x); rv.push(V(x, 0.02, z)); }
  const shape = []; rv.forEach((p) => shape.push(V(p.x, 0.02, p.z - 14))); rv.slice().reverse().forEach((p) => shape.push(V(p.x, 0.02, p.z + 14)));
  const rg = new T.BufferGeometry(); const verts = [];
  for (let i = 0; i < rv.length - 1; i++) { const a = rv[i], b = rv[i + 1]; verts.push(a.x, 0.03, a.z - 14, b.x, 0.03, b.z - 14, b.x, 0.03, b.z + 14, a.x, 0.03, a.z - 14, b.x, 0.03, b.z + 14, a.x, 0.03, a.z + 14); }
  rg.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  mesh(g, rg, new T.MeshBasicMaterial({ color: '#0c2a3a', side: T.DoubleSide }));
  lines(g, [...polySeg(rv.map((p) => V(p.x, 0.2, p.z - 15))), ...polySeg(rv.map((p) => V(p.x, 0.2, p.z + 15)))], COL.blue, 1.2, 0.7);
  void shape; void rp;
  // 放射大道 + 环路（巴黎式）
  const isRoad = (x, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    for (let k = 0; k < 12; k++) { const d = Math.abs(((a - (k * Math.PI) / 6 + Math.PI * 3) % (Math.PI / 6 * 2)) - Math.PI / 6); void d; }
    const sector = Math.PI / 6, da = Math.abs(((a % sector) + sector) % sector - sector / 2);
    if (r * Math.sin(sector / 2 - da) < 9) return true;
    for (const rr of [140, 300, 480]) if (Math.abs(r - rr) < 8) return true;
    if (Math.abs(z - river(x)) < 22) return true;
    return false;
  };
  // 楼：实例化暗盒
  const N = 1700, inst = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#0e1a24', roughness: 0.9, emissive: '#0a1822', emissiveIntensity: 0.6 }), N);
  const d = new T.Object3D(); let n = 0;
  const lights = [];
  for (let i = 0; n < N && i < N * 4; i++) {
    const r = Math.sqrt(hash(i * 1.7)) * RAD, a = hash(i * 2.9) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - 0, z - 0) < 22 || isRoad(x, z) || Math.hypot(x - 330, z - 170) < 40) continue;
    const w = 14 + hash(i + 3) * 16, h = 14 + hash(i + 4) * 12 * (1 - r / RAD) + (hash(i + 5) > 0.97 ? 40 : 0);
    d.position.set(x, h / 2, z); d.rotation.y = a + (hash(i + 6) - 0.5) * 0.3; d.scale.set(w, h, w * (0.7 + hash(i + 7) * 0.6)); d.updateMatrix(); inst.setMatrixAt(n++, d.matrix);
    if (hash(i + 8) > 0.35) lights.push([x + (hash(i + 9) - 0.5) * w, h + 0.5, z + (hash(i + 10) - 0.5) * w, 2.2, hash(i + 11) > 0.8 ? COL.white : '#ffd58a']);
  }
  inst.count = n; g.add(inst);
  // 路灯：沿大道与环路
  for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; for (let r = 30; r < RAD * 1.2; r += 6) { const s = r > RAD ? 1 - (r - RAD) / (RAD * 0.2) : 1; if (hash(k * 99 + r) > 0.15 * s + 0.85 * (1 - s)) lights.push([Math.cos(a) * r + Math.sin(a) * 6, 1.2, Math.sin(a) * r - Math.cos(a) * 6, 2.4, '#ffcf73']); } }
  for (const rr of [140, 300, 480]) for (let i = 0; i < rr * 0.9; i++) { const a = (i / (rr * 0.9)) * Math.PI * 2; lights.push([Math.cos(a) * rr, 1.2, Math.sin(a) * rr, 2.2, '#ffe3a8']); }
  for (const p of rv) for (const s of [-18, 18]) if (hash(p.x + s) > 0.3) lights.push([p.x, 1, p.z + s, 1.8, COL.cyan]);
  // 远郊稀疏灯
  for (let i = 0; i < 2600; i++) { const r = RAD + hash(i + 2000) ** 0.7 * RAD * 2.2, a = hash(i + 2001) * 7; lights.push([Math.cos(a) * r, 0.5, Math.sin(a) * r, 2.6, hash(i + 2002) > 0.7 ? '#ffe3a8' : '#d89a4a']); }
  const lp = points(g, lights, { max: 5, min: 1.1, opacity: 0.95 });
  // 埃菲尔铁塔（金色线框）
  const E = V(330, 0, 170), eh = 300, ef = [];
  const leg = (s) => Math.pow(1 - s, 2.2) * 62 + 4;
  for (let i = 0; i < 24; i++) { const s0 = i / 24, s1 = (i + 1) / 24, r0 = leg(s0), r1 = leg(s1), y0 = s0 * eh, y1 = s1 * eh; for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { ef.push(E.x + sx * r0, y0, E.z + sz * r0, E.x + sx * r1, y1, E.z + sz * r1); } for (const [ax, az, bx, bz] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) if (i % 3 === 0) ef.push(E.x + ax * r0, y0, E.z + az * r0, E.x + bx * r1, y1, E.z + bz * r1, E.x + ax * r0, y0, E.z + az * r0, E.x + bx * r0, y0, E.z + bz * r0); }
  ef.push(E.x, eh, E.z, E.x, eh + 28, E.z);
  lines(g, ef, COL.gold, 1.6, 0.95);
  points(g, [[E.x, eh + 28, E.z, 9, '#ffffff'], [E.x, eh * 0.38, E.z, 7, COL.gold]], { max: 14, min: 0.6 });
  return { g, lights: lp, ground, inst };
}
function earth(parent) {
  const g = new T.Group(); g.position.copy(EARTHC); parent.add(g);
  const up = V(0, 1, 0);
  const mat = new T.ShaderMaterial({
    uniforms: { uSun: { value: SUN.clone() }, uOpacity: { value: 1 }, uCity: { value: up.clone() } },
    vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vN = normalize(normal); vP = position / ${EARTH_R.toFixed(1)}; vec4 w = modelMatrix * vec4(position,1.0); vW = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun, uCity; uniform float uOpacity; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.03; a*=0.5; } return s; }
      void main(){
        vec3 p = normalize(vP);
        float land = smoothstep(0.5, 0.56, fbm(p * 2.2 + vec3(3.1, 0.7, 1.9)) + 0.12 * smoothstep(0.85, 1.0, dot(p, uCity)));
        float day = smoothstep(-0.1, 0.25, dot(p, uSun));
        vec3 ocean = vec3(0.02, 0.07, 0.16), ground = mix(vec3(0.08,0.16,0.12), vec3(0.25,0.22,0.15), n3(p*14.0));
        vec3 col = mix(ocean, ground, land) * (0.08 + 1.1 * day);
        float cloud = smoothstep(0.55, 0.8, fbm(p * 5.0 + vec3(9.0)));
        col = mix(col, vec3(0.85,0.92,1.0) * (0.06 + day), cloud * 0.55);
        float cities = land * smoothstep(0.62, 0.8, fbm(p * 26.0)) * (1.0 - day);
        cities += smoothstep(0.985, 1.0, dot(p, uCity)) * 1.6 * (1.0 - day * 0.8);
        col += vec3(1.0, 0.72, 0.36) * cities * 1.4;
        float rim = pow(1.0 - max(dot(normalize(vN), vW), 0.0), 3.0);
        col += vec3(0.25, 0.75, 1.0) * rim * (0.25 + 0.75 * smoothstep(-0.3, 0.4, dot(p, uSun)));
        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
  });
  const sphere = mesh(g, new T.SphereGeometry(EARTH_R, 128, 96), mat);
  const atm = mesh(g, new T.SphereGeometry(EARTH_R * 1.035, 96, 64), new T.ShaderMaterial({
    uniforms: { uSun: { value: SUN.clone() }, uOpacity: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uSun; uniform float uOpacity; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); float l = 0.35 + 0.65*smoothstep(-0.4,0.5,dot(vN,uSun)); gl_FragColor = vec4(vec3(0.3,0.75,1.0)*f*l*1.6, f*uOpacity); }`,
    side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }));
  return { g, mat, atmM: atm.material, sphere };
}
function starShell(parent) {
  const g = new T.Group(); parent.add(g);
  const pts = [];
  const band = V(0.2, 0.85, -0.5).normalize();
  for (let i = 0; i < 5200; i++) {
    let v = V(hash(i * 1.1) * 2 - 1, hash(i * 2.3) * 2 - 1, hash(i * 3.7) * 2 - 1);
    if (v.lengthSq() > 1 || v.lengthSq() < 0.01) { v = V(Math.cos(i), Math.sin(i * 1.3), Math.sin(i * 0.7)); }
    v.normalize();
    if (i % 3 === 0) { v.addScaledVector(band, -v.dot(band) * (0.9 + hash(i + 7) * 0.1)).normalize(); }
    const b = hash(i + 11) ** 5;
    pts.push([v.x, v.y, v.z, 1.0 + b * 3.6, b > 0.5 ? (hash(i) > 0.5 ? COL.gold : COL.white) : hash(i + 5) > 0.6 ? '#9fc6ff' : '#dfefff']);
  }
  const p = points(g, pts, { size: 1, max: 6, min: 0.1, fixed: true, opacity: 1 });
  // 最亮的那颗星 = 光点
  const bright = points(g, [[0, 0, 0, 22, '#ffffff'], [0, 0, 0, 52, COL.cyan]], { size: 1, max: 60, min: 0.1, fixed: true });
  return { g, p, bright };
}
function planet(parent) {
  const g = new T.Group(); g.position.copy(PLANET); parent.add(g);
  const mat = new T.ShaderMaterial({
    uniforms: { uSun: { value: V(0.6, 0.5, 0.6).normalize() }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; uniform float uTime; varying vec3 vN; varying vec3 vP; varying vec3 vV;
      float h(float x){ return fract(sin(x*91.7)*43758.5); }
      void main(){
        float lat = normalize(vP).y;
        float b = sin(lat*22.0 + sin(lat*7.0+uTime*0.05)*1.4 + sin(atan(vP.z,vP.x)*3.0 + lat*9.0)*0.25);
        vec3 gold = vec3(0.94,0.77,0.39), cyan = vec3(0.37,0.89,0.94), deep = vec3(0.1,0.22,0.32);
        vec3 col = mix(deep, mix(gold, cyan, smoothstep(-0.2,0.6,sin(lat*9.0+1.0))), 0.5+0.5*b);
        float d = max(dot(vN,uSun),0.0);
        col *= 0.05 + 1.1*d;
        float rim = pow(1.0-max(dot(vN,vV),0.0),2.5);
        col += vec3(0.4,0.8,1.0)*rim*0.5*(0.3+d);
        gl_FragColor = vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mesh(g, new T.SphereGeometry(PLANET_R, 96, 64), mat);
  const rt = ringTex();
  const ringG = new T.RingGeometry(PLANET_R * 1.35, PLANET_R * 2.3, 160, 1);
  const uv = ringG.getAttribute('uv'), pos = ringG.getAttribute('position');
  for (let i = 0; i < uv.count; i++) { const r = Math.hypot(pos.getX(i), pos.getY(i)); uv.setXY(i, (r - PLANET_R * 1.35) / (PLANET_R * 0.95), 0.5); }
  const ring = mesh(g, ringG, new T.MeshBasicMaterial({ map: rt, transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false }));
  ring.rotation.set(-Math.PI / 2 + 0.42, 0.2, 0);
  g.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.25, 0.4, 1).normalize());
  points(g, [[PLANET_R * 3.2, 4, 20, 6, COL.white], [-PLANET_R * 2.6, -10, -40, 4, COL.pale]], { max: 8, min: 0.5 });
  return { g, mat };
}

export function buildCosmos(lv, P) {
  const g = new T.Group(); g.visible = false; lv.add(g);
  P.cos = { g, prot: protein3d(g), cell: cellCloud(g), roof: roof(lv), tower: tower(g), city: city(g), earth: earth(g), stars: starShell(lv), planet: planet(lv) };
  P.cos.roof.g.visible = false; P.cos.stars.g.visible = false; P.cos.planet.g.visible = false;
}

// ================= 每帧 =================
const _v = V(), _w = V();
function setOp(o, k) { if (o.material.uniforms) o.material.uniforms.uOpacity.value = k; o.visible = k > 0.002; }
export function poseCosmos(P, t, { done, now, camera, eye, tele, hz = 30 }) {
  const C = P.cos, L = t == null ? null : levelAt(t);
  const active = L != null && t < TL.release + 0.15;
  C.g.visible = active;
  // ——— 显示器 ———
  let p = done ? 1 : 0, ripple = 0, idle = !done;
  if (t != null && t < TL.release) { p = ease(sm(TL.foldA, TL.foldB, t)); idle = t < TL.foldA; ripple = sm(TL.dotIn, TL.dotIn + 0.9, t); if (t >= TL.foldB) p = 1; }
  const key = `${p.toFixed(3)}|${ripple.toFixed(2)}|${idle}|${Math.floor(now * hz)}`;
  if (key !== P.screen.key) { P.screen.key = key; drawScreen(P.screen.canvas, { p, time: now, ripple, idle }); P.screen.tex.needsUpdate = true; }
  // ——— 光点 ———
  const Dt = P.dot, a = now * 2.1;
  const orbit = _v.copy(Dt.O).addScaledVector(Dt.u, Math.cos(a) * ORBIT.r).addScaledVector(Dt.v, Math.sin(a) * ORBIT.r);
  let vis = 1, scale = 1;
  const pos = Dt.pos;
  if (t != null && t < TL.release + 0.4) {
    const n = V(Math.sin(MON.ry), 0, Math.cos(MON.ry)), scr = V(MON.x, MON.y, MON.z).addScaledVector(n, 0.0);
    if (t < TL.dotGo) pos.copy(orbit);
    else if (t < TL.dotIn) { const u = ease(sm(TL.dotGo, TL.dotIn, t)), mid = orbit.clone().lerp(scr, 0.5).add(V(0, 0.35, 0.3)); const s = 1 - u; pos.copy(orbit).multiplyScalar(s * s).addScaledVector(mid, 2 * s * u).addScaledVector(scr, u * u); scale = 1 - u * 0.6; }
    else if (t < TL.release) { vis = 0; }
    else { pos.copy(orbit); scale = eOut(sm(TL.release, TL.release + 0.4, t)); }
  } else pos.copy(orbit);
  Dt.core.visible = vis > 0; Dt.core.position.copy(pos); Dt.core.scale.setScalar(scale);
  Dt.halo.visible = vis > 0; Dt.halo.position.copy(pos); Dt.halo.material.uniforms.uOpacity.value = 0.7 + 0.3 * Math.sin(now * 5);
  Dt.halo.scale.setScalar(scale);
  Dt.ring.visible = Dt.center.visible = t == null || t < TL.dotGo || t > TL.release;
  // 拖尾
  Dt.hist.unshift(pos.clone()); if (Dt.hist.length > 26) Dt.hist.length = 26;
  const tp = Dt.trail.geometry.getAttribute('position');
  for (let i = 0; i < 26; i++) { const q = Dt.hist[Math.min(i, Dt.hist.length - 1)]; tp.setXYZ(i, q.x, q.y, q.z); }
  tp.needsUpdate = true; Dt.trail.visible = vis > 0;
  // ——— 宇宙层 ———
  const roofK = t == null ? 0 : t < TL.roofCloseA ? ease(sm(TL.roofA, TL.roofB, t)) : 1 - ease(sm(TL.roofCloseA, TL.roofCloseB, t));
  C.roof.g.visible = active;
  C.roof.back.rotation.z = roofK * 2.0; C.roof.front.rotation.z = -roofK * 2.0;
  if (active) {
    const pr = C.prot; pr.g.visible = L < -1.6; pr.g.rotation.y = (t - TL.cut) * 0.12;
    pr.crowd.material.uniforms.uOpacity.value = 0.55 * (1 - sm(-3.0, -2.3, L));
    const ce = C.cell; ce.g.visible = L > -3.7 && L < 0.2;
    setOp(ce.self, sm(-3.7, -3.0, L) * (1 - sm(-0.9, -0.2, L)) * 0.85);
    setOp(ce.rest, sm(-2.9, -2.2, L) * (1 - sm(-0.7, 0.0, L)) * 0.8);
    C.tower.visible = L > 0.6;
    const ci = C.city; ci.g.visible = L > 0.85 && L < 4.6;
    setOp(ci.lights, sm(0.85, 1.6, L) * (1 - sm(3.6, 4.1, L)));
    ci.inst.visible = L < 3.9;
    ci.ground.material.opacity = 1 - sm(3.3, 3.8, L); ci.ground.visible = ci.ground.material.opacity > 0.01;
    const ea = C.earth; ea.g.visible = L > 2.5;
    ea.mat.uniforms.uOpacity.value = sm(2.5, 3.3, L); ea.atmM.uniforms.uOpacity.value = sm(2.9, 3.6, L);
  }
  if (P.drop) P.drop.material.opacity = active ? 0.55 * sm(-2.1, -1.5, L) + 0.05 : 0.55;
  if (P.slide) P.slide.material.opacity = active ? 0.25 * sm(-1.9, -1.2, L) : 0.25;
  // 星空：跟随相机的球壳
  const teleOn = tele && teleView(tele);
  const starK = active ? sm(3.0, 3.8, L) : teleOn ? 1 : 0;
  C.stars.g.visible = starK > 0 && !!camera;
  C.planet.g.visible = !!teleOn;
  C.planet.mat.uniforms.uTime.value = now;
  if (C.stars.g.visible) {
    const lv = P.lv; lv.updateWorldMatrix(true, false);
    _w.copy(camera.position); lv.worldToLocal(_w);
    C.stars.g.position.copy(_w);
    const rad = Math.max(50, (camera.far || 1000) * 0.6);
    C.stars.g.scale.setScalar(rad);
    C.stars.p.material.uniforms.uOpacity.value = starK; C.stars.p.material.uniforms.uTime.value = now;
    // 最亮的星：星空段才出现（= 光点）
    const bk = active ? sm(4.35, 4.8, L) * (t < TL.back + 0.6 ? 1 : 1 - sm(TL.back + 0.6, TL.back + 1.4, t)) : 0;
    C.stars.bright.visible = bk > 0;
    if (bk > 0) {
      // 固定在画面右上方（NDC ≈ 0.28, 0.5）：相机前向 + 上/右偏移，再转回 lv 局部
      const e = camera.matrixWorld.elements, th = Math.tan((camera.fov * Math.PI) / 360);
      const dir = V(-e[8], -e[9], -e[10]).addScaledVector(V(e[4], e[5], e[6]), th * 0.5).addScaledVector(V(e[0], e[1], e[2]), th * camera.aspect * 0.28);
      const q = new T.Quaternion(); lv.getWorldQuaternion(q); dir.applyQuaternion(q.invert()).normalize();
      C.stars.bright.position.copy(dir);
      C.stars.bright.material.uniforms.uOpacity.value = bk * (0.85 + 0.15 * Math.sin(now * 3));
    }
  }
  void eye;
}

// ================= HUD / 光圈 / 白闪（DOM）=================
export function buildHud() {
  const css = document.createElement('style');
  css.textContent = `
  #s801-hud{position:fixed;left:50%;bottom:9vh;transform:translateX(-50%);z-index:6;pointer-events:none;font:500 13px/1.5 ui-monospace,"SF Mono",Menlo,monospace;color:#9edbde;text-align:center;letter-spacing:.08em;opacity:0;transition:opacity .4s;text-shadow:0 0 8px rgba(95,227,240,.6)}
  #s801-hud b{display:block;font-size:22px;font-weight:600;color:#e8f6ff;letter-spacing:.12em}
  #s801-hud i{display:block;margin:8px auto 0;height:2px;background:linear-gradient(90deg,transparent,#5fe3f0,transparent);font-style:normal}
  #s801-iris{position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0}
  #s801-flash{position:fixed;inset:0;z-index:7;pointer-events:none;background:#eaf8ff;opacity:0}`;
  document.head.append(css);
  const hud = document.createElement('div'); hud.id = 's801-hud'; hud.innerHTML = '<b></b><span></span><i></i>';
  const iris = document.createElement('div'); iris.id = 's801-iris';
  const flash = document.createElement('div'); flash.id = 's801-flash';
  document.body.append(hud, iris, flash);
  return { hud, iris, flash, b: hud.querySelector('b'), s: hud.querySelector('span'), i: hud.querySelector('i'), last: '' };
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');
export function poseHud(H, t, tele) {
  if (!H) return;
  let op = 0, title = '', sub = '', bar = 0;
  const L = t == null ? null : levelAt(t);
  if (L != null && t < TL.release) {
    op = (1 - sm(TL.back, TL.back + 0.5, t)) * sm(TL.cut + 0.3, TL.cut + 0.8, t);
    const r = realOf(L), e = Math.floor(r);
    title = nameOf(L); sub = `scale  10${sup(e)} m${L > 4.5 ? '  ·  ~ light-years' : ''}`; bar = 60 + (r - e) * 140;
  } else if (t != null && t >= TL.foldA - 0.2 && t < TL.cut) {
    op = sm(TL.foldA - 0.2, TL.foldA + 0.3, t) * (1 - sm(TL.cut - 0.35, TL.cut, t)); title = t < TL.foldB ? '光点钻进屏幕 · FOLDING' : '折叠完成 · ΔG < 0'; sub = 'protein folding · 1UBQ'; bar = 120;
  } else if (tele && teleView(tele)) {
    op = sm(TELE_T.open[0], TELE_T.open[1] + 0.4, tele.t) * (tele.out == null ? 1 : 1 - sm(0, 0.3, tele.out));
    title = '土星 · SATURN'; sub = 'f/8 · ×180 · 9.5 AU   ·   点击返回'; bar = 160;
  }
  const key = `${op.toFixed(2)}|${title}|${sub}|${bar | 0}`;
  const topPos = t != null && t < TL.cut;
  H.hud.style.bottom = topPos ? 'auto' : ''; H.hud.style.top = topPos ? '4vh' : '';
  if (key !== H.last) { H.last = key; H.hud.style.opacity = op; H.hud.style.transition = 'none'; H.b.textContent = title; H.s.textContent = sub; H.i.style.width = `${bar | 0}px`; }
  // 白闪
  const f = t == null ? 0 : sm(TL.flashA, TL.cut, t) * (1 - sm(TL.cut, TL.flashB, t));
  H.flash.style.opacity = f.toFixed(3);
  // 光圈
  const k = irisOf(tele);
  if (k <= 0.001) H.iris.style.opacity = 0;
  else { const r = (1 - k) * 75; H.iris.style.opacity = 1; H.iris.style.background = `radial-gradient(circle at 50% 50%, transparent ${r}vmax, #000 ${r + 0.6}vmax)`; }
}
export { SCREEN };
