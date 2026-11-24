// 601 导演 · 台口：台柱、横楣、垂幔（valance）、脚灯、大幕
import * as T from 'three';
import { box, material } from './primitives.js';
import { R, V, ownFlat } from './director601-kit.js';

// 台口尺寸（房间局部，米）
// 台柱 0.44 宽 × 0.3 深 × 3.2 高，前后 z 3.0…3.3；横楣 y 2.62…3.2；垂幔挂在横楣前 z≈3.33，最低处 2.32
// 大幕挂在台柱后 z≈2.84（褶深 ±0.12 不碰横楣后脸 3.0），顶 3.1 藏在横楣后；脚灯在台唇 z≈3.55，高 0.07（低于碰撞下限 0.12，可以跨过）
export const PROS = { z0: 3.0, z1: 3.3, pw: 0.44, head: 2.62, cz: 2.84, top: 3.1, lip: 3.55 };
const GOLD = '#d2a85e', OX = '#5b2a26', VELVET = '#8e1f24';

export function buildPros(p) {
  const { z0, z1, pw, head } = PROS, zc = (z0 + z1) / 2, d = z1 - z0;
  for (const [x0, x1] of [[R.x0, R.x0 + pw], [R.x1 - pw, R.x1]]) {
    const cx = (x0 + x1) / 2, w = x1 - x0;
    box(p, cx, head / 2, zc, w, head, d, OX);
    box(p, cx, 0.07, zc + 0.01, w + 0.08, 0.14, d + 0.08, OX);                 // 柱础
    box(p, cx, 0.15, zc + 0.01, w + 0.06, 0.025, d + 0.06, GOLD);
    box(p, cx, head - 0.06, zc + 0.01, w + 0.08, 0.12, d + 0.08, OX);          // 柱头
    box(p, cx, head - 0.13, zc + 0.01, w + 0.06, 0.025, d + 0.06, GOLD);
    for (const dx of [-0.13, 0.13]) box(p, cx + dx, head / 2, z1 + 0.006, 0.025, head - 0.5, 0.012, GOLD);   // 正面两道金色饰条
  }
  box(p, R.cx, (head + R.h) / 2, zc, R.x1 - R.x0, R.h - head, d, OX);         // 横楣
  box(p, R.cx, head + 0.012, z1 + 0.004, R.x1 - R.x0 - 0.9, 0.024, 0.02, GOLD);
  valance(p);
  // 脚灯罩（静态，合批）；发光条在 live 组里，颜色跟着聚光走
  for (let i = 0; i < 11; i++) box(p, -7.0 + i * 0.95, 0.035, PROS.lip, 0.34, 0.07, 0.14, '#2a2220');
}

// 垂幔：红色扇形挤出 + 沿弧走的金色 tube + 接缝处的流苏坠
function valance(p) {
  const n = 7, W = R.x1 - R.x0, top = 3.18, j = PROS.head, dip = 0.3, z = PROS.z1 + 0.005, depth = 0.06;
  const s = new T.Shape(), edge = [];
  for (let k = 0; k <= n * 16; k++) {
    const u = k / (n * 16), x = R.x0 + u * W, f = (u * n) % 1;
    edge.push([x, j - dip * Math.sin(Math.PI * (k === n * 16 ? 0 : f))]);
  }
  s.moveTo(R.x0, top); s.lineTo(R.x1, top);
  for (let k = edge.length - 1; k >= 0; k--) s.lineTo(edge[k][0], edge[k][1]);
  s.closePath();
  const v = new T.Mesh(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }), material(VELVET, { roughness: 0.95 }));
  v.position.z = z; v.castShadow = v.receiveShadow = true; p.add(v);
  // 金边：沿扇形下沿，略离开布面
  const pts = edge.map(([x, y]) => V(x, y + 0.012, z + depth + 0.012));
  const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), n * 32, 0.02, 6, false), material(GOLD, { roughness: 0.45, metalness: 0.4 }));
  tube.castShadow = true; p.add(tube);
  for (let k = 1; k < n; k++) {
    const x = R.x0 + (k * W) / n;
    box(p, x, j - 0.08, z + depth + 0.02, 0.05, 0.16, 0.05, GOLD);
    box(p, x, j - 0.2, z + depth + 0.02, 0.08, 0.1, 0.08, GOLD);
  }
}

export function footGlow(lv) {
  const m = ownFlat({ color: '#ffe6bf' }), list = [];
  for (let i = 0; i < 11; i++) {
    const o = new T.Mesh(new T.BoxGeometry(0.28, 0.02, 0.03), m);
    o.position.set(-7.0 + i * 0.95, 0.075, PROS.lip - 0.055); o.raycast = () => {}; lv.add(o); list.push(o);
  }
  return { m, list };
}

// ——— 大幕：72 列 × 19 行网格 ———
// 拉起 = 整体上移 + 向顶部线性压缩；褶深随拉起从 0.05 加深到 0.12；全拉起时下摆中心 ≈2.65、两边 ≈2.76（都高于横楣底 2.62）
const NX = 72, NY = 19, CX0 = R.x0 + 0.1, CX1 = R.x1 - 0.1, FOLDS = 26;
export function buildCurtain(lv) {
  const pos = new Float32Array(NX * NY * 3), uv = new Float32Array(NX * NY * 2), idx = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; uv[k * 2] = i / (NX - 1); uv[k * 2 + 1] = j / (NY - 1); }
  // 第 0 行面片是金色流苏，其余是红色天鹅绒（索引按行升序，分两组）
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; idx.push(a, b, d, a, d, c); }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const row = (NX - 1) * 6;
  geo.addGroup(0, row, 1); geo.addGroup(row, idx.length - row, 0);
  const red = new T.MeshStandardMaterial({ color: VELVET, roughness: 0.96, side: T.DoubleSide, emissive: '#3a0608', emissiveIntensity: 0.25 });
  const fringe = new T.MeshStandardMaterial({ color: '#d4a24c', roughness: 0.55, metalness: 0.35, side: T.DoubleSide });
  const m = new T.Mesh(geo, [red, fringe]); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.curtain = true;
  lv.add(m);
  const C = { m, geo, lift: -1, bounce: -1 };
  curtainPose(C, 0, 0);
  return C;
}
export function curtainPose(C, lift, bounce) {
  if (Math.abs(lift - C.lift) < 1e-4 && Math.abs(bounce - C.bounce) < 1e-4) return;
  C.lift = lift; C.bounce = bounce;
  const a = C.geo.attributes.position.array, top = PROS.top, k = 0.855;
  const depth = 0.05 + 0.07 * lift;
  for (let j = 0; j < NY; j++) {
    const v = j / (NY - 1);
    for (let i = 0; i < NX; i++) {
      const u = i / (NX - 1), n = j * NX + i, e = Math.abs(u - 0.5) * 2;
      let y = v * top;
      y = top - (top - y) * (1 - lift * k) + lift * 0.11 * e * e * (1 - v);   // 拉起：压向顶部，两边多收一点
      y += bounce * (1 - v);                                                    // 落下后的回弹（下摆最明显）
      const fold = Math.sin(u * Math.PI * 2 * FOLDS) * depth * (0.55 + 0.45 * (1 - v * 0.6));
      a[n * 3] = CX0 + u * (CX1 - CX0) + Math.sin(u * Math.PI * 2 * FOLDS * 2) * 0.012 * lift;
      a[n * 3 + 1] = y;
      a[n * 3 + 2] = PROS.cz + fold;
    }
  }
  C.geo.attributes.position.needsUpdate = true;
  C.geo.computeVertexNormals();
  C.geo.computeBoundingSphere(); C.geo.computeBoundingBox();
}
