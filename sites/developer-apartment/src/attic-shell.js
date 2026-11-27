// The attic interior closure appears only from inside. Static finishes / joinery
// are batched by material; the complete shell switches visibility as one group.
// 剖切模型里斜顶只盖到 zR（前段揭开给镜头看），走进去时把前段的斜顶、平顶、椽子补齐，
// 前山墙开一樘高拱形法式落地门（外挂铁艺栏杆）+ 两侧两扇小拱窗，窗外是 vista.js 的巴黎屋顶。
import * as T from 'three';
import { ATTIC } from './layout.js';
import { C, box } from './primitives.js';
import { railing } from './railing.js';
import { addArchedWindow } from './window-detail.js';
import { batch } from './batch.js';
import { loftFinishes } from './loft-finishes.js';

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
  const finish=loftFinishes(),wallM=finish.ceiling,beamM=finish.beam;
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
  const gm = new T.Mesh(new T.ExtrudeGeometry(gable, { depth: t, bevelEnabled: false, curveSegments: 96 }), finish.wallpaper);
  gm.position.z = z1 - t; r.add(gm);
  for(const o of ATTIC_OPENINGS)addArchedWindow(r,{...o,z:z1-t,depth:t,facing:-1});
  // 法式门外的铁艺栏杆（窗台外侧 8cm）
  const rail = railing(ATTIC_OPENINGS[0].w + 0.2, 0.95); rail.position.set(0, 0.03, z1 + 0.08); r.add(rail);
  // 外侧窗台石
  box(r, 0, 0.0, z1 + 0.12, ATTIC_OPENINGS[0].w + 0.5, 0.06, 0.3, C.stone);
  batch(g);
  return g;
}
