// 101 作家 · 动态层：共创时间线（笔尖 → 续写 → 飞字 → 春天）、镜头、书本交互、门缝字符、汉字块浮起
import * as T from 'three';
import * as A from './writer101-art.js';
import { R, DESK, WIN, MSP, PEN, RUGP, GAP, READ, PUDDLE, INKC, clamp01, sm, ease, eOut, eIn, backOut, lerp } from './writer101-kit.js';

// ——— 时间线（秒）———
// 笔尖从门缝溜出来（房间取景里看得见）→ 镜头推到桌上 50° 俯视 → 续写后半句 → 笔搁下
// → 14 个字离纸飞起、镜头拉回正面 → 字落地变成花 / 燕 / 风 → 窗景一层层滑进窗框 → 盖「春」→ 镜头放开
export const TL = {
  penOut: 0.0, penArc: 0.35, penLand: 1.45, camIn: 0.9, camInEnd: 1.8,
  write: 1.9, perChar: 0.36, penRest: 5.0, penRestEnd: 5.5,
  lift: 5.4, liftStep: 0.1, liftDur: 0.5, fly: 6.1, flyStep: 0.09, flyDur: 1.35,
  camOut: 5.7, camOutEnd: 7.5,
  win: 8.5, winStep: 0.34, winDur: 0.75, tree: 9.2, row: 9.9, seal: 11.0,
  release: 12.3, releaseEnd: 13.6, end: 13.8,
};
TL.writeEnd = TL.write + TL.perChar * 8;
// 14 个飞走的字：花 F × 7 · 燕 S × 4 · 风 W × 3
const ROLE = 'FSFWFSFSFWFSWF';
const FLY_CHARS = [...A.LINE1, ...[...A.LINE2].filter((c) => c !== '。')];
// 花长在地上那张大稿纸的格子里
const FLOWER_CELLS = [[1, 4], [3, 1], [4, 4], [6, 2], [7, 5], [9, 1], [10, 4]];
// 燕子绕飞的椭圆（中心、半径、高度、相位、速度）
const SWALLOWS = [
  { cx: -2.0, cz: -1.6, rx: 2.6, rz: 0.9, y: 2.45, ph: 0.0, sp: 0.55 },
  { cx: -2.6, cz: -1.2, rx: 3.2, rz: 1.1, y: 2.75, ph: 2.1, sp: 0.47 },
  { cx: -0.8, cz: -1.9, rx: 1.9, rz: 0.7, y: 2.2, ph: 4.0, sp: 0.62 },
  { cx: -3.8, cz: -0.9, rx: 2.2, rz: 1.0, y: 2.6, ph: 5.2, sp: 0.5 },
];
// 风：在房间上半部从左往右漂（循环）
const WINDS = [{ y: 2.35, z: -1.4, x0: -6.8, sp: 0.42, ph: 0.1 }, { y: 1.95, z: 0.2, x0: -7.0, sp: 0.36, ph: 0.45 }, { y: 2.75, z: 1.0, x0: -6.6, sp: 0.5, ph: 0.75 }];
const WIND_X1 = 2.4;
const WIN_LAYERS = ['sky', 'far', 'near', 'willow', 'peach', 'grass'];
const WIN_FROM = { sky: [0, -0.12], far: [0, -1], near: [0, -1], willow: [1, 0], peach: [-1, 0], grass: [0, -1] };
const BOOK = { out: 0.45, fly: 1.25, open: 1.8, drip: 3.9, close: 4.4, back: 5.4, push: 5.85 };
const PUDDLE_MAX = 1.0;

const V = (x, y, z) => new T.Vector3(x, y, z);
const bez = (a, c, b, u, out) => out.set(
  (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c.x + u * u * b.x,
  (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c.y + u * u * b.y,
  (1 - u) * (1 - u) * a.z + 2 * (1 - u) * u * c.z + u * u * b.z);
const cutMat = (map) => new T.MeshStandardMaterial({ map, roughness: 1, alphaTest: 0.5, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.14 });
const cutDepth = (map) => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: 0.5 });
const sprite = (map, s, o = {}) => { const m = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, ...o })); m.scale.setScalar(s); m.raycast = () => {}; return m; };

// ——— 搭建动态件 ———
export function buildActors(P) {
  const lv = P.lv;
  // 稿纸格子 → 房间坐标
  P.ms.mesh.updateMatrix();
  const msPoint = (col, row, out = V(0, 0, 0)) => { const [u, v] = A.cellUV(col, row); return out.set((u - 0.5) * MSP.w, (v - 0.5) * MSP.h, 0).applyMatrix4(P.ms.mesh.matrix); };
  const bCells = A.CELLS.filter((c) => c.kind === 'b' || c.kind === 'stop').map((c) => msPoint(c.col, c.row));
  const flyCells = A.CELLS.filter((c) => c.kind === 'a' || c.kind === 'b').map((c) => msPoint(c.col, c.row));
  P.bCells = bCells;

  // —— 钢笔：笔尖在原点朝下（-y），笔杆沿 +y ——
  const pen = new T.Group(); lv.add(pen); P.pen = pen;
  const inkM = new T.MeshStandardMaterial({ color: '#2f3a30', roughness: 0.45, metalness: 0.2 });
  const gold = new T.MeshStandardMaterial({ color: '#c8b27a', roughness: 0.35, metalness: 0.6, emissive: '#5a4a20', emissiveIntensity: 0.2 });
  const add = (g, m, y, rz = 0) => { const o = new T.Mesh(g, m); o.position.y = y; o.rotation.z = rz; o.castShadow = true; pen.add(o); return o; };
  add(new T.ConeGeometry(0.008, 0.026, 12), gold, 0.013, Math.PI);
  add(new T.CylinderGeometry(0.0085, 0.0078, 0.02, 12), gold, 0.034);
  add(new T.CylinderGeometry(0.0095, 0.0095, 0.13, 14), inkM, 0.109);
  add(new T.CylinderGeometry(0.0095, 0.007, 0.018, 14), inkM, 0.183);
  add(new T.BoxGeometry(0.003, 0.05, 0.004), gold, 0.15).position.z = 0.011;
  P.penGlow = sprite(A.glowTex('190,255,200'), 0.16, { blending: T.AdditiveBlending, opacity: 0 }); pen.add(P.penGlow);
  P.penHit = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.22, 8), new T.MeshBasicMaterial({ visible: false })); P.penHit.position.y = 0.1; pen.add(P.penHit);
  const q = (x, y, z, order = 'XYZ') => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, order));
  P.qWrite = q(-0.38, 0.25, -0.5, 'YXZ');
  P.qLie = q(0, PEN.ry, -Math.PI / 2);
  P.qFly = q(0.3, 0, -1.05);
  P.penRestPos = V(PEN.x, DESK.top + 0.0095, PEN.z);
  P.penGapPos = V(GAP.x + 0.12, 0.012, GAP.z);
  P.penGapOut = V(GAP.x - 0.35, 0.03, GAP.z - 0.05);

  // —— 飞字（sprite）——
  P.flyers = FLY_CHARS.map((ch, i) => {
    const s = sprite(A.glyphSprite(ch), 0.13); s.visible = false; s.renderOrder = 12; lv.add(s);
    return { s, from: flyCells[i], role: ROLE[i], to: V(0, 0, 0), ctrl: V(0, 0, 0) };
  });

  // —— 花：长在地上大稿纸的格子里 ——
  const rug = new T.Object3D(); rug.position.set(RUGP.x, 0.007, RUGP.z); rug.rotation.set(-Math.PI / 2, 0, RUGP.rot); rug.updateMatrix();
  P.flowers = FLOWER_CELLS.map(([c, r], i) => {
    const [u, v] = A.rugCell(c, r), p = V((u - 0.5) * RUGP.w, (0.5 - v) * RUGP.d, 0).applyMatrix4(rug.matrix);
    const map = A.flowerTex(i % 3), h = 0.6 + A.hash(i + 30) * 0.18, w = h * (256 / 384);
    const g = new T.Group(); g.position.copy(p); g.rotation.y = (A.hash(i + 31) - 0.5) * 0.5; lv.add(g);
    const m = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), cutMat(map)); m.castShadow = true; m.customDepthMaterial = cutDepth(map); g.add(m);
    g.visible = false;
    return { g, p, h };
  });
  // —— 燕子：身体 + 一对翅膀（翅根在身体中线）——
  const bodyMap = A.swallowBody(), wingMap = A.swallowWing();
  P.swallows = SWALLOWS.map((S) => {
    const g = new T.Group(); lv.add(g);
    const body = new T.Mesh(new T.PlaneGeometry(0.36, 0.18), new T.MeshBasicMaterial({ map: bodyMap, transparent: true, alphaTest: 0.3, side: T.DoubleSide })); g.add(body);
    const wings = [1, -1].map((sgn) => {
      const pivot = new T.Group(); pivot.position.set(0.03, 0.01, 0); g.add(pivot);
      const w = new T.Mesh(new T.PlaneGeometry(0.3, 0.11).translate(0.15, 0, 0), new T.MeshBasicMaterial({ map: wingMap, transparent: true, alphaTest: 0.3, side: T.DoubleSide }));
      w.rotation.set(Math.PI / 2, 0, -Math.PI / 2 * sgn); pivot.add(w); pivot.userData.sgn = sgn; return pivot;
    });
    g.visible = false;
    return { g, wings, S };
  });
  // —— 风：墨线卷云 ——
  P.winds = WINDS.map((W, i) => {
    const m = new T.Mesh(new T.PlaneGeometry(1.25, 0.49), new T.MeshBasicMaterial({ map: A.windTex(i), transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0 }));
    m.renderOrder = 6; m.visible = false; lv.add(m); return { m, W };
  });

  // —— 门缝：一道绿光 + 漏进来的字符 ——
  const gap = new T.Mesh(new T.PlaneGeometry(GAP.len, 0.022), new T.MeshBasicMaterial({ color: '#7dffa0', transparent: true, opacity: 0.85 }));
  gap.rotation.y = -Math.PI / 2; gap.position.set(GAP.x, 0.011, GAP.z); lv.add(gap); P.gap = gap;
  const spill = new T.Mesh(new T.PlaneGeometry(0.7, GAP.len + 0.3), new T.MeshBasicMaterial({ map: A.glowTex('120,255,160'), transparent: true, depthWrite: false, opacity: 0.35, blending: T.AdditiveBlending }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(GAP.x - 0.25, 0.009, GAP.z); spill.scale.x = 1; lv.add(spill); P.spill = spill;
  P.codes = [...'{}<>/;=01()'].map((ch) => { const s = sprite(A.codeChar(ch), 0.075, { opacity: 0 }); s.visible = false; lv.add(s); return s; });

  // —— 书本交互：读书时的副本 + 墨洼 ——
  P.read = buildReadBook(lv);
  const pud = new T.Mesh(new T.PlaneGeometry(0.9, 0.9), new T.MeshBasicMaterial({ map: A.inkPuddle(), transparent: true, depthWrite: false, opacity: 0.9 }));
  pud.rotation.x = -Math.PI / 2; pud.position.set(PUDDLE.x, 0.01, PUDDLE.z); pud.scale.setScalar(0.001); pud.visible = false; lv.add(pud); P.puddle = pud;
  P.drips = Array.from({ length: 7 }, (_, i) => { const s = sprite(A.glyphSprite('春风又绿江南岸'[i]), 0.07); s.visible = false; lv.add(s); return s; });
  P.inkLevel = 0;
  P.v = V(0, 0, 0); P.v2 = V(0, 0, 0); P.q = new T.Quaternion();
}

// 翻开的书：后半（封底 + 内页）+ 铰在书脊上的前半（封面 + 内页）
function buildReadBook(lv) {
  const g = new T.Group(); g.visible = false; lv.add(g);
  const page = A.pageTex();
  const backHalf = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#e9e2cc', roughness: 1 })); g.add(backHalf);
  const backPage = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ map: page, roughness: 1, emissive: '#ffffff', emissiveMap: page, emissiveIntensity: 0.2 })); g.add(backPage);
  const hinge = new T.Group(); g.add(hinge);
  const cover = new T.MeshStandardMaterial({ roughness: 1 }), plain = new T.MeshStandardMaterial({ color: '#e9e2cc', roughness: 1 });
  const frontHalf = new T.Mesh(new T.BoxGeometry(1, 1, 1), [plain, plain, plain, plain, cover, plain]); hinge.add(frontHalf);
  const frontPage = new T.Mesh(new T.PlaneGeometry(1, 1), backPage.material); frontPage.rotation.y = Math.PI; hinge.add(frontPage);
  for (const o of [backHalf, frontHalf]) o.castShadow = true;
  return { g, hinge, backHalf, backPage, frontHalf, frontPage, cover, covers: new Map(), book: null, t: 0 };
}
function shapeReadBook(RB, b) {
  const d = b.d, h = b.h, w = Math.max(b.w, 0.03);
  RB.backHalf.scale.set(d, h, w / 2); RB.backHalf.position.set(d / 2, 0, -w / 4);
  RB.backPage.scale.set(d * 0.94, h * 0.94, 1); RB.backPage.position.set(d / 2, 0, 0.001);
  RB.frontHalf.scale.set(d, h, w / 2); RB.frontHalf.position.set(d / 2, 0, w / 4);
  RB.frontPage.scale.set(d * 0.94, h * 0.94, 1); RB.frontPage.position.set(d / 2, 0, -0.001);
  if (!RB.covers.has(b.i)) RB.covers.set(b.i, A.coverTex(b.cell));
  RB.cover.map = RB.covers.get(b.i); RB.cover.needsUpdate = true;
}
// 合并网格里把某本书塌缩 / 复原
function collapseBook(books, b, on) {
  const pos = books.mesh.geometry.getAttribute('position'), orig = books.mesh.userData.orig, o = b.i * 72;
  for (let k = 0; k < 72; k++) pos.array[o + k] = on ? orig[o + (k % 3)] : orig[o + k];
  pos.needsUpdate = true;
}

// ——— 每帧摆位 ———
// t：null = 静止（done 决定是空白待写还是春天已来）· 数值 = 时间线
export function poseActors(P, t, done, now) {
  const run = t != null, T0 = run ? t : done ? 99 : -1, idle = !run && !done;
  // —— 稿纸 ——
  const written = run ? clamp01((T0 - TL.write) / (TL.perChar * 8)) * 8 : done ? 8 : 0;
  const lift = P.flyers.map((_, i) => (run ? sm(TL.lift + i * TL.liftStep, TL.lift + i * TL.liftStep + TL.liftDur, T0) : done ? 1 : 0));
  P.ms.draw(written, lift);
  posePen(P, T0, run, done);
  poseFlyers(P, T0, now);
  // —— 窗景层 ——
  WIN_LAYERS.forEach((k, i) => {
    const m = P.win.layers[i], a = TL.win + i * TL.winStep, u = sm(a, a + TL.winDur, T0);
    m.visible = u > 0;
    if (!m.visible) return;
    const e = k === 'sky' ? eOut(u) : backOut(u), [fx, fy] = WIN_FROM[k];
    m.material.map.offset.set(fx * (1 - e), fy * (1 - e));
    m.material.opacity = k === 'sky' ? u : 1;
  });
  // 印章：重重一按（先大后小，落定时微微一弹）
  const su = sm(TL.seal, TL.seal + 0.22, T0), seal = P.win.seal;
  seal.visible = su > 0; seal.material.opacity = clamp01(su * 2);
  seal.scale.setScalar(su >= 1 ? 1 + 0.06 * Math.sin((T0 - TL.seal - 0.22) * 22) * Math.exp(-(T0 - TL.seal - 0.22) * 9) : lerp(2.2, 1, eIn(su)));
  // 台侧的树、台口地排：春天版淡入
  const tu = sm(TL.tree, TL.tree + 1.0, T0), ru = sm(TL.row, TL.row + 1.0, T0);
  P.tree.spring.visible = tu > 0; P.tree.spring.material.opacity = tu; P.tree.blank.visible = tu < 1;
  P.row.spring.visible = ru > 0; P.row.spring.material.opacity = ru; P.row.blank.visible = ru < 1;
  // 门缝：待写时亮、春天来了就暗下去（笔已经出来了）
  const gapOn = idle ? 1 : run ? 1 - sm(TL.penArc, TL.penLand, T0) * 0.7 : 0.3;
  P.gap.material.opacity = 0.85 * gapOn; P.spill.material.opacity = 0.35 * gapOn;
  P.codes.forEach((s, i) => {
    const c = (now * 0.32 + i / P.codes.length) % 1, on = gapOn > 0.5;
    s.visible = on;
    if (!on) return;
    s.position.set(GAP.x - 0.05 - c * 0.9, 0.04 + c * 0.55 + Math.sin(c * 9 + i) * 0.04, GAP.z - GAP.len / 2 + A.hash(i + 60) * GAP.len);
    s.material.opacity = Math.sin(c * Math.PI) * 0.9 * gapOn;
  });
}

function posePen(P, T0, run, done) {
  const pen = P.pen, v = P.v;
  let glow = 0;
  pen.visible = run ? true : done;
  if (!run) { pen.position.copy(P.penRestPos); pen.quaternion.copy(P.qLie); P.penGlow.material.opacity = 0; return; }
  if (T0 < TL.penArc) {                       // 从门缝下面滑出来
    const u = eOut(sm(TL.penOut, TL.penArc, T0));
    pen.position.lerpVectors(P.penGapPos, P.penGapOut, u); glow = u;
    pen.quaternion.setFromEuler(new T.Euler(0, Math.PI, -Math.PI / 2));
  } else if (T0 < TL.penLand) {               // 弧线飞到稿纸上
    const u = ease(sm(TL.penArc, TL.penLand, T0)), first = P.bCells[0];
    bez(P.penGapOut, V((P.penGapOut.x + first.x) / 2, 1.9, (P.penGapOut.z + first.z) / 2 + 0.4), V(first.x, first.y + 0.05, first.z), u, pen.position);
    pen.quaternion.setFromEuler(new T.Euler(0, Math.PI, -Math.PI / 2)).slerp(P.qFly, sm(0, 0.35, u)).slerp(P.qWrite, sm(0.6, 1, u));
    glow = 1 - sm(0.7, 1, u) * 0.6;
  } else if (T0 < TL.writeEnd + 0.05) {       // 续写：一格一格
    const w = clamp01((T0 - TL.write) / (TL.perChar * 8)) * 8, k = Math.min(7, Math.floor(w)), u = w - k;
    const a = P.bCells[k], b = P.bCells[Math.min(7, k + 1)];
    const cell = (A.MS.cell / A.MS.w) * MSP.w;
    if (T0 < TL.write) { pen.position.set(a.x, a.y + 0.05 * (1 - sm(TL.penLand, TL.write, T0)) + 0.004, a.z); }
    else {
      const m = sm(0.82, 1, u), s = u * Math.PI * 5;
      v.set(Math.sin(s) * cell * 0.28, 0, Math.cos(s * 0.6) * cell * 0.3 - cell * 0.15);
      pen.position.lerpVectors(a, b, k < 7 ? m : 0).add(v.multiplyScalar(1 - m));
      pen.position.y = a.y + 0.002 + (m > 0 && m < 1 ? 0.012 * Math.sin(m * Math.PI) : 0) + 0.004 * Math.abs(Math.sin(s));
    }
    pen.quaternion.copy(P.qWrite);
    glow = 0.35;
  } else {                                    // 搁笔
    const u = ease(sm(TL.penRest, TL.penRestEnd, T0)), last = P.bCells[7];
    if (u <= 0) { pen.position.set(last.x, last.y + 0.004 + 0.03 * sm(TL.writeEnd, TL.penRest, T0), last.z); pen.quaternion.copy(P.qWrite); }
    else {
      bez(V(last.x, last.y + 0.034, last.z), V((last.x + P.penRestPos.x) / 2, last.y + 0.12, (last.z + P.penRestPos.z) / 2), P.penRestPos, u, pen.position);
      pen.quaternion.copy(P.qWrite).slerp(P.qLie, u);
    }
    glow = 0.35 * (1 - u);
  }
  P.penGlow.material.opacity = glow;
}

function flyTarget(P, f, i, now, out) {
  const k = ROLE.slice(0, i).split(f.role).length - 1;   // 这个字是同类里的第几个
  if (f.role === 'F') { const fl = P.flowers[k]; return out.set(fl.p.x, fl.p.y + fl.h * 0.6, fl.p.z); }
  if (f.role === 'S') { const S = SWALLOWS[k], a = S.ph + now * S.sp; return out.set(S.cx + Math.cos(a) * S.rx, S.y, S.cz + Math.sin(a) * S.rz); }
  const W = WINDS[k]; return out.set(lerp(W.x0, WIND_X1, windP(W, now)), W.y, W.z);
}
const windP = (W, now) => (W.ph + (now * W.sp) / (WIND_X1 - W.x0)) % 1;
function poseFlyers(P, T0, now) {
  const v = P.v, c = P.v2;
  const cnt = { F: 0, S: 0, W: 0 };
  P.flyers.forEach((f, i) => {
    const k = cnt[f.role]++;
    const l0 = TL.lift + i * TL.liftStep, f0 = TL.fly + i * TL.flyStep, f1 = f0 + TL.flyDur, arrive = f1;
    const lu = sm(l0, l0 + TL.liftDur, T0), fu = sm(f0, f1, T0), gone = sm(arrive - 0.1, arrive + 0.25, T0);
    f.s.visible = lu > 0 && gone < 1;
    if (f.s.visible) {
      flyTarget(P, f, i, now, v);
      const up = V(f.from.x, f.from.y + 0.03 + eOut(lu) * 0.32, f.from.z + eOut(lu) * 0.05);
      c.set((up.x + v.x) / 2 + (i - 6.5) * 0.16, Math.max(up.y, v.y) + 0.6 + A.hash(i + 90) * 0.6, (up.z + v.z) / 2 + 0.3 + A.hash(i + 91) * 0.6);
      if (fu <= 0) f.s.position.copy(up); else bez(up, c, v, ease(fu), f.s.position);
      f.s.position.y += Math.sin(now * 3 + i) * 0.01 * (1 - fu);
      f.s.scale.setScalar((0.06 + 0.1 * eOut(lu) + 0.08 * Math.sin(Math.PI * fu)) * (1 - gone));
      f.s.material.opacity = (0.4 + 0.6 * lu) * (1 - gone);
    }
    // 落地之后长成对应的东西
    const g = sm(arrive - 0.05, arrive + (f.role === 'F' ? 1.1 : 0.5), T0);
    if (f.role === 'F') {
      const fl = P.flowers[k]; fl.g.visible = g > 0;
      fl.g.scale.set(lerp(0.3, 1, eOut(g)), backOut(g), 1);
      fl.g.rotation.z = Math.sin(now * 1.3 + k) * 0.025 * g;
    } else if (f.role === 'S') {
      const sw = P.swallows[k], S = sw.S; sw.g.visible = g > 0;
      if (g > 0) {
        const a = S.ph + now * S.sp;
        sw.g.position.set(S.cx + Math.cos(a) * S.rx, S.y + Math.sin(a * 2) * 0.12, S.cz + Math.sin(a) * S.rz);
        // 沿切线飞
        const dx = -Math.sin(a) * S.rx, dz = Math.cos(a) * S.rz;
        sw.g.rotation.set(0, Math.atan2(-dz, dx), Math.sin(a * 2) * 0.15);
        sw.g.scale.setScalar(backOut(g));
        const flap = Math.sin(now * 11 + k * 2);
        for (const w of sw.wings) w.rotation.x = w.userData.sgn * (0.25 + 0.75 * flap);
      }
    } else {
      const wd = P.winds[k], W = wd.W; wd.m.visible = g > 0;
      if (g > 0) {
        const p = windP(W, now);
        wd.m.position.set(lerp(W.x0, WIND_X1, p), W.y + Math.sin(p * 7 + k) * 0.08, W.z);
        wd.m.material.opacity = g * Math.min(1, Math.sin(p * Math.PI) * 2.2) * 0.9;
        wd.m.scale.set(lerp(0.3, 1, eOut(g)), 1, 1);
      }
    }
  });
}

// ——— 镜头：先推到桌上 50° 俯视，再拉回正面看春天，最后放开 ———
const CLOSE = { target: V(MSP.x + 0.02, DESK.top + 0.02, MSP.z + 0.02), dir: V(0, Math.sin(0.87), Math.cos(0.87)), half: 0.36 };
export function camAt(t, aspect, mobile) {
  if (t == null || t < 0) return null;
  const w = ease(sm(TL.camIn, TL.camInEnd, t)) * (1 - ease(sm(TL.release, TL.releaseEnd, t)));
  // 推镜之前（笔从门缝出来那段）也要返回 w=0 的取景，否则 main 会以为播完了把镜头放掉
  if (w <= 0 && t >= TL.releaseEnd) return null;
  const front = { target: V(R.cx, 1.55, 0.4), dir: V(0, 0.1, 1).normalize(), half: mobile ? Math.max(2.1, 3.0 / aspect) : Math.max(1.95, 5.9 / aspect) };
  const close = { ...CLOSE, half: mobile ? Math.max(0.34, 0.5 / aspect) : Math.max(0.3, 0.62 / aspect) };
  const k = ease(sm(TL.camOut, TL.camOutEnd, t));
  return { w, target: close.target.clone().lerp(front.target, k), dir: close.dir.clone().lerp(front.dir, k).normalize(), half: Math.exp(lerp(Math.log(close.half), Math.log(front.half), k)) };
}

// ——— 书：点一本 → 抽出 → 飞到书架前翻开 → 字流下来积成墨洼 → 合上放回 ———
export function startRead(P, b) {
  const RB = P.read;
  if (RB.book) return false;
  RB.book = b; RB.t = 0; shapeReadBook(RB, b); collapseBook(P.books, b, true); RB.g.visible = true;
  return true;
}
export function stepRead(P, dt) {
  const RB = P.read, b = RB.book;
  if (!b) return;
  RB.t += dt;
  const t = RB.t, g = RB.g, v = P.v;
  const shelf = V(b.x, b.y, b.z + b.d / 2), pulled = V(b.x, b.y, b.z + b.d / 2 + b.d + 0.06), read = V(READ.x - b.d / 2, READ.y, READ.z);
  const qShelf = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0)), qRead = new T.Quaternion();
  let open = 0;
  if (t < BOOK.out) { g.position.lerpVectors(shelf, pulled, eOut(t / BOOK.out)); g.quaternion.copy(qShelf); }
  else if (t < BOOK.fly) { const u = ease(sm(BOOK.out, BOOK.fly, t)); bez(pulled, V((pulled.x + read.x) / 2, read.y + 0.5, read.z + 0.5), read, u, g.position); g.quaternion.copy(qShelf).slerp(qRead, u); }
  else if (t < BOOK.back) { g.position.copy(read); g.quaternion.copy(qRead); open = eOut(sm(BOOK.fly, BOOK.open, t)) * (1 - ease(sm(BOOK.drip, BOOK.close, t))); }
  else if (t < BOOK.push) { const u = ease(sm(BOOK.back, BOOK.push - 0.4, t)); bez(read, V((pulled.x + read.x) / 2, read.y + 0.5, read.z + 0.5), pulled, u, g.position); g.quaternion.copy(qRead).slerp(qShelf, u); if (t > BOOK.push - 0.4) g.position.lerpVectors(pulled, shelf, eIn(sm(BOOK.push - 0.4, BOOK.push, t))); }
  else { collapseBook(P.books, b, false); RB.book = null; g.visible = false; }
  // 合着时书的中心对准 READ；翻开后书脊（铰链）对准 READ
  RB.hinge.rotation.y = -open * Math.PI * 0.96;
  const sc = 1 + 1.4 * open;                  // 翻开时放大，房间全景里也看得清
  g.scale.setScalar(sc);
  g.position.x += (b.d / 2) * open * sc;
  // 字从书页上流下来，落进墨洼
  const dripOn = t > BOOK.open && t < BOOK.drip + 0.6;
  P.drips.forEach((s, i) => {
    const t0 = BOOK.open + i * 0.28, u = sm(t0, t0 + 0.9, t);
    s.visible = dripOn && u > 0 && u < 1;
    if (!s.visible) return;
    s.position.set(READ.x + (A.hash(i + 80) - 0.5) * b.d * 1.2, lerp(READ.y - b.h * 0.3, 0.06, eIn(u)), READ.z + 0.06 + u * 0.15);
    s.material.opacity = 1 - sm(0.8, 1, u);
    s.scale.setScalar(0.07 * (1 - 0.6 * sm(0.75, 1, u)));
    if (u > 0.96 && !s.userData.fed) { s.userData.fed = true; P.inkLevel = Math.min(PUDDLE_MAX, P.inkLevel + 0.045); }
  });
  if (t < BOOK.open) P.drips.forEach((s) => (s.userData.fed = false));
  P.puddle.visible = P.inkLevel > 0;
  const target = 0.25 + P.inkLevel * 0.9;
  P.puddle.scale.setScalar(lerp(P.puddle.scale.x, P.inkLevel > 0 ? target : 0.001, Math.min(1, dt * 6)));
}
export function bookAt(P, ray) {
  const h = ray.intersectObject(P.books.mesh, false)[0];
  if (!h || h.faceIndex == null) return null;
  return P.books.books[Math.floor(h.faceIndex / 12)] || null;
}

// ——— 走近时汉字块微微浮起（只在漫游里算）———
export function floatGlyphs(G, eye, on, now) {
  const d = G.dummy;
  for (const m of G.meshes) {
    const list = m.userData.list;
    let dirty = false;
    for (let i = 0; i < list.length; i++) {
      const b = list[i], dist = on ? Math.hypot(b.x - eye.x, (b.y - eye.y) * 0.6, b.z - eye.z) : 9;
      const k = on ? clamp01((1.5 - dist) / 0.9) : 0;
      const prev = b.k || 0;
      if (Math.abs(k - prev) < 0.002 && k === 0) continue;
      b.k = lerp(prev, k, 0.18);
      const lift = b.k * (0.035 + 0.02 * Math.sin(now * 2.4 + i * 0.7));
      d.position.set(b.x, b.y + lift, b.z); d.rotation.set(b.k * 0.06 * Math.sin(i), b.ry || 0, b.k * 0.06 * Math.cos(i * 1.3)); d.scale.setScalar(b.s * 0.985); d.updateMatrix();
      m.setMatrixAt(i, d.matrix); dirty = true;
    }
    if (dirty) m.instanceMatrix.needsUpdate = true;
  }
}
