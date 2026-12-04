// 801 科学家：分子之后是宇宙（科学可视化 · 黑底 · 发光点云 / 线框 / 数据标注）
// 静态层：网格地面、粉笔公式墙、星图墙、书桌 + 显微镜 + 显示器、悬浮 DNA、望远镜、标注
// 动态层（lv，不合批、不进碰撞体）：DNA 自转 / 拖动惯性、光点轨道、望远镜视野、公式星座、共创一镜到底（science801-cosmos.js）
import * as T from 'three';
import { box } from './primitives.js';
import * as K from './science801-kit.js';
import { R, DESK, SCOPE, STAGE_Y, SAMPLE, MON, DNA, TELE, TELE_DIR, ORBIT, STOOL, COL, V, dark, glow, additive, mesh, rodBetween, lines, edgesOf, polySeg, points, label, lineMats, VIEW_H, sm, ease, eOut, clamp01, lerp, hash, store } from './science801-kit.js';
import * as A from './science801-art.js';
import { buildCosmos, poseCosmos, camAt, envAt, TL, buildHud, poseHud, teleCam, TELE_T } from './science801-cosmos.js';

// ——— 房间壳：地面、墙（静态、合批）———
function shell(p) {
  const pl = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; p.add(o); return o; };
  const FW = R.x1 - R.x0, FD = R.zf - R.zb;
  const ft = A.floorTex();
  pl(FW, FD, new T.MeshStandardMaterial({ map: ft, roughness: 0.8, emissive: '#ffffff', emissiveMap: ft, emissiveIntensity: 0.55 }), (R.x0 + R.x1) / 2, 0.003, (R.zb + R.zf) / 2, 0, -Math.PI / 2);
  const st = A.starChartTex();
  pl(FD, R.h, new T.MeshBasicMaterial({ map: st, toneMapped: false }), R.x0 + 0.006, R.h / 2, (R.zb + R.zf) / 2, Math.PI / 2);
  const solid = 1.4 - R.zb, sp = A.spectrumTex(solid, R.h);
  pl(solid, R.h, new T.MeshBasicMaterial({ map: sp, toneMapped: false }), R.x1 - 0.006, R.h / 2, R.zb + solid / 2, -Math.PI / 2);
  pl(2.2, 0.8, new T.MeshBasicMaterial({ color: '#070d14' }), R.x1 - 0.006, 2.8, 2.5, -Math.PI / 2);
  // 踢脚：盖住原来的浅色踢脚（宽 >6，碰撞提取跳过）
  box(p, R.cx, 0.1, R.zb + 0.085, FW - 0.02, 0.2, 0.17, '#0a1219');
  const edge = box(p, R.cx, 0.201, R.zb + 0.17, FW - 0.02, 0.006, 0.006, '#000'); edge.material = glow(COL.cyan);
}
// ——— 碰撞代理（不可见）———
function colliders(p) {
  const hid = (x0, z0, x1, z1, h) => { const m = box(p, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, '#000'); m.visible = false; };
  hid(DESK.x - DESK.w / 2, DESK.z - DESK.d / 2, DESK.x + DESK.w / 2, DESK.z + DESK.d / 2, 0.9);
  hid(STOOL.x - 0.2, STOOL.z - 0.2, STOOL.x + 0.2, STOOL.z + 0.2, 0.6);
  hid(DNA.x - 0.48, DNA.z - 0.48, DNA.x + 0.48, DNA.z + 0.48, 1.2);
  hid(TELE.x - 0.5, TELE.z - 0.5, TELE.x + 0.5, TELE.z + 0.5, 1.5);
}

// ——— 家具：暗色填充 + 发光边线 ———
function furniture(lv, P) {
  const edged = [], M = dark(COL.panel), M2 = dark('#132634');
  const B = (par, x, y, z, w, h, d, m = M, e = true) => { const o = mesh(par, new T.BoxGeometry(w, h, d), m, x, y, z); o.castShadow = true; if (e) edged.push(o); return o; };
  const C = (par, x, y, z, rt, rb, h, m = M, e = true, seg = 24) => { const o = mesh(par, new T.CylinderGeometry(rt, rb, h, seg), m, x, y, z); o.castShadow = true; if (e) edged.push(o); return o; };
  // 书桌
  const { x, z, w, d, top } = DESK;
  B(lv, x, top - 0.025, z, w, 0.05, d);
  for (const dx of [-w / 2 + 0.06, w / 2 - 0.06]) for (const dz of [-d / 2 + 0.06, d / 2 - 0.06]) B(lv, x + dx, (top - 0.05) / 2, z + dz, 0.05, top - 0.05, 0.05, M2);
  B(lv, x, 0.16, z, w - 0.12, 0.03, 0.04, M2);
  // 凳子
  C(lv, STOOL.x, 0.5, STOOL.z, 0.19, 0.19, 0.05);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; rodBetween(lv, V(STOOL.x + Math.cos(a) * 0.1, 0.48, STOOL.z + Math.sin(a) * 0.1), V(STOOL.x + Math.cos(a) * 0.2, 0, STOOL.z + Math.sin(a) * 0.2), 0.014, M2); }
  // 显微镜
  const s = new T.Group(); s.position.set(SCOPE.x, top, SCOPE.z); lv.add(s); P.scope = s;
  const W = dark('#dfe9ee', 0.04);
  B(s, 0, 0.0225, 0.01, 0.3, 0.045, 0.36);
  B(s, 0, 0.225, -0.13, 0.07, 0.36, 0.07, W);
  rodBetween(s, V(0, 0.38, -0.13), V(0, 0.43, -0.05), 0.028, W);
  B(s, 0, 0.2015, 0.03, 0.22, 0.022, 0.2);
  for (const sx of [-0.05, 0.05]) B(s, sx, 0.2185, 0.03, 0.02, 0.004, 0.05, W, false);
  P.slide = mesh(s, new T.BoxGeometry(0.15, 0.004, 0.05), additive(COL.pale, 0.25), 0, STAGE_Y - 0.002, 0.03);
  const drop = mesh(s, new T.SphereGeometry(0.012, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), additive(COL.cyan, 0.55), 0, STAGE_Y, 0.03); drop.scale.y = 0.35; P.drop = drop;
  C(s, 0, 0.17, 0.03, 0.03, 0.03, 0.03);
  mesh(s, new T.CylinderGeometry(0.024, 0.024, 0.012, 20), glow(COL.white), 0, 0.051, 0.03);
  mesh(s, new T.CylinderGeometry(0.004, 0.02, 0.15, 20, 1, true), additive(COL.cyan, 0.12), 0, 0.13, 0.03);
  const turret = C(s, 0, 0.33, 0.03, 0.045, 0.05, 0.026); turret.rotation.x = 0.1;
  C(s, 0, 0.287, 0.03, 0.011, 0.013, 0.07, W);
  for (const sx of [-1, 1]) { const o = C(s, sx * 0.03, 0.296, 0.012, 0.009, 0.011, 0.055, W); o.rotation.z = sx * 0.45; }
  B(s, 0, 0.39, 0.0, 0.08, 0.07, 0.12);
  for (const sx of [-1, 1]) { rodBetween(s, V(sx * 0.018, 0.41, 0.03), V(sx * 0.026, 0.5, 0.12), 0.012, M2); const cup = mesh(s, new T.CylinderGeometry(0.016, 0.016, 0.022, 16), glow(COL.dim), sx * 0.027, 0.508, 0.128); cup.rotation.x = 0.85; }
  for (const sx of [-1, 1]) { const k = C(s, sx * 0.055, 0.16, -0.13, 0.032, 0.032, 0.022); k.rotation.z = Math.PI / 2; }
  // 显示器（屏幕画布在 cosmos / update 里实时重画）
  const m = new T.Group(); m.position.set(MON.x, 0, MON.z); m.rotation.y = MON.ry; lv.add(m); P.mon = m;
  B(m, 0, top + 0.01, -0.06, 0.34, 0.02, 0.22, M2);
  B(m, 0, top + 0.17, -0.085, 0.05, 0.3, 0.05, M2);
  B(m, 0, MON.y, -0.03, MON.w + 0.06, MON.h + 0.06, 0.05);
  const can = K.canvas(A.SCREEN.w, A.SCREEN.h), stex = K.tex(can);
  const screen = mesh(m, new T.PlaneGeometry(MON.w, MON.h), new T.MeshBasicMaterial({ map: stex, toneMapped: false }), 0, MON.y, -0.004);
  P.screen = { mesh: screen, canvas: can, tex: stex, key: '' };
  // 桌上的烧瓶（发光溶液）
  [[-4.95, -3.3, COL.cyan, 0.13], [-4.78, -3.0, COL.gold, 0.1], [-5.02, -2.82, COL.blue, 0.085]].forEach(([fx, fz, c, hgt]) => {
    const pts = [[0, 0], [hgt * 0.42, 0], [hgt * 0.45, hgt * 0.1], [hgt * 0.15, hgt * 0.7], [hgt * 0.12, hgt * 1.1], [hgt * 0.13, hgt * 1.16]].map(([a, b]) => new T.Vector2(a, b));
    const f = mesh(lv, new T.LatheGeometry(pts, 28), additive(COL.pale, 0.16, T.DoubleSide), fx, top, fz); f.renderOrder = 3;
    const liq = pts.slice(0, 3).concat([new T.Vector2(hgt * 0.32, hgt * 0.35), new T.Vector2(0, hgt * 0.35)]);
    mesh(lv, new T.LatheGeometry(liq, 28), additive(c, 0.6), fx, top + 0.002, fz);
    const ring = polySeg(Array.from({ length: 29 }, (_, i) => V(fx + Math.cos(i / 28 * 7) * hgt * 0.45, top + hgt * 0.1, fz + Math.sin(i / 28 * 7) * hgt * 0.45)));
    lines(lv, ring, c, 1.2, 0.8);
  });
  // 望远镜（三脚架 + 赤道仪 + 镜筒）
  const Pv = V(TELE.x, TELE.pivotY, TELE.z), td = TELE_DIR;
  const tg = new T.Group(); lv.add(tg); P.tele = tg;
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1.2; rodBetween(tg, V(Pv.x, Pv.y - 0.14, Pv.z), V(Pv.x + Math.cos(a) * 0.55, 0, Pv.z + Math.sin(a) * 0.55), 0.016, W); }
  rodBetween(tg, V(Pv.x, Pv.y - 0.14, Pv.z), V(Pv.x, 0.5, Pv.z), 0.02, W);
  const tray = mesh(tg, new T.CylinderGeometry(0.2, 0.2, 0.012, 3), M2, Pv.x, 0.52, Pv.z); edged.push(tray);
  B(tg, Pv.x, Pv.y - 0.06, Pv.z, 0.14, 0.12, 0.14);
  const tube = (a, b, r, mat = W, e = true) => { const o = rodBetween(tg, a, b, r, mat, 28); o.castShadow = true; if (e) edged.push(o); return o; };
  const at = (k) => Pv.clone().addScaledVector(td, k);
  const side = V(0, 1, 0).cross(td).normalize();
  tube(at(-0.36), at(0.88), 0.075, dark('#e6eef2', 0.05));
  tube(at(0.7), at(1.06), 0.09, M);
  tube(at(-0.36), at(-0.47), 0.032, M2);
  tube(at(-0.47), at(-0.55), 0.019, M2);
  tube(at(-0.05).addScaledVector(side, 0.11), at(0.35).addScaledVector(side, 0.11), 0.018, M2);
  for (const k of [0.0, 0.45]) { const ringM = mesh(tg, new T.TorusGeometry(0.083, 0.008, 8, 32), M2); ringM.position.copy(at(k)); ringM.quaternion.setFromUnitVectors(V(0, 0, 1), td); }
  const lens = mesh(tg, new T.CircleGeometry(0.085, 32), additive(COL.cyan, 0.35)); lens.position.copy(at(1.061)); lens.quaternion.setFromUnitVectors(V(0, 0, 1), td);
  P.eyepiece = at(-0.55);
  // 视线：从物镜射向天花的一道虚线
  const ray = []; for (let k = 1.1; k < 2.3; k += 0.12) { const a = at(k), b = at(k + 0.06); ray.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  lines(lv, ray, COL.gold, 1.2, 0.5);
  // 点选代理（不可见材质：照样能被射线打到；lv 不进碰撞体）
  const proxy = (geo, pos, q) => { const o = mesh(lv, geo, new T.MeshBasicMaterial({ visible: false })); o.position.copy(pos); if (q) o.quaternion.copy(q); return o; };
  P.teleHit = proxy(new T.CylinderGeometry(0.2, 0.2, 1.7, 8), at(0.25), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), TELE_DIR));
  P.teleHit2 = proxy(new T.CylinderGeometry(0.5, 0.5, 1.3, 8), V(TELE.x, 0.65, TELE.z));
  P.monHit = proxy(new T.BoxGeometry(MON.w + 0.1, MON.h + 0.1, 0.12), V(MON.x, MON.y, MON.z));
  P.monHit.rotation.y = MON.ry;
  P.scopeHit = proxy(new T.BoxGeometry(0.36, 0.55, 0.45), V(SCOPE.x, DESK.top + 0.27, SCOPE.z));
  // 合成一条发光描边
  P.edges = lines(lv, edgesOf(edged, lv), COL.cyan, 1.3, 0.85);
}

// ——— 粉笔公式墙（可点：发光层 + 9 个符号飞出组成星座）———
function chalkWall(lv, P) {
  const { base, glow: gt, marks } = A.boardTextures(), FW = R.x1 - R.x0;
  const wall = mesh(lv, new T.PlaneGeometry(FW, R.h), new T.MeshBasicMaterial({ map: base, toneMapped: false }), (R.x0 + R.x1) / 2, R.h / 2, R.zb + 0.008);
  const gl = mesh(lv, new T.PlaneGeometry(FW, R.h), new T.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), (R.x0 + R.x1) / 2, R.h / 2, R.zb + 0.012);
  gl.visible = false; gl.raycast = () => {};
  // 星座：9 个符号贴片 + 连线
  const SHAPE = [[-1.9, 0.12], [-1.2, 0.46], [-0.52, 0.24], [0, 0.62], [0.56, 0.3], [1.16, 0.52], [1.84, 0.06], [0.08, -0.22], [-0.16, -0.62]];
  const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [2, 7], [4, 7], [7, 8]];
  const stars = A.SYMBOLS.map((ch, i) => {
    const mk = marks[ch] || { x: 900 + i * 150, y: 300 };
    const [wx, wy] = A.boardToRoom(mk.x, mk.y);
    const t = K.paint(128, 128, (g, w, h) => { g.shadowColor = '#5fe3f0'; g.shadowBlur = 18; g.fillStyle = '#e8f6ff'; g.font = `600 84px "Chalkboard SE","STIX Two Math",serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, w / 2, h / 2 + 4); g.fillText(ch, w / 2, h / 2 + 4); });
    const sp = mesh(lv, new T.PlaneGeometry(0.3, 0.3), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    sp.visible = false; sp.raycast = () => {}; sp.renderOrder = 6;
    return { sp, from: V(wx, wy, R.zb + 0.03), to: V(R.cx + 0.1 + SHAPE[i][0], 2.45 + SHAPE[i][1], 0.35 - Math.abs(SHAPE[i][0]) * 0.12) };
  });
  const link = lines(lv, [0, 0, 0, 0, 0, 0], COL.cyan, 1.6, 0.9); link.visible = false;
  const dots = points(lv, stars.map((s) => [s.to.x, s.to.y, s.to.z, 0.09, COL.white]), { max: 26, min: 0.5 }); dots.visible = false;
  P.board = { wall, glow: gl, stars, link, links: LINKS, dots, t: null };
}

// ——— DNA 双螺旋（悬浮自转，可拖）———
function dna(lv, P) {
  const g = new T.Group(); g.position.set(DNA.x, 0, DNA.z); lv.add(g);
  const spin = new T.Group(); g.add(spin);
  const n = DNA.bp, H = DNA.y1 - DNA.y0, A_ = [], B_ = [], pts = [], pairs = [];
  for (let i = 0; i < n; i++) {
    const y = DNA.y0 + 0.08 + (i * (H - 0.16)) / (n - 1), a = (i * Math.PI * 2) / 10;
    const pa = V(Math.cos(a) * DNA.r, y, Math.sin(a) * DNA.r), pb = V(Math.cos(a + 2.4) * DNA.r, y, Math.sin(a + 2.4) * DNA.r);
    A_.push(pa); B_.push(pb);
    const gc = hash(i * 1.9) > 0.5;
    pairs.push([pa, pb, gc]);
    pts.push([pa.x, pa.y, pa.z, 0.07, COL.cyan], [pb.x, pb.y, pb.z, 0.07, COL.blue]);
  }
  const strand = (arr, c) => mesh(spin, new T.TubeGeometry(new T.CatmullRomCurve3(arr), n * 6, 0.02, 8), glow(c));
  strand(A_, COL.cyan); strand(B_, '#6f9dff');
  // 碱基对：两半不同颜色（A-T 青 / 蓝，G-C 金 / 白）
  const rungA = [], rungB = [];
  for (const [pa, pb, gc] of pairs) { const mid = pa.clone().lerp(pb, 0.5); (gc ? rungA : rungB).push(pa.x, pa.y, pa.z, mid.x, mid.y, mid.z); (gc ? rungB : rungA).push(mid.x, mid.y, mid.z, pb.x, pb.y, pb.z); pts.push([mid.x, mid.y, mid.z, 0.03, gc ? COL.gold : COL.white]); }
  lines(spin, rungA, COL.gold, 2.2, 0.9); lines(spin, rungB, COL.white, 2.2, 0.75);
  points(spin, pts, { max: 14, min: 0.6 });
  // 周围的数据尘埃
  const dust = []; for (let i = 0; i < 420; i++) { const a = hash(i) * 7, r = 0.2 + hash(i + 1) * 0.5, y = DNA.y0 - 0.1 + hash(i + 2) * (H + 0.3); dust.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.012 + hash(i + 3) * 0.02, hash(i + 4) > 0.85 ? COL.gold : COL.pale]); }
  P.dust = points(spin, dust, { max: 5, min: 0.4, opacity: 0.7 });
  // 全息投影台
  const base = mesh(g, new T.CylinderGeometry(0.42, 0.46, 0.12, 48), dark(COL.panel), 0, 0.06, 0); base.castShadow = true;
  mesh(g, new T.CircleGeometry(0.3, 48), additive(COL.cyan, 0.6), 0, 0.122, 0).rotation.x = -Math.PI / 2;
  const cone = mesh(g, new T.CylinderGeometry(0.5, 0.3, DNA.y0 + 0.3 - 0.12, 48, 1, true), additive(COL.cyan, 0.05, T.DoubleSide), 0, (DNA.y0 + 0.3 + 0.12) / 2, 0); cone.renderOrder = 2;
  const ring = (r, y) => polySeg(Array.from({ length: 49 }, (_, i) => V(Math.cos(i / 48 * Math.PI * 2) * r, y, Math.sin(i / 48 * Math.PI * 2) * r)));
  lines(g, [...ring(0.46, 0.0), ...ring(0.42, 0.12), ...ring(0.3, 0.123)], COL.cyan, 1.4, 0.9);
  P.scan = lines(g, ring(0.5, 0), COL.cyan, 1.2, 0.6);
  P.dna = { g, spin, angle: 0, vel: 0.35, drag: null };
  const hit = mesh(lv, new T.CylinderGeometry(0.55, 0.55, H + 0.2, 12), new T.MeshBasicMaterial({ visible: false }), DNA.x, (DNA.y0 + DNA.y1) / 2, DNA.z);
  P.dnaHit = hit;
}

// ——— 光点：绕自己的小轨道转，拖一条尾巴 ———
const ORBIT_N = V(0.35, 1, 0.25).normalize();
function particle(lv, P) {
  const O = V(ORBIT.x, ORBIT.y, ORBIT.z), u = V(1, 0, 0).cross(ORBIT_N).normalize(), v = ORBIT_N.clone().cross(u);
  const ringPts = Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * Math.PI * 2; return O.clone().addScaledVector(u, Math.cos(a) * ORBIT.r).addScaledVector(v, Math.sin(a) * ORBIT.r); });
  const ring = lines(lv, polySeg(ringPts), COL.pale, 1.1, 0.55);
  const core = mesh(lv, new T.SphereGeometry(0.022, 16, 12), glow('#ffffff'));
  const halo = points(lv, [[0, 0, 0, 0.32, COL.cyan], [0, 0, 0, 0.12, '#ffffff']], { max: 90, min: 0.3 });
  const center = points(lv, [[O.x, O.y, O.z, 0.035, COL.gold]], { max: 10, min: 0.3 });
  const TN = 26, tg = new T.BufferGeometry(), tp = new Float32Array(TN * 3), ts = new Float32Array(TN), tc = new Float32Array(TN * 3);
  for (let i = 0; i < TN; i++) { ts[i] = 0.05 * (1 - i / TN); tc.set([0.6, 0.95, 1], i * 3); }
  tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('aSize', new T.BufferAttribute(ts, 1)); tg.setAttribute('aColor', new T.BufferAttribute(tc, 3));
  const trail = new T.Points(tg, K.pointsMat({ max: 14, min: 0.3, opacity: 0.8 })); trail.frustumCulled = false; trail.raycast = () => {}; lv.add(trail);
  P.dot = { O, u, v, ring, core, halo, center, trail, hist: [], pos: V() };
  P.dotHit = mesh(lv, new T.SphereGeometry(0.22, 8, 6), new T.MeshBasicMaterial({ visible: false }), O.x, O.y, O.z);
}
export function orbitPos(P, now, out = V()) { const D = P.dot, a = now * 2.1; return out.copy(D.O).addScaledVector(D.u, Math.cos(a) * ORBIT.r).addScaledVector(D.v, Math.sin(a) * ORBIT.r); }

// ——— 标注 ———
function labels(lv) {
  const L = [];
  const lead = (a, b) => L.push(a.x, a.y, a.z, b.x, b.y, b.z);
  label(lv, ['DNA · B-form', 'Ø 2.0 nm · 10.5 bp/turn'], DNA.x + 0.62, 2.62, DNA.z + 0.05, 0.17); lead(V(DNA.x + 0.38, 2.45, DNA.z), V(DNA.x + 0.6, 2.56, DNA.z + 0.05));
  label(lv, ['×400', 'sample · 1UBQ'], SCOPE.x - 0.08, 1.52, SCOPE.z + 0.25, 0.12); lead(V(SCOPE.x, DESK.top + 0.36, SCOPE.z + 0.04), V(SCOPE.x - 0.02, 1.47, SCOPE.z + 0.25));
  label(lv, ['f/8 · 102 mm', 'refractor'], TELE.x - 0.25, 2.72, TELE.z - 0.15, 0.14); lead(V(TELE.x - 0.35, 2.15, TELE.z - 0.3), V(TELE.x - 0.25, 2.66, TELE.z - 0.15));
  label(lv, ['801 · LAB', 'micro ↔ macro'], -6.9, 0.03, 3.0, 0.22).rotation.x = -Math.PI / 2;
  lines(lv, L, COL.pale, 1, 0.6);
}

// ================= 模块 =================
const eye = V(), _v = V(), _q = new T.Quaternion();
export const science801 = {
  done: store.get('apt-801') === '1', t: null, frozen: false, room: null, built: false, parts: null, now: 0,
  tele: null,
  build(p) {
    const P = (this.parts = {});
    shell(p);
    colliders(p);
    const lv = new T.Group(); lv.userData.noBatch = lv.userData.noCollide = true; p.add(lv); P.lv = lv;
    furniture(lv, P);
    chalkWall(lv, P);
    dna(lv, P);
    particle(lv, P);
    labels(lv);
    buildCosmos(lv, P);
    this.built = true;
  },
  attach(room) { if (!this.built) return; this.room = room; this.hud = buildHud(); this.pose(null); },
  play(delay = 0) { this.t = -delay; this.frozen = false; this.tele = null; },
  freeze(t) { this.t = t; this.frozen = true; },
  reset(done) { this.t = null; this.frozen = false; this.done = done; this.tele = null; if (done) store.set('apt-801', '1'); this.pose(null); },
  finish() { this.tele = null; if (this.t != null) this.reset(true); else this.pose(null); },
  get playing() { return this.t != null && !this.frozen; },
  update(dt, now, { active, solo, camera, pr } = {}) {
    if (!this.room) return;
    this.now = now;
    for (const m of lineMats) m.resolution.set(innerWidth, innerHeight);
    VIEW_H.value = innerHeight * (pr || Math.min(devicePixelRatio, 1.75));
    if (this.playing) {
      this.t += dt;
      if (this.t >= TL.done && !this.done) { this.done = true; store.set('apt-801', '1'); }
      if (this.t >= TL.end) this.t = null;
    }
    if (this.tele && !this.tele.frozen) { this.tele.t += dt; if (this.tele.out != null) this.tele.out += dt; if (this.tele.out == null && this.tele.t > TELE_T.auto) this.tele.out = 0; if (this.tele.out != null && this.tele.out >= TELE_T.outEnd) this.tele = null; }
    if (!active) { poseHud(this.hud, null, null); return; }
    const P = this.parts;
    // DNA：拖动时跟手；松手后带惯性，慢慢回到自转速度
    const D = P.dna;
    if (!D.drag) { D.vel = lerp(D.vel, 0.35, 1 - Math.exp(-dt * 0.9)); D.angle += D.vel * dt; }
    D.spin.rotation.y = D.angle;
    P.scan.position.y = DNA.y0 + 0.12 + ((now * 0.45) % 1) * (DNA.y1 - DNA.y0);
    P.scan.material.opacity = 0.6 * Math.sin(((now * 0.45) % 1) * Math.PI);
    // 公式星座
    this.stepBoard(dt);
    if (camera) { P.lv.updateWorldMatrix(true, false); eye.copy(camera.position); P.lv.worldToLocal(eye); }
    this.solo = solo; this.pose(this.t, camera);
  },
  pose(t, camera) {
    const P = this.parts; if (!P) return;
    const tt = t != null && t < 0 ? 0 : t;
    poseCosmos(P, tt, { done: this.done, now: this.now, camera, eye, tele: this.tele, hz: this.solo ? 30 : 10 });
    poseHud(this.hud, tt, this.tele);
  },
  // ——— 镜头：共创时间线优先，其次望远镜 ———
  cam(aspect, mobile) {
    if (this.t != null) return camAt(this.t, aspect, mobile);
    if (this.tele) return teleCam(this.tele, this.parts, aspect, mobile);
    return null;
  },
  // 宇宙段 / 望远镜视野：main 用来改 near/far、背景色、地面
  env() { return envAt(this.t, this.tele); },
  // ——— 点选 ———
  pick(ray) {
    if (this.playing) return null;
    const P = this.parts;
    if (this.tele) { if (this.tele.t > TELE_T.open[1] && this.tele.out == null) this.tele.out = 0; return 'tele'; }
    const hits = ray.intersectObjects([P.teleHit, P.teleHit2, P.monHit, P.scopeHit, P.dotHit, P.board.wall, P.dnaHit], false);
    const h = hits[0]; if (!h) return null;
    const o = h.object;
    if (o === P.teleHit || o === P.teleHit2) { this.tele = { t: 0, out: null }; return 'tele'; }
    if (o === P.monHit || o === P.dotHit || o === P.scopeHit) return 'replay';
    if (o === P.board.wall) { if (P.board.t == null) P.board.t = 0; return 'board'; }
    return null;
  },
  // ——— DNA 拖动 ———
  dragStart(ray, x) {
    if (this.playing || this.tele) return false;
    const P = this.parts, h = ray.intersectObject(P.dnaHit, false)[0];
    if (!h) return false;
    const others = ray.intersectObjects([P.teleHit, P.monHit, P.scopeHit], false)[0];
    if (others && others.distance < h.distance) return false;
    P.dna.drag = { x, last: x, time: performance.now(), vel: 0 };
    return true;
  },
  dragMove(x) {
    const D = this.parts.dna, g = D.drag; if (!g) return;
    const now = performance.now(), dx = x - g.last, dtm = Math.max(1, now - g.time) / 1000;
    const k = 0.012; D.angle += dx * k;
    g.vel = lerp(g.vel, (dx * k) / dtm, 0.5); g.last = x; g.time = now;
  },
  dragEnd() {
    const D = this.parts.dna, g = D.drag; if (!g) return;
    D.vel = performance.now() - g.time > 120 ? 0.35 : T.MathUtils.clamp(g.vel, -14, 14);
    D.drag = null;
  },
  stepBoard(dt) {
    const B = this.parts.board;
    if (B.t == null) return;
    B.t += dt;
    const t = B.t;
    const glowK = sm(0, 0.6, t) * (1 - sm(7.0, 8.0, t));
    B.glow.visible = glowK > 0; B.glow.material.opacity = glowK;
    const pos = [];
    B.stars.forEach((s, i) => {
      const t0 = 0.45 + i * 0.12, u = ease(sm(t0, t0 + 1.4, t)), back = ease(sm(6.0 + i * 0.06, 7.3 + i * 0.06, t)), k = u * (1 - back);
      s.sp.visible = k > 0.001 && t < 7.6;
      const lift = Math.sin(k * Math.PI) * 0.5;
      s.sp.position.lerpVectors(s.from, s.to, k); s.sp.position.y += lift * 0.4; s.sp.position.z += lift * 0.6;
      const tw = 1 + 0.12 * Math.sin(this.now * 4 + i * 1.3) * sm(1.8, 2.4, t);
      s.sp.scale.setScalar((0.7 + 0.5 * k) * tw);
      s.cur = s.sp.position;
    });
    // 连线：符号就位后一根根画出来
    for (let j = 0; j < B.links.length; j++) {
      const [a, b] = B.links[j], u = ease(sm(1.9 + j * 0.08, 2.4 + j * 0.08, t)) * (1 - sm(5.8, 6.2, t));
      if (u <= 0) continue;
      const pa = B.stars[a].cur, pb = B.stars[b].cur, e = pa.clone().lerp(pb, u);
      pos.push(pa.x, pa.y, pa.z, e.x, e.y, e.z);
    }
    B.link.visible = pos.length > 0; if (pos.length) B.link.geometry.setPositions(pos);
    B.dots.visible = t > 1.9 && t < 6.2; B.dots.material.uniforms.uOpacity.value = sm(1.9, 2.3, t) * (1 - sm(5.8, 6.2, t));
    if (t > 8.1) { B.t = null; B.glow.visible = false; B.link.visible = false; B.dots.visible = false; B.stars.forEach((s) => (s.sp.visible = false)); }
  },
  billboard(camera) {
    const B = this.parts.board; if (B.t == null || !camera) return;
    camera.getWorldQuaternion(_q); this.parts.lv.updateWorldMatrix(true, false);
    const inv = new T.Quaternion(); this.parts.lv.getWorldQuaternion(inv).invert();
    B.stars.forEach((s) => s.sp.quaternion.copy(inv).multiply(_q));
  },
};
void _v; void eOut; void clamp01; void SAMPLE;
