// 601 导演 · 第二～四幕：海边、雪山、城市夜景，以及每幕一对铰在侧墙上的侧翼片
import * as T from 'three';
import { R, V, bx, bxY, cy, rd, plane, mesh, mat, ownStd, ownFlat, flat, paint, sil, ridge, shapeOf, piece, hash } from './director601-kit.js';
import { wires } from './director601-film.js';

const W = 10.0;               // 浪、丘、街这类横贯全台的片：比台宽 10.88 窄，左右摇摆不出墙
const X0 = R.cx - W / 2, X1 = R.cx + W / 2;
const add = (m) => { m.raycast = () => {}; return m; };
const glowM = (color, opacity = 1) => ownFlat({ color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });

// 天幕：整面渐变，从天花里降下来（fly）；三幕深度错开 2 cm，换景交叠时不闪
function backdrop(lv, list, scene, z, draw) {
  const pc = piece(lv, list, 'fly', scene, V(R.cx, R.h, z), { swing: 0.25 });
  plane(pc.inner, R.x1 - R.x0, R.h, ownFlat({ map: paint(64, 512, draw) }), R.cx, R.h / 2, z);
  return pc;
}
const grad = (stops) => (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach(([k, col]) => g.addColorStop(k, col)); c.fillStyle = g; c.fillRect(0, 0, w, h); };

// ================= 海边 =================
export function buildBeach(lv, list, P) {
  const B = (P.beach = {});
  backdrop(lv, list, 1, -3.62, grad([[0, '#f08f6e'], [0.45, '#ffb98d'], [0.7, '#ffd9a8'], [1, '#ffe9c8']]));
  // 落日（fly）：圆盘 + 光环，挂线吊着；落位后慢慢往海平线下沉
  let pc = piece(lv, list, 'fly', 1, V(-3.4, 2.4, -3.5), { swing: 0.8 }); let g = pc.inner;
  B.sun = new T.Group(); g.add(B.sun);
  mesh(B.sun, new T.CircleGeometry(0.6, 48), ownFlat({ map: paint(128, 128, grad([[0, '#ffe08a'], [1, '#ff7a4f']])) }), -3.4, 1.55, -3.5, false);
  B.halo = add(mesh(B.sun, new T.RingGeometry(0.64, 1.05, 48), glowM('#ffc08a', 0.45), -3.4, 1.55, -3.53, false));
  wires(B.sun, [-3.62, -3.18], 2.13, -3.5);
  // 远海（trap）：海平线 y 1.0，太阳倒影
  pc = piece(lv, list, 'trap', 1, V(R.cx, 0, -2.75)); g = pc.inner;
  bxY(g, R.cx, -0.15, 1.0, -2.75, 10.7, 0.05, '#3b7896');
  bxY(g, R.cx, 0.97, 1.0, -2.722, 10.7, 0.004, ownFlat({ color: '#ffd7aa' }));
  [[0.93, 0.9], [0.84, 0.7], [0.75, 0.5], [0.66, 0.3]].forEach(([y, w]) => plane(g, w, 0.022, ownFlat({ color: '#ffcf9c' }), -3.4, y, -2.72));
  // 帆船（trap；子 group 里漂移 + 起伏）
  pc = piece(lv, list, 'trap', 1, V(-0.9, 0, -2.25)); g = pc.inner;
  B.boat = new T.Group(); B.boat.position.set(-0.9, 0.72, -2.25); g.add(B.boat);
  sil(B.boat, [[-0.42, 0], [0.42, 0], [0.58, 0.17], [-0.6, 0.17]], 0.08, '#6b3d2e', 0, 0, -0.04);
  rd(B.boat, [0, 0.17, 0], [0, 1.05, 0], 0.014, '#3a2a22');
  sil(B.boat, [[0.03, 0.22], [0.03, 1.02], [0.5, 0.22]], 0.012, mat('#f4efe4', { side: T.DoubleSide }), 0, 0, 0.01);
  sil(B.boat, [[-0.03, 0.26], [-0.03, 0.9], [-0.36, 0.26]], 0.012, mat('#e9dcc8', { side: T.DoubleSide }), 0, 0, 0.01);
  bxY(B.boat, 0, -0.9, 0, 0, 0.03, 0.03, '#3a2a22').userData.skipBounds = true;   // 船底的"杆"（看起来是被推上来的）
  // 岬角 + 灯塔（trap）：红白条纹，灯会闪，光束扫
  pc = piece(lv, list, 'trap', 1, V(1.7, 0, -2.45)); g = pc.inner;
  // 岬角整体压低 0.4、塔身缩到 5×0.14：锁正面镜头时灯头（≈1.95）要露在垂幔下沿（最低 2.32）以下，光束才看得见
  const dh = -0.4, up = (pts) => pts.map(([x, y]) => [x, y > 0 ? y + dh : y]);
  sil(g, up([[0.15, -0.15], [3.15, -0.15], [3.15, 1.25], [2.65, 1.44], [2.2, 1.5], [1.75, 1.38], [1.35, 1.12], [0.95, 0.96], [0.55, 0.62], [0.15, 0.3]]).map(([x, y]) => [x, Math.max(y, x < 0.3 ? 0.05 : y)]), 0.1, '#6d5646', 0, 0, -2.5);
  sil(g, up([[0.55, 0.62], [0.95, 0.96], [1.35, 1.12], [1.75, 1.38], [2.2, 1.5], [2.65, 1.44], [3.15, 1.25], [3.15, 1.15], [2.6, 1.32], [2.1, 1.36], [1.5, 1.2], [0.9, 0.86]]), 0.02, '#7d8a52', 0, 0, -2.395);
  const lx = 2.2, ly = 1.48 + dh, bh = 0.14, top = ly + 0.08 + 5 * bh;
  for (let i = 0; i < 5; i++) cy(g, lx, ly + 0.08 + i * bh, -2.45, 0.14 - i * 0.008, bh, i % 2 ? '#f2ece0' : '#c8443a', 20, 0.132 - i * 0.008);
  cy(g, lx, top - 0.06, -2.45, 0.16, 0.03, '#2c2a28', 20);
  B.lampM = ownStd({ color: '#fff2c4', emissive: '#ffd77a', emissiveIntensity: 1 });
  cy(g, lx, top + 0.02, -2.45, 0.085, 0.13, B.lampM, 16);
  cy(g, lx, top + 0.14, -2.45, 0.12, 0.1, '#8e2f2a', 16, 0.005);
  B.beam = new T.Group(); B.beam.position.set(lx, top + 0.02, -2.45); g.add(B.beam);
  const bg = new T.CylinderGeometry(0.32, 0.02, 2.4, 20, 1, true); bg.rotateZ(-Math.PI / 2); bg.translate(1.2, 0, 0);
  B.beamM = glowM('#fff1c2', 0.22);
  add(mesh(B.beam, bg, B.beamM, 0, 0, 0, false)).userData.skipBounds = true;
  // 三层浪（trap）：越近越浅、越矮，左右交替摇
  B.waves = [];
  [[-1.75, 0.74, '#3f84a0'], [-0.95, 0.56, '#62a5b8'], [-0.15, 0.4, '#8fc6cf']].forEach(([z, h, col], i) => {
    pc = piece(lv, list, 'trap', 1, V(R.cx, 0, z)); g = pc.inner;
    const f = (x) => h + 0.07 * Math.sin(x * 4.6 + i * 1.7) + 0.03 * Math.sin(x * 9.1 + i);
    sil(g, ridge(X0, X1, -0.15, f, 120), 0.05, col, 0, 0, z - 0.025);
    const foam = [];
    for (let k = 0; k <= 120; k++) { const x = X0 + ((X1 - X0) * k) / 120; foam.push([x, f(x) + 0.004]); }
    for (let k = 120; k >= 0; k--) { const x = X0 + ((X1 - X0) * k) / 120; foam.push([x, f(x) - 0.045]); }
    sil(g, foam, 0.006, flat('#f6f0e2'), 0, 0, z + 0.026);
    B.waves.push(pc);
  });
  // 沙滩（trap）
  pc = piece(lv, list, 'trap', 1, V(R.cx, 0, 1.0)); g = pc.inner;
  sil(g, ridge(X0 - 0.3, X1 + 0.3, -0.15, (x) => 0.26 + 0.06 * Math.sin(x * 1.3) + 0.04 * Math.sin(x * 3.1), 80), 0.06, '#e2c08c', 0, 0, 0.97);
  for (const [x, y] of [[-5.9, 0.2], [-1.3, 0.24], [1.6, 0.18]]) { const s = sil(g, star(0.09), 0.012, '#d8774f', x, y, 1.035); s.rotation.z = x; }
}
function star(r) { const pts = []; for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, k = i % 2 ? r * 0.45 : r; pts.push([Math.cos(a) * k, Math.sin(a) * k]); } return pts; }

// ================= 雪山 =================
const peaks = (pts) => [[pts[0][0], -0.15], ...pts, [pts[pts.length - 1][0], -0.15]];
// 雪顶：每个局部最高点往两边坡上各取 30%，下沿锯齿
function caps(g, pts, z) {
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i], a = pts[i - 1], b = pts[i + 1];
    if (!(py > a[1] && py > b[1])) continue;
    const L = [px + (a[0] - px) * 0.32, py + (a[1] - py) * 0.32], Rr = [px + (b[0] - px) * 0.32, py + (b[1] - py) * 0.32];
    const m1 = [L[0] + (Rr[0] - L[0]) * 0.33, Math.min(L[1], Rr[1]) + 0.07], m2 = [L[0] + (Rr[0] - L[0]) * 0.66, Math.min(L[1], Rr[1]) - 0.03];
    sil(g, [L, [px, py], Rr, m2, m1], 0.012, '#f7f9fb', 0, 0, z);
  }
}
function pine(g, x, z, h, col = '#2f5a4a') {
  bxY(g, x, -0.15, h * 0.2, z, 0.07, 0.07, '#5a4232');
  for (let k = 0; k < 3; k++) {
    const r = h * (0.34 - k * 0.08), y = h * (0.2 + k * 0.24), ch = h * 0.42;
    cy(g, x, y + ch / 2, z, r, ch, col, 10, 0.001);
  }
  cy(g, x, h * 0.86 + h * 0.06, z, h * 0.09, h * 0.14, '#f2f6fa', 10, 0.001);
}
export function buildSnow(lv, list, P) {
  const S = (P.snow = {});
  backdrop(lv, list, 2, -3.6, grad([[0, '#86afdc'], [0.55, '#c3daf0'], [1, '#eef4fa']]));
  const far = [[-7.6, 1.3], [-6.7, 1.9], [-6.2, 1.7], [-5.3, 2.55], [-4.6, 2.0], [-4.0, 2.25], [-3.1, 1.6], [-2.2, 2.75], [-1.4, 2.1], [-0.8, 2.35], [0.1, 1.7], [0.9, 2.45], [1.8, 1.9], [2.5, 2.15], [3.1, 1.6]];
  let pc = piece(lv, list, 'trap', 2, V(R.cx, 0, -3.05)); let g = pc.inner;
  sil(g, peaks(far), 0.06, '#7f9bbd', 0, 0, -3.1); caps(g, far, -3.04);
  const near = [[-7.6, 1.1], [-6.6, 1.9], [-5.9, 1.5], [-5.0, 1.78], [-3.9, 0.8], [-2.6, 0.55], [-1.2, 0.75], [-0.2, 1.5], [0.7, 1.25], [1.6, 1.95], [2.5, 1.4], [3.1, 1.6]];
  pc = piece(lv, list, 'trap', 2, V(R.cx, 0, -2.2)); g = pc.inner;
  sil(g, peaks(near), 0.06, '#5f7fa8', 0, 0, -2.25); caps(g, near, -2.19);
  pc = piece(lv, list, 'trap', 2, V(R.cx, 0, -1.25)); g = pc.inner;
  sil(g, ridge(X0, X1, -0.15, (x) => 0.55 + 0.18 * Math.sin(x * 0.9 + 1) + 0.08 * Math.sin(x * 2.3), 90), 0.05, '#e4ecf5', 0, 0, -1.28);
  pc = piece(lv, list, 'trap', 2, V(R.cx, 0, -0.2)); g = pc.inner;
  [[-6.9, 1.3], [-6.1, 1.7], [-5.2, 1.2], [-3.6, 1.0], [-1.0, 1.1], [0.2, 1.6], [1.2, 1.25], [2.2, 1.8], [2.8, 1.1]].forEach(([x, h], i) => pine(g, x, -0.2 + (i % 2) * 0.12, h));
  pc = piece(lv, list, 'trap', 2, V(R.cx, 0, 1.0)); g = pc.inner;
  sil(g, ridge(X0 - 0.3, X1 + 0.3, -0.15, (x) => 0.22 + 0.1 * Math.sin(x * 1.1) + 0.05 * Math.sin(x * 3), 80), 0.06, '#f4f7fb', 0, 0, 0.97);
  // 纸雪：160 片，确定性下落（冻结任意一刻都一样）
  const N = 160, snow = new T.InstancedMesh(new T.PlaneGeometry(0.06, 0.045), ownFlat({ color: '#ffffff', side: T.DoubleSide }), N);
  snow.frustumCulled = false; snow.raycast = () => {}; snow.visible = false; lv.add(snow);
  S.flakes = snow; S.dummy = new T.Object3D();
}

// ================= 城市夜景 =================
export function buildCity(lv, list, P) {
  const C = (P.city = {});
  backdrop(lv, list, 3, -3.58, (c, w, h) => {
    grad([[0, '#0b132e'], [0.6, '#1f2f62'], [0.85, '#3d3f78'], [1, '#6a5a8a']])(c, w, h);
    c.fillStyle = '#ffffff'; for (let i = 0; i < 70; i++) { c.globalAlpha = 0.4 + 0.6 * hash(i); c.fillRect(hash(i + 7) * w, hash(i + 13) * h * 0.6, 1, hash(i + 3) > 0.85 ? 2 : 1); }
    c.globalAlpha = 1;
  });
  // 新月（fly）
  let pc = piece(lv, list, 'fly', 3, V(0.6, 2.85, -3.5), { swing: 0.9 }); let g = pc.inner;
  const mr = 0.45, cx = -0.2, r2 = Math.hypot(mr * Math.cos(1.25) - cx, mr * Math.sin(1.25)), ph = Math.atan2(mr * Math.sin(1.25), mr * Math.cos(1.25) - cx), moon = [];
  for (let k = 0; k <= 24; k++) { const a = -1.25 + (2.5 * k) / 24; moon.push([mr * Math.cos(a), mr * Math.sin(a)]); }
  for (let k = 0; k <= 24; k++) { const a = ph - (2 * ph * k) / 24; moon.push([cx + r2 * Math.cos(a), r2 * Math.sin(a)]); }
  sil(g, moon, 0.02, flat('#fff2c0'), 0.6, 2.4, -3.5);
  add(mesh(g, new T.CircleGeometry(0.85, 40), glowM('#9fb2ff', 0.18), 0.6, 2.4, -3.52, false)).userData.skipBounds = true;
  wires(g, [0.85], 2.85, -3.49); rd(g, [0.85, 2.85, -3.49], [0.85, 2.6, -3.49], 0.007, '#1d1f20');
  // 远景天际线（trap）+ 窗户（instanced，确定性闪烁）
  C.wins = [];
  const city = (z, list2, col, wc, size) => {
    const pcs = piece(lv, list, 'trap', 3, V(R.cx, 0, z)); const gg = pcs.inner, spots = [];
    for (const [x0, x1, h, ant] of list2) {
      bxY(gg, (x0 + x1) / 2, -0.15, h, z, x1 - x0, 0.12, col);
      if (ant) rd(gg, [(x0 + x1) / 2, h, z], [(x0 + x1) / 2, h + ant, z], 0.012, col);
      for (let y = 0.35; y < h - 0.15; y += size * 2.3) for (let x = x0 + size * 1.4; x < x1 - size; x += size * 1.9) spots.push([x, y]);
    }
    const im = new T.InstancedMesh(new T.PlaneGeometry(size, size * 1.25), ownFlat({ color: '#ffffff' }), spots.length);
    const d = new T.Object3D();
    spots.forEach(([x, y], i) => { d.position.set(x, y, z + 0.062); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, new T.Color(wc)); });
    im.frustumCulled = false; im.raycast = () => {}; im.userData.skipBounds = true; gg.add(im);
    C.wins.push({ im, n: spots.length, wc: new T.Color(wc), seed: z * 31 });
  };
  const far = []; let x = R.x0 + 0.1, i = 0;
  while (x < R.x1 - 0.2) { const w = 0.45 + hash(i) * 0.5, h = 1.0 + hash(i + 9) * 1.4; far.push([x, Math.min(x + w, R.x1 - 0.1), h, hash(i + 5) > 0.75 ? 0.35 : 0]); x += w + 0.04; i++; }
  city(-3.05, far, '#2a3560', '#ffe3a0', 0.06);
  city(-1.8, [[R.x0 + 0.1, -5.7, 2.5, 0], [-5.7, -4.7, 1.9, 0.3], [-4.7, -3.95, 1.3, 0], [0.9, 1.95, 2.2, 0], [1.95, R.x1 - 0.1, 2.7, 0]], '#1b2342', '#ffd890', 0.1);
  // 路灯 ×2（trap）：光晕 + 地上的光池
  C.halos = [];
  for (const lx of [-5.2, 0.9]) {
    pc = piece(lv, list, 'trap', 3, V(lx, 0, -0.25)); g = pc.inner;
    rd(g, [lx, -0.15, -0.25], [lx, 2.15, -0.25], 0.03, '#20252e');
    rd(g, [lx, 2.1, -0.25], [lx + 0.35, 2.12, -0.25], 0.02, '#20252e');
    bx(g, lx + 0.35, 2.06, -0.25, 0.2, 0.08, 0.2, '#20252e');
    bx(g, lx + 0.35, 2.01, -0.25, 0.14, 0.03, 0.14, flat('#ffe6a8'));
    const h = add(mesh(g, new T.CircleGeometry(0.5, 32), glowM('#ffd79a', 0.35), lx + 0.35, 1.98, -0.12, false)); h.userData.skipBounds = true; C.halos.push(h);
    const pool = add(mesh(g, new T.CircleGeometry(0.75, 32), glowM('#ffcf8a', 0.22), lx + 0.35, 0.01, -0.1, false)); pool.rotation.x = -Math.PI / 2; pool.userData.skipBounds = true;
  }
  // 长椅（trap）
  pc = piece(lv, list, 'trap', 3, V(-2.5, 0, -0.4)); g = pc.inner;
  for (const dz of [-0.08, 0, 0.08]) bx(g, -2.5, 0.42, -0.4 + dz, 1.2, 0.03, 0.06, '#7a5236');
  for (const dy of [0.6, 0.72]) bx(g, -2.5, dy, -0.52, 1.2, 0.06, 0.025, '#7a5236');
  for (const dx of [-0.5, 0.5]) { bxY(g, -2.5 + dx, -0.15, 0.42, -0.4, 0.04, 0.24, '#20252e'); bxY(g, -2.5 + dx, 0.42, 0.78, -0.54, 0.04, 0.03, '#20252e'); }
  // 路面 + 路沿 + 人行道（trap）
  pc = piece(lv, list, 'trap', 3, V(R.cx, 0, 1.4)); g = pc.inner;
  bxY(g, R.cx, -0.15, 0.012, 0.65, 10.7, 1.3, '#2b2d33');
  for (let k = 0; k < 9; k++) bx(g, -7.0 + k * 1.2, 0.014, 0.65, 0.5, 0.004, 0.05, flat('#d8d2b8'));
  bxY(g, R.cx, -0.15, 0.13, 1.33, 10.7, 0.06, '#8d8f96');
  bxY(g, R.cx, -0.15, 0.1, 1.65, 10.7, 0.6, '#6d6f78');
  // 红车：从右侧翼后面开进、左侧翼后面开出（一次）
  const car = (C.car = new T.Group()); car.visible = false; lv.add(car);
  const red = '#c8423a';
  bxY(car, 0, 0.12, 0.42, 0, 1.3, 0.6, red);
  bxY(car, 0.08, 0.42, 0.66, 0, 0.72, 0.54, red);
  plane(car, 0.62, 0.18, flat('#9fc0d8'), 0.08, 0.55, 0.276).material.side = T.DoubleSide;
  for (const wx of [-0.42, 0.42]) for (const wz of [-0.31, 0.31]) { const w = cy(car, wx, 0.13, wz, 0.13, 0.08, '#151515', 16); w.rotation.x = Math.PI / 2; }
  for (const wz of [-0.2, 0.2]) bx(car, -0.655, 0.3, wz, 0.02, 0.07, 0.1, flat('#fff6d8'));
  bx(car, 0.655, 0.3, 0, 0.02, 0.06, 0.45, flat('#ff4a3a'));
  const lb = new T.CylinderGeometry(0.42, 0.06, 1.6, 20, 1, true); lb.rotateZ(Math.PI / 2); lb.translate(-0.8 - 0.66, 0, 0);
  add(mesh(car, lb, glowM('#fff1c8', 0.16), 0, 0.3, 0, false));
  C.brickT = paint(256, 256, (c, w, h) => {
    c.fillStyle = '#5e3a33'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { c.fillStyle = ['#9a4e3c', '#8a4434', '#a5583f'][(r * 5 + k + 9) % 3]; c.fillRect(k * 64 + (r % 2) * 32 + 3, r * 32 + 3, 58, 26); }
  }, true);
}

// ================= 侧翼片 =================
// 铰在侧墙上：收起时贴墙（离墙 0.04/0.08/0.12 错开），展开约 81°、朝观众偏一点；右侧镜像
// 铰点 z 1.1：右墙门洞 z 1.4…3.6，收起时片子沿墙往后到 z -0.4，不挡门；红车在 z 0.5 从侧翼后面穿过
export const WING = { z: 1.1, len: 1.5, open: 0.15 };
export function buildWings(lv, P) {
  const L = [];
  const make = (scene, off, leftPts, rightPts, paintL, paintR) => {
    for (const [side, pts, painter] of [[-1, leftPts, paintL], [1, rightPts, paintR]]) {
      const outer = new T.Group(); outer.position.set(side < 0 ? R.x0 + off : R.x1 - off, 0, WING.z); if (side > 0) outer.scale.x = -1; lv.add(outer);
      const g = new T.Group(); outer.add(g);
      sil(g, pts, 0.02, '#b59a72', 0, 0, -0.02);   // 胶合板背片
      painter(g);
      L.push({ scene, outer, g });
    }
  };
  // 海边：左棕榈、右礁石
  make(1, 0.04, [[0, 0], [1.45, 0], [1.45, 0.3], [0, 0.42]], [[0, 0], [1.4, 0], [1.25, 0.6], [0.9, 0.85], [0.55, 1.35], [0.15, 1.55], [0, 1.5]],
    (g) => {
      sil(g, [[0, 0], [1.45, 0], [1.45, 0.3], [0, 0.42]], 0.02, '#e2c08c');
      const trunk = []; for (let k = 0; k <= 10; k++) { const t = k / 10; trunk.push([0.55 + 0.45 * t * t, 0.2 + 1.9 * t]); }
      sil(g, [...trunk.map(([x, y], k) => [x - 0.07 * (1 - k / 14), y]), ...[...trunk].reverse().map(([x, y], k) => [x + 0.07 * (1 - (10 - k) / 14), y])], 0.02, '#8a6a48', 0, 0, 0.004);
      for (let k = 0; k < 7; k++) { const a = -0.6 + k * 0.62, len = 0.75; sil(g, [[0, 0], [Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5 + 0.12], [Math.cos(a) * len, Math.sin(a) * len - 0.1], [Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5 - 0.04]], 0.02, '#3f7a4e', 1.0, 2.12, 0.008); }
    },
    (g) => { sil(g, [[0, 0], [1.4, 0], [1.25, 0.6], [0.9, 0.85], [0.55, 1.35], [0.15, 1.55], [0, 1.5]], 0.02, '#7a6656'); sil(g, [[0.15, 1.55], [0.55, 1.35], [0.9, 0.85], [0.7, 0.9], [0.4, 1.25], [0.1, 1.4]], 0.006, '#9a8472', 0, 0, 0.02); });
  // 雪山：两侧松树
  const tree = [[0, 0], [1.35, 0], [1.35, 0.2], [1.0, 0.2], [1.3, 0.55], [1.05, 0.6], [1.25, 1.0], [0.95, 1.05], [1.1, 1.5], [0.8, 1.55], [0.75, 2.3], [0.55, 1.6], [0.25, 1.55], [0.4, 1.1], [0.1, 1.05], [0.3, 0.6], [0, 0.55]];
  const pineWing = (g) => { sil(g, tree, 0.02, '#2b5244'); sil(g, [[0.75, 2.3], [0.62, 1.95], [0.7, 2.0], [0.82, 1.92], [0.88, 2.0]], 0.006, '#f2f6fa', 0, 0, 0.02); sil(g, [[0, 0], [1.35, 0], [1.35, 0.26], [0.7, 0.34], [0, 0.24]], 0.006, '#f4f7fb', 0, 0, 0.02); };
  make(2, 0.08, tree, tree, pineWing, pineWing);
  // 城市：砖墙，顶边是破口
  const wall = [[0, 0], [1.5, 0], [1.5, 1.6], [1.35, 1.75], [1.2, 1.55], [1.0, 1.9], [0.8, 1.8], [0.55, 2.2], [0.3, 2.05], [0, 2.4]];
  const brick = (g) => { sil(g, wall, 0.02, ownStd({ map: P.city.brickT, roughness: 0.9 })); };
  make(3, 0.12, wall, wall, brick, brick);
  return L;
}
