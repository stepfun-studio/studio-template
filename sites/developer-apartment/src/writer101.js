// 101 作家：纸上春天（纸剧场 · 稿纸房间 · 汉字搭成的家具）
// 静态层：稿纸墙地、纸白家具（墨线描边）、汉字块拼成的窗 / 床 / 椅、书架与书
// 动态层（lv，不合批、不进碰撞体）：稿纸、笔尖、飞字、窗景纸层、花 / 风 / 燕、印章、门缝字符、书本交互
import * as T from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { box } from './primitives.js';
import * as A from './writer101-art.js';
import { R, DESK, WIN, BED, CHAIR, SHELF, LAMP, MSP, BASKET, RUGP, TREE, PAPER, INKC, store } from './writer101-kit.js';
import { buildActors, poseActors, camAt, TL, startRead, stepRead, bookAt, floatGlyphs } from './writer101-play.js';

const lineMats = [];
function inkMat(color = INKC, width = 1.5, opacity = 1) {
  const m = new LineMaterial({ color, linewidth: width, transparent: opacity < 1, opacity, depthWrite: false });
  m.resolution.set(innerWidth, innerHeight); lineMats.push(m); return m;
}
// 纸材质：粗糙度 1，带一点自发光（纸在灯下不会黑成灰）
const paperMats = new Map();
function paperMat(color = PAPER, emissive = 0.16) {
  const k = color + emissive;
  if (!paperMats.has(k)) paperMats.set(k, new T.MeshStandardMaterial({ color, roughness: 1, emissive: color, emissiveIntensity: emissive }));
  return paperMats.get(k);
}
function gridMat(base, rx, ry) {
  const t = base.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
  return new T.MeshStandardMaterial({ map: t, roughness: 1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.14 });
}

// ——— 汉字块 ———
// 每个字一组 InstancedMesh（贴图 = 纸白底 + 细墨框 + 宋体字）；位置存一份底稿，走近时浮起
// 每种字一种纸色：床/椅 纸白、被 柳绿、枕 桃粉、窗 淡灰绿（让家具在白纸房间里能分得开）
const GLYPH_TINT = { 床: ['#f6f1e2', '#e3d8bd'], 被: ['#c5d4b0', '#aec49a'], 枕: ['#f6d9cc', '#efc6b6'], 窗: ['#e7ecdf', '#d3dccb'], 椅: ['#f3ecd9', '#e1d5b8'] };
class Glyphs {
  constructor() { this.by = new Map(); }
  add(ch, x, y, z, s, tag) { if (!this.by.has(ch)) this.by.set(ch, []); this.by.get(ch).push({ x, y, z, s, tag }); }
  build(parent) {
    const geo = new T.BoxGeometry(1, 1, 1), d = new T.Object3D(), c = new T.Color();
    this.meshes = [];
    for (const [ch, list] of this.by) {
      const m = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ map: A.glyphTex(ch), roughness: 0.95, emissive: '#fffaf0', emissiveIntensity: 0.1 }), list.length);
      list.forEach((b, i) => {
        d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.ry || 0, 0); d.scale.setScalar(b.s * 0.985); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
        const tint = GLYPH_TINT[ch] || ['#ffffff', '#efe7d2'];
        c.set(tint[0]).lerp(c.clone().set(tint[1]), A.hash(i * 3.1 + ch.charCodeAt(0)) * 0.9); m.setColorAt(i, c);
      });
      m.castShadow = m.receiveShadow = true; m.userData.list = list; m.userData.ch = ch;
      parent.add(m); this.meshes.push(m);
    }
    this.dummy = d;
  }
}
// 局部网格 → 房间坐标（绕 (ox,oz) 旋转 ry）
function rot(ox, oz, ry, lx, lz) { const c = Math.cos(ry), s = Math.sin(ry); return [ox + lx * c + lz * s, oz - lx * s + lz * c]; }

function buildWindow(G) {
  const { s, cols, rows } = WIN, x0 = WIN.x - WIN.w / 2;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    if (!(i === 0 || i === cols - 1 || j === 0 || j === rows - 1 || i === (cols - 1) / 2 || j === (rows - 1) / 2)) continue;
    G.add('窗', x0 + s / 2 + i * s, WIN.y0 + s / 2 + j * s, R.zb + s / 2, s, 'win');
  }
  for (let i = -1; i <= cols; i++) for (let k = 0; k < 2; k++) G.add('窗', x0 + s / 2 + i * s, WIN.y0 - s / 2, R.zb + s / 2 + k * s, s, 'win');
}
function buildBed(G) {
  const { s, nx, nz, x0, z0 } = BED;
  for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
    const x = x0 + s / 2 + ix * s, z = z0 + s / 2 + iz * s, edge = ix === 0 || ix === nx - 1 || iz === 0 || iz === nz - 1;
    for (let k = 0; k < 3; k++) if (edge) G.add('床', x, s / 2 + k * s, z, s, 'bed');
    G.add('床', x, s / 2 + 3 * s, z, s, 'bed');
    if (iz === 0) for (let k = 4; k < 9; k++) G.add('床', x, s / 2 + k * s, z, s, 'bed');
    else if (iz >= 7) G.add('被', x, s / 2 + 4 * s, z, s, 'bed');
    else if (iz >= 1 && iz <= 4 && ((ix >= 2 && ix <= 6) || (ix >= 9 && ix <= 13))) G.add('枕', x, s / 2 + 4 * s, z, s, 'bed');
  }
}
function buildChair(G) {
  const { s, x, z, ry } = CHAIR, n = 6, o = (n - 1) / 2;
  const put = (ix, k, iz) => { const [px, pz] = rot(x, z, ry, (ix - o) * s, (iz - o) * s); G.add('椅', px, s / 2 + k * s, pz, s, 'chair'); G.by.get('椅').at(-1).ry = ry; };
  for (let ix = 0; ix < n; ix++) for (let iz = 0; iz < n; iz++) put(ix, 5, iz);
  for (const ix of [0, n - 1]) for (const iz of [0, n - 1]) for (let k = 0; k < 5; k++) put(ix, k, iz);
  for (let k = 6; k < 12; k++) for (let ix = 0; ix < n; ix++) if (ix === 0 || ix === n - 1 || k === 8 || k === 11) put(ix, k, n - 1);
}

// ——— 纸白家具（静态、合批；轮廓线另收一份）———
function furniture(p, outlined) {
  const W = paperMat(), ink = paperMat('#3a4238', 0.02);
  const B = (x, y, z, w, h, d, m = W, line = true) => { const o = box(p, x, y, z, w, h, d, m); if (line) outlined.push(o); return o; };
  // 书桌：桌面 + 左侧抽屉柜 + 右侧两条腿
  const { x, z, w, d, top, t } = DESK;
  B(x, top - t / 2, z, w, t, d);
  const px = x - w / 2 + 0.25;
  B(px, (top - t) / 2, z, 0.46, top - t, d - 0.06);
  for (let k = 0; k < 3; k++) { B(px, 0.12 + k * 0.215 + 0.1, z + d / 2 - 0.025, 0.4, 0.19, 0.012); B(px, 0.12 + k * 0.215 + 0.1, z + d / 2 - 0.012, 0.08, 0.016, 0.02, ink, false); }
  for (const dz of [-d / 2 + 0.05, d / 2 - 0.05]) B(x + w / 2 - 0.05, (top - t) / 2, z + dz, 0.05, top - t, 0.05);
  B(x + w / 2 - 0.05, 0.18, z, 0.04, 0.04, d - 0.1);
  // 书架：两侧板 + 两道竖隔板 + 7 块层板 + 背板
  const S = SHELF, sw = S.x1 - S.x0, sx = (S.x0 + S.x1) / 2, sz = S.z0 + S.d / 2;
  for (const xx of [S.x0 + 0.015, S.x1 - 0.015]) B(xx, S.h / 2, sz, 0.03, S.h, S.d);
  for (const k of [1, 2]) B(S.x0 + (sw * k) / 3, S.h / 2, sz, 0.03, S.h - 0.04, S.d - 0.02);
  for (let k = 0; k <= S.tiers; k++) B(sx, 0.05 + k * S.gap, sz, sw, 0.03, S.d);
  B(sx, S.h / 2, S.z0 + 0.008, sw - 0.02, S.h, 0.012, W, false);
  // 台灯（底座、两节灯臂、锥形灯罩）
  const L = LAMP, a0 = [L.x, top + 0.03, L.z], a1 = [L.x - 0.06, top + 0.42, L.z + 0.05], a2 = [L.x - 0.3, top + 0.58, L.z + 0.2];
  const base = new T.Mesh(new T.CylinderGeometry(0.085, 0.1, 0.03, 24), W); base.position.set(L.x, top + 0.015, L.z); p.add(base); outlined.push(base);
  for (const [u, v] of [[a0, a1], [a1, a2]]) {
    const va = new T.Vector3(...u), vb = new T.Vector3(...v), dd = vb.clone().sub(va);
    const r = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, dd.length(), 8), ink); r.position.copy(va.add(vb).multiplyScalar(0.5)); r.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dd.normalize()); r.castShadow = true; p.add(r);
  }
  const shade = new T.Mesh(new T.CylinderGeometry(0.05, 0.14, 0.17, 24, 1, true), new T.MeshStandardMaterial({ color: PAPER, roughness: 1, side: T.DoubleSide, emissive: '#fff4d8', emissiveIntensity: 0.35 }));
  shade.position.set(a2[0], a2[1] - 0.05, a2[2]); shade.rotation.x = -0.25; shade.castShadow = true; p.add(shade); outlined.push(shade);
  // 墨水瓶 + 钢笔（笔帽、笔杆、笔尖）
  const bottle = new T.Mesh(new T.CylinderGeometry(0.034, 0.04, 0.06, 16), ink); bottle.position.set(-1.35, top + 0.03, -2.5); bottle.castShadow = true; p.add(bottle);
  const neck = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.022, 12), W); neck.position.set(-1.35, top + 0.07, -2.5); p.add(neck); outlined.push(neck);
  // 钢笔是动态件（writer101-play.js），不在这里
  // 纸篓 + 三团揉皱的稿纸
  const bk = new T.Mesh(new T.CylinderGeometry(0.17, 0.13, 0.32, 20, 1, true), new T.MeshStandardMaterial({ color: PAPER, roughness: 1, side: T.DoubleSide, emissive: PAPER, emissiveIntensity: 0.12 }));
  bk.position.set(BASKET.x, 0.16, BASKET.z); bk.castShadow = true; p.add(bk); outlined.push(bk);
  for (let i = 0; i < 4; i++) {
    const g = new T.Mesh(new T.IcosahedronGeometry(0.06 + A.hash(i) * 0.02, 0), W);
    g.position.set(BASKET.x + (A.hash(i + 1) - 0.5) * 0.14, 0.3 + (i % 2) * 0.04, BASKET.z + (A.hash(i + 2) - 0.5) * 0.14); g.rotation.set(i, i * 2, i * 3); p.add(g); outlined.push(g);
  }
  for (const [bx, bz] of [[-3.5, -1.55], [-4.3, -1.3]]) { const ball = new T.Mesh(new T.IcosahedronGeometry(0.06, 0), W); ball.position.set(bx, 0.05, bz); p.add(ball); outlined.push(ball); }
}

// 碰撞代理（不可见；合批跳过不可见网格，碰撞提取不看可见性）
function colliders(p) {
  const hid = (x0, z0, x1, z1, h) => { const m = box(p, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, '#000'); m.visible = false; };
  hid(DESK.x - DESK.w / 2, DESK.z - DESK.d / 2, DESK.x + DESK.w / 2, DESK.z + DESK.d / 2, 0.9);
  hid(CHAIR.x - 0.3, CHAIR.z - 0.3, CHAIR.x + 0.3, CHAIR.z + 0.3, 0.9);
  hid(BED.x0, BED.z0, BED.x0 + BED.nx * BED.s, BED.z0 + BED.nz * BED.s, 0.9);
  hid(SHELF.x0, SHELF.z0, SHELF.x1, SHELF.z0 + SHELF.d, 1.6);
  hid(BASKET.x - 0.18, BASKET.z - 0.18, BASKET.x + 0.18, BASKET.z + 0.18, 0.4);
  hid(TREE.x - 0.25, TREE.z - 0.12, TREE.x + 0.25, TREE.z + 0.12, 1.6);
}

// 稿纸墙地（静态、合批）+ 盖住深绿踢脚
function paperRoom(p) {
  const base = A.gridTex('#e0d9c1', '#86a580'), wallBase = A.gridTex('#f0ecde', '#9db69a');
  const pl = (w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; p.add(o); return o; };
  const FW = R.x1 - R.x0, FD = R.zf - R.zb;
  pl(FW, FD, gridMat(base, FW, FD), (R.x0 + R.x1) / 2, 0.003, (R.zb + R.zf) / 2, 0, -Math.PI / 2);
  pl(FW, R.h, gridMat(wallBase, FW, R.h), (R.x0 + R.x1) / 2, R.h / 2, R.zb + 0.006);
  pl(FD, R.h, gridMat(wallBase, FD, R.h), R.x0 + 0.006, R.h / 2, (R.zb + R.zf) / 2, Math.PI / 2);
  const solid = 1.4 - R.zb;
  pl(solid, R.h, gridMat(wallBase, solid, R.h), R.x1 - 0.006, R.h / 2, R.zb + solid / 2, -Math.PI / 2);
  pl(2.2, 0.8, gridMat(wallBase, 2.2, 0.8), R.x1 - 0.006, 2.8, 2.5, -Math.PI / 2);
  // 地上的一大张稿纸
  const rug = pl(RUGP.w, RUGP.d, new T.MeshStandardMaterial({ map: A.rugTex(), roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.1 }), RUGP.x, 0.007, RUGP.z, 0, -Math.PI / 2);
  rug.material.emissiveMap = rug.material.map; rug.rotation.z = 0.03;
  // 踢脚：一道纸色压条（宽 >6，碰撞提取自动跳过）
  box(p, R.cx, 0.1, R.zb + 0.085, FW - 0.02, 0.2, 0.17, paperMat('#ece6d3', 0.1));
  box(p, R.cx, 0.201, R.zb + 0.17, FW - 0.02, 0.006, 0.006, paperMat(INKC, 0));
}

// 墨线描边：所有纸白家具的硬边合成一条 LineSegments2
function inkOutline(parent, meshes, root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(), m = new T.Matrix4(), v = new T.Vector3(), pos = [];
  for (const o of meshes) {
    const e = new T.EdgesGeometry(o.geometry, 30), a = e.getAttribute('position');
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
    e.dispose();
  }
  const l = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), inkMat(INKC, 1.5));
  l.raycast = () => {}; parent.add(l); return l;
}

// ——— 书：一张合并网格，每本书的书脊映射到图集的一格；被点的书在合并网格里塌缩、另起一份副本做动画 ———
function buildBooks(lv) {
  const S = SHELF, sw = S.x1 - S.x0, bayW = (sw - 0.03 * 2 - 0.03 * 2) / 3, books = [];
  let n = 0;
  for (let tier = 0; tier < S.tiers; tier++) {
    const y0 = 0.05 + tier * S.gap + 0.015;
    for (let bay = 0; bay < 3; bay++) {
      let x = S.x0 + 0.03 + bay * (bayW + 0.03) + 0.015, end = x + bayW - 0.03;
      while (true) {
        const k = n * 1.37 + tier * 7 + bay * 3, bw = 0.045 + A.hash(k) * 0.05, bh = 0.27 + A.hash(k + 1) * 0.12, bd = 0.22 + A.hash(k + 2) * 0.07;
        if (x + bw > end) break;
        // 每层偶尔留一本斜靠着的空位
        const lean = A.hash(k + 9) > 0.93 && x + bw + 0.06 < end ? 0.12 : 0;
        books.push({ i: books.length, cell: books.length % (A.SPINE.cols * A.SPINE.rows), x: x + bw / 2, y: y0 + bh / 2, z: S.z0 + 0.02 + bd / 2 + (0.3 - bd) * 0.8, w: bw, h: bh, d: bd, lean });
        x += bw + 0.004 + (lean ? 0.06 : 0) + (A.hash(k + 3) > 0.85 ? 0.02 : 0);
        n++;
      }
    }
  }
  const atlas = A.spineAtlas(), geos = [], CW = 1 / A.SPINE.cols, CH = 1 / A.SPINE.rows, d = new T.Object3D();
  for (const b of books) {
    const g = new T.BoxGeometry(b.w, b.h, b.d), uv = g.getAttribute('uv');
    const cu = (b.cell % A.SPINE.cols) * CW, cv = 1 - (Math.floor(b.cell / A.SPINE.cols) + 1) * CH;
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      if (f === 4) uv.setXY(i, cu + uv.getX(i) * CW, cv + uv.getY(i) * CH);     // +z：书脊朝外
      else uv.setXY(i, cu + (0.2 + uv.getX(i) * 0.6) * CW, cv + 0.01 * CH);       // 其余面：取书脊底色
    }
    d.position.set(b.x, b.y, b.z); d.rotation.set(0, 0, b.lean ? -b.lean : 0);
    if (b.lean) d.position.x += Math.sin(b.lean) * b.h * 0.5;
    d.updateMatrix(); g.applyMatrix4(d.matrix); b.matrix = d.matrix.clone();
    geos.push(g);
  }
  const merged = mergeBoxes(geos);
  const mesh = new T.Mesh(merged, new T.MeshStandardMaterial({ map: atlas, roughness: 0.95, emissive: '#ffffff', emissiveMap: atlas, emissiveIntensity: 0.12 }));
  mesh.castShadow = mesh.receiveShadow = true; lv.add(mesh);
  mesh.userData.orig = merged.getAttribute('position').array.slice();
  return { mesh, books, atlas };
}
// BoxGeometry 合并（索引几何：每本 24 顶点 · 12 三角）
function mergeBoxes(geos) {
  const nv = geos.length * 24, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [];
  geos.forEach((g, k) => {
    pos.set(g.getAttribute('position').array, k * 72); nor.set(g.getAttribute('normal').array, k * 72); uv.set(g.getAttribute('uv').array, k * 48);
    for (const i of g.index.array) idx.push(i + k * 24);
    g.dispose();
  });
  const m = new T.BufferGeometry();
  m.setAttribute('position', new T.BufferAttribute(pos, 3)); m.setAttribute('normal', new T.BufferAttribute(nor, 3)); m.setAttribute('uv', new T.BufferAttribute(uv, 2)); m.setIndex(idx);
  m.computeBoundingSphere(); m.computeBoundingBox();
  return m;
}

// ——— 片层布景：直立的纸板剪影（空白版 + 春天版叠在前面，春天版淡入）———
function cutoutMat(map, opacity = 1) {
  const m = new T.MeshStandardMaterial({ map, roughness: 1, alphaTest: 0.5, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12, transparent: opacity < 1, opacity });
  return m;
}
function cutoutDepth(map) { return new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: 0.5 }); }
function paperFlat(lv, S) {
  const g = new T.Group(); g.position.set(S.x, 0, S.z); lv.add(g);
  const blank = A.treeTex(false), spring = A.treeTex(true);
  const a = new T.Mesh(new T.PlaneGeometry(S.w, S.h), cutoutMat(blank)); a.position.y = S.h / 2; a.castShadow = true; a.customDepthMaterial = cutoutDepth(blank); g.add(a);
  const b = new T.Mesh(new T.PlaneGeometry(S.w, S.h), cutoutMat(spring, 0)); b.position.set(0, S.h / 2, 0.004); b.visible = false; g.add(b);
  // 背后的纸板撑脚
  const brace = new T.Mesh(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, -0.01), new T.Vector3(0, 1.2, -0.01), new T.Vector3(0, 0, -0.5)]), new T.MeshStandardMaterial({ color: '#e9e3d0', roughness: 1, side: T.DoubleSide }));
  brace.geometry.computeVertexNormals(); brace.castShadow = true; g.add(brace);
  return { g, blank: a, spring: b };
}

// ——— 窗：空白纸背板 + 六层窗景（贴图平移滑入）+ 印章 ———
function windowScene(lv) {
  const { s } = WIN, w = WIN.w - 2 * s, h = WIN.h - 2 * s, cx = WIN.x, cy = (WIN.y0 + WIN.y1) / 2, z = R.zb + 0.012;
  const back = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: A.windowBlank(), roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.3 }));
  back.material.emissiveMap = back.material.map; back.position.set(cx, cy, z); lv.add(back);
  const layers = Object.keys(A.WINDOW_LAYERS).map((k, i) => {
    const t = A.WINDOW_LAYERS[k](); t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.position.set(cx, cy, z + 0.004 * (i + 1)); m.renderOrder = 2 + i; m.visible = false; m.name = k; lv.add(m); return m;
  });
  const seal = new T.Mesh(new T.PlaneGeometry(0.26, 0.26), new T.MeshBasicMaterial({ map: A.sealTex(), transparent: true, depthWrite: false }));
  seal.position.set(cx + w / 2 - 0.22, WIN.y0 + s + 0.22, z + 0.032); seal.renderOrder = 9; seal.visible = false; lv.add(seal);
  return { back, layers, seal };
}
// ——— 桌上的稿纸（画布实时重画）———
function manuscript(lv) {
  const c = A.canvas(A.MS.w, A.MS.h), t = A.tex(c);
  const m = new T.Mesh(new T.PlaneGeometry(MSP.w, MSP.h), new T.MeshStandardMaterial({ map: t, roughness: 1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.2 }));
  m.rotation.set(-Math.PI / 2, 0, MSP.ry); m.position.set(MSP.x, DESK.top + 0.003, MSP.z); m.receiveShadow = true; lv.add(m);
  const state = { written: 0, lift: [], key: '' };
  const draw = (written, lift) => { const key = written.toFixed(3) + lift.map((v) => v.toFixed(2)).join(); if (key === state.key) return; state.key = key; A.drawManuscript(c, { written, lift }); t.needsUpdate = true; };
  draw(0, []);
  return { mesh: m, draw };
}
// ——— 台口的波浪纸条（片层布景最前一排）———
function groundRow(lv) {
  const w = R.x1 - R.x0 - 0.2, h = 0.34, z = R.zf - 0.18, x = (R.x0 + R.x1) / 2;
  const mk = (spring, dz) => { const t = A.groundRow(spring); const m = new T.Mesh(new T.PlaneGeometry(w, h), cutoutMat(t, spring ? 0 : 1)); m.position.set(x, h / 2, z + dz); lv.add(m); return m; };
  const blank = mk(false, 0), spring = mk(true, 0.004); spring.visible = false;
  return { blank, spring };
}

// ================= 模块 =================
export const writer101 = {
  done: store.get('apt-101') === '1', t: null, frozen: false, room: null, built: false, parts: null, now: 0, walk: false,
  build(p) {
    const P = (this.parts = {});
    paperRoom(p);
    const outlined = [];
    furniture(p, outlined);
    colliders(p);
    const lv = new T.Group(); lv.userData.noBatch = lv.userData.noCollide = true; p.add(lv); P.lv = lv;
    P.outline = inkOutline(lv, outlined, p);
    const G = new Glyphs(); buildWindow(G); buildBed(G); buildChair(G); G.build(lv); P.glyphs = G;
    P.books = buildBooks(lv);
    P.tree = paperFlat(lv, TREE);
    P.win = windowScene(lv);
    P.ms = manuscript(lv);
    P.row = groundRow(lv);
    // 墙上钉着的三张便签（窗与床之间）
    [['见字如面', '纸短情长'], ['三月：', '把窗写出来', '再写一张床'], ['春天＝', '花 + 风 + 燕']].forEach((lines, i) => {
      const m = new T.Mesh(new T.PlaneGeometry(0.34, 0.45), new T.MeshStandardMaterial({ map: A.noteTex(lines), roughness: 1, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 }));
      m.material.emissiveMap = m.material.map; m.material.emissiveIntensity = 0.15;
      m.position.set(-0.22 + i * 0.5, 1.75 + (i % 2) * 0.24, R.zb + 0.012); m.rotation.z = (A.hash(i + 5) - 0.5) * 0.12; lv.add(m);
    });
    this.built = true;
    buildActors(P);
  },
  attach(room) { if (!this.built) return; this.room = room; this.pose(null); },
  play(delay = 0) { this.t = -delay; this.frozen = false; },
  freeze(t) { this.t = t; this.frozen = true; },
  reset(done) { this.t = null; this.frozen = false; this.done = done; if (done) store.set('apt-101', '1'); },
  finish() { if (this.t != null) this.reset(true); },
  get playing() { return this.t != null && !this.frozen; },
  update(dt, now, { active, solo, walk, camera } = {}) {
    if (!this.room) return;
    this.now = now; this.walk = walk;
    if (this.playing) {
      this.t += dt;
      if (this.t >= TL.seal && !this.done) { this.done = true; store.set('apt-101', '1'); }
      if (this.t >= TL.end) this.t = null;
    }
    for (const m of lineMats) m.resolution.set(innerWidth, innerHeight);
    if (!active) return;
    this.pose(this.t);
    stepRead(this.parts, solo ? dt : 0);
    // 漫游里走近汉字块：微微浮起
    if (camera) { this.parts.lv.updateWorldMatrix(true, false); eye.copy(camera.position); this.parts.lv.worldToLocal(eye); }
    floatGlyphs(this.parts.glyphs, eye, !!walk, now);
  },
  cam(aspect, mobile) { return camAt(this.t, aspect, mobile); },
  // 点选：书 → 读一本；稿纸 / 钢笔 → 重播（共创进行中不响应）
  pick(ray) {
    if (this.playing) return null;
    const P = this.parts;
    const b = bookAt(P, ray);
    if (b) { const near = ray.intersectObjects([P.ms.mesh, P.penHit], false)[0]; if (!near || near.distance > ray.intersectObject(P.books.mesh, false)[0].distance) return startRead(P, b) ? 'book' : null; }
    if (ray.intersectObjects([P.ms.mesh, P.penHit], false)[0]) return 'replay';
    return null;
  },
  pose(t) { poseActors(this.parts, t != null && t < 0 ? 0 : t, this.done, this.now); },
};
const eye = new T.Vector3();
