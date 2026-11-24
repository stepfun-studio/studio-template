// 顶楼的"内壳"：走进阁楼后才出现（和楼层的 buildInteriorShell 同理，不投影、不进合批）。
// 剖切模型里斜顶只盖到 zR（前段揭开给镜头看），走进去时把前段的斜顶、平顶、椽子补齐，
// 前山墙开一樘高拱形法式落地门（外挂铁艺栏杆）+ 两侧两扇小拱窗，窗外是 vista.js 的巴黎屋顶。
import * as T from 'three';
import { ATTIC } from './layout.js';
import { C, box, material } from './primitives.js';
import { railing } from './railing.js';

// 开口（阁楼局部 x，以中线为 0）：中间法式门落地，两侧小拱窗
export const ATTIC_OPENINGS = [
  { x: 0, w: 1.8, sill: 0.03, spring: 2.55 },
  { x: -2.75, w: 0.9, sill: 0.55, spring: 2.3 },
  { x: 2.75, w: 0.9, sill: 0.55, spring: 2.3 },
];

export function buildAtticShell() {
  const A = ATTIC, g = new T.Group(), r = new T.Group(); r.position.x = A.cx; g.add(r);
  const t = A.t, [fx, fy] = A.flat, z1 = A.z1, zR = A.zR - 0.01;
  // 与 model.js 斜顶内面同一个材质（缓存命中同一实例），接缝处颜色一致
  const wallM = material(C.white, { userData: { noShadow: true } });
  const beamM = material('#b48d62', { userData: { noShadow: true } });
  const prof = [[fx, fy], A.brk, [A.hw, A.knee]];
  const basis = new T.Matrix4(), Z = new T.Vector3(0, 0, 1);
  const slab = (p, q, th, d, z, m, off, extra = 0) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    let nx = dy / L, ny = -dx / L; if (nx * mx + ny * (my - 1.4) < 0) { nx = -nx; ny = -ny; }
    const o = new T.Mesh(new T.BoxGeometry(L + extra, d, th), m);
    basis.makeBasis(new T.Vector3(-ny, nx, 0), Z, new T.Vector3(nx, ny, 0)); o.quaternion.setFromRotationMatrix(basis);
    o.position.set(mx + nx * off, my + ny * off, z); r.add(o); return o;
  };
  // 前段斜顶 + 平顶
  const D = z1 - zR, zc = (zR + z1) / 2;
  for (const s of [1, -1]) {
    const P = prof.map(([x, y]) => [s * x, y]);
    for (let i = 0; i < P.length - 1; i++) slab(P[i], P[i + 1], t, D, zc, wallM, t / 2, t * 1.2);
  }
  box(r, 0, fy + t / 2, zc, 2 * fx + 0.02, t, D, wallM);
  // 椽子：揭开的前段原本只有矮墙上的立柱，这里补上斜面与平顶那几段；转折处的檩条通到前山墙
  const bw = 0.12, bd = 0.13;
  for (const z of [2.35, z1 - t - 0.07]) {
    for (const s of [1, -1]) { const P = prof.map(([x, y]) => [s * x, y]); for (let i = 0; i < P.length - 1; i++) slab(P[i], P[i + 1], bd, bw, z, beamM, -bd / 2, i === 0 ? 0 : bd); }
    slab([-fx, fy], [fx, fy], bd, bw, z, beamM, -bd / 2);
  }
  for (const s of [1, -1]) for (const [x, y] of [A.flat, A.brk]) box(r, s * (x - bd * 0.6), y - bd * 0.7, zc, bw, bw, D, beamM);
  // 前山墙：与后山墙同一折线轮廓，开三个拱形口
  const gp = [[-A.hw, -0.02], [-A.hw, A.knee], [-A.brk[0], A.brk[1]], [-fx, fy], [fx, fy], [A.brk[0], A.brk[1]], [A.hw, A.knee], [A.hw, -0.02]];
  const gable = new T.Shape(gp.map(([x, y]) => new T.Vector2(x, y)));
  const hole = (o, P = new T.Path()) => { const l = o.x - o.w / 2; P.moveTo(l, o.sill); P.lineTo(l, o.spring); P.absarc(o.x, o.spring, o.w / 2, Math.PI, 0, true); P.lineTo(o.x + o.w / 2, o.sill); P.lineTo(l, o.sill); return P; };
  for (const o of ATTIC_OPENINGS) gable.holes.push(hole(o));
  const gm = new T.Mesh(new T.ExtrudeGeometry(gable, { depth: t, bevelEnabled: false, curveSegments: 32 }), material(C.white));
  gm.position.z = z1 - t; r.add(gm);
  // 玻璃（几乎透明）、窗框、铁艺窗棂
  const glassM = new T.MeshBasicMaterial({ color: '#eef4f4', transparent: true, opacity: 0.07, depthWrite: false, side: T.DoubleSide });
  const trim = material(C.trim), iron = material(C.iron);
  for (const o of ATTIC_OPENINGS) {
    const s = new T.Shape(); hole(o, s);
    const gl = new T.Mesh(new T.ShapeGeometry(s, 24), glassM); gl.position.z = z1 - t / 2; r.add(gl);
    const top = o.spring + o.w / 2, zi = z1 - t - 0.02;
    // 内侧门套：两根竖板 + 半圆拱套
    for (const sx of [-1, 1]) box(r, o.x + sx * (o.w / 2 + 0.05), (o.sill + o.spring) / 2, zi, 0.1, o.spring - o.sill, 0.04, trim);
    const arc = new T.Mesh(new T.TorusGeometry(o.w / 2 + 0.05, 0.05, 6, 32, Math.PI), trim); arc.position.set(o.x, o.spring, zi); r.add(arc);
    // 窗棂：中梃 + 横档 + 拱上的扇形放射条
    const zm = z1 - t / 2 - 0.02;
    box(r, o.x, (o.sill + o.spring) / 2, zm, 0.05, o.spring - o.sill, 0.04, iron);
    const rows = o.sill < 0.1 ? 4 : 2;
    for (let k = 0; k <= rows; k++) box(r, o.x, o.sill + (o.spring - o.sill) * k / rows, zm, o.w, 0.04, 0.04, iron);
    for (const a of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
      const L = o.w / 2, b = box(r, o.x + Math.cos(a) * L / 2, o.spring + Math.sin(a) * L / 2, zm, L, 0.035, 0.035, iron); b.rotation.z = a;
    }
    const ia = new T.Mesh(new T.TorusGeometry(o.w / 2 - 0.02, 0.025, 6, 32, Math.PI), iron); ia.position.set(o.x, o.spring, zm); r.add(ia);
    if (top > fy) console.warn('attic opening above ceiling', o);
  }
  // 法式门外的铁艺栏杆（窗台外侧 8cm）
  const rail = railing(ATTIC_OPENINGS[0].w + 0.2, 0.95); rail.position.set(0, 0.03, z1 + 0.08); r.add(rail);
  // 外侧窗台石
  box(r, 0, 0.0, z1 + 0.12, ATTIC_OPENINGS[0].w + 0.5, 0.06, 0.3, C.stone);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}
