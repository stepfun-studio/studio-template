// 开场的巴黎街角：公寓立在两条街的转角。
// 正面（+z）与右侧（+x）临街；左面与背面贴着更淡的邻楼。不放车、不放人。
// 全部材质打上 street 舞台标记（stage.js）：远处淡成纸色，揭晓时收进底座。
//
// 平面（世界坐标，单位米）：
//   主楼外轮廓 x ±8.5 · z ±4.56（ENV）
//   正面街：人行道 z 4.56–10.5 · 车道 10.5–20.5 · 对面人行道 20.5 起
//   右侧街：人行道 x 8.5–14.5 · 车道 14.5–24.5 · 对面人行道 24.5–29.5，对街楼从 29.5 起
//   正立面板剖开时扫过 x -14.5…-7 · z 4.5…21 的扇形，这里不放任何高于地面的东西
import * as T from 'three';
import { ENV } from './layout.js';
import { staged } from './stage.js';
import { streetTextures, exteriorTextures } from './textures.js';

// 贴图开关（灰模阶段为 false；gray 模式下始终不贴）
const DETAIL = true;

export const STREET = { front: 10.5, frontFar: 20.5, right: 14.5, rightFar: 24.5, oppX: 29.5, ground: 120, corner: 3 };
export const Y = { walk: -0.1, road: -0.25, curb: -0.085, bottom: -0.34 };

const COLORS = {
  road: '#8f8c86', walk: '#d6cfc2', curb: '#bdb7ad', zebra: '#eeebe3',
  trunk: '#8a7e69', leaf: '#8c9c6c', leaf2: '#7d9061', green: '#2f4438', iron: '#2a302e', grate: '#3b3f3c',
  awning: '#7c2c2a', marble: '#ece7de', rattan: '#a8824f', poster: '#d9c8a2',
  n1: '#e6dcc9', n2: '#e0d6c4', n3: '#e9e0cf', n4: '#dcd2c0', carve: '#ebe3d4', roof: '#7f898f', pot: '#b59c86',
  poster2: '#d9c8a2', glass: '#56605f', glassN: '#56605f', glow: '#f1d2a0', door: '#4a3a2c',
  shop0: '#6e2a28', shop1: '#2f4438', shop2: '#2b3a4f', shop3: '#9a7438', shop4: '#2c2b29',
};
const GRAY = {
  road: '#a9a8a4', walk: '#d4d2cc', curb: '#c3c1bb', zebra: '#e8e7e3', trunk: '#8f8c86', leaf: '#b9b8b2', leaf2: '#b1b0aa',
  green: '#6c6f6d', iron: '#5d6060', grate: '#6a6c6a', awning: '#8d8a85', marble: '#e2e0db', rattan: '#a19e98', poster: '#c9c7c1',
  n1: '#d9d7d1', n2: '#d4d2cc', n3: '#dddbd5', n4: '#d0cec8', carve: '#e0ded8', roof: '#9a9c9d', pot: '#aaa7a1',
  poster2: '#c9c7c1', glass: '#8e9192', glassN: '#8e9192', glow: '#c2c0ba', door: '#7a7874',
  shop0: '#86847f', shop1: '#86847f', shop2: '#86847f', shop3: '#86847f', shop4: '#86847f',
};

function materials(gray) {
  const M = {};
  for (const k of Object.keys(COLORS)) {
    const gl = k === 'glass' || k === 'glassN';
    const rough = k === 'iron' || k === 'green' || k.startsWith('shop') ? .5 : k === 'marble' ? .35 : gl ? .2 : .9;
    const m = new T.MeshStandardMaterial({ color: (gray ? GRAY : COLORS)[k], roughness: rough, metalness: gl ? .25 : 0 });
    if (k === 'glassN') m.userData.night = true;   // 窗景夜晚亮灯的那一半窗（STAGE.uNight，全景里恒为 0，与普通玻璃一样）
    M[k] = staged(m, 'street');
  }
  // 白天也亮着的几扇窗：暖色自发光（与主楼窗光同一色温）
  if (!gray) { M.glow.emissive.set('#f0b469'); M.glow.emissiveIntensity = .55; }
  if (!gray && DETAIL) {
    const X = streetTextures(), E = exteriorTextures();
    for (const [k, t] of [['road', X.pave], ['walk', X.flag], ['curb', X.granite]]) {
      Object.assign(M[k], t); M[k].normalScale = new T.Vector2(.8, .8); M[k].userData.boxUV = true;
    }
    Object.assign(M.trunk, X.bark); M.trunk.color.set('#ffffff'); M.trunk.userData.boxUV = true;
    M.awning.map = X.awning; M.awning.color.set('#ffffff');
    M.poster.map = X.poster; M.poster.color.set('#ffffff');
    M.poster2.map = X.poster2; M.poster2.color.set('#ffffff');
    // 邻楼：与主楼同一套方整石 / 雕饰石 / 石板瓦，只是底色更淡
    for (const k of ['n1', 'n2', 'n3', 'n4']) { Object.assign(M[k], E.stone); M[k].normalScale = new T.Vector2(.6, .6); M[k].userData.boxUV = true; }
    Object.assign(M.carve, E.carve); M.carve.userData.boxUV = true;
    Object.assign(M.roof, E.slate); M.roof.userData.boxUV = true;
  }
  M.awning.side = T.DoubleSide;
  return M;
}

// ——— 几何小工具 ———
export function mesh(p, geo, m) { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export function bx(p, x0, x1, y0, y1, z0, z1, m) {
  const o = mesh(p, new T.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), m);
  o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o;
}
export function cyl(p, x, y0, z, rBottom, rTop, h, m, seg = 16) {
  const o = mesh(p, new T.CylinderGeometry(rTop, rBottom, h, seg), m); o.position.set(x, y0 + h / 2, z); return o;
}
// 圆角矩形（平面 x,z），r 依次对应角 (x0,z0)(x1,z0)(x1,z1)(x0,z1)
function rrect(x0, x1, z0, z1, r = [0, 0, 0, 0]) {
  const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], pts = [];
  for (let i = 0; i < 4; i++) {
    const [px, pz] = c[(i + 3) % 4], [x, z] = c[i], [nx, nz] = c[(i + 1) % 4], R = r[i];
    if (!R) { pts.push([x, z]); continue; }
    const din = [Math.sign(x - px), Math.sign(z - pz)], dout = [Math.sign(nx - x), Math.sign(nz - z)];
    const ex = x - din[0] * R, ez = z - din[1] * R, cx = ex + dout[0] * R, cz = ez + dout[1] * R;
    let a0 = Math.atan2(ez - cz, ex - cx), a1 = Math.atan2(z + dout[1] * R - cz, x + dout[0] * R - cx);
    if (a1 - a0 > Math.PI) a1 -= Math.PI * 2; if (a0 - a1 > Math.PI) a1 += Math.PI * 2;
    for (let s = 0; s <= 10; s++) { const a = a0 + (a1 - a0) * s / 10; pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); }
  }
  return pts;
}
const v2 = ([x, z]) => new T.Vector2(x, -z);
// 平面多边形（可带洞）竖向拉伸 y0→y1
function slab(p, pts, holes, y0, y1, m) {
  const shape = new T.Shape(pts.map(v2));
  for (const h of holes) shape.holes.push(new T.Path(h.map(v2)));
  const g = new T.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return mesh(p, g, m);
}
// 顶面四边向内收的盒子：孟莎屋顶的下段陡坡
export function frustum(p, x0, x1, z0, z1, y0, y1, inset, m) {
  const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) {
    pos.setX(i, pos.getX(i) - Math.sign(pos.getX(i)) * inset); pos.setZ(i, pos.getZ(i) - Math.sign(pos.getZ(i)) * inset);
  }
  g.computeVertexNormals();
  const o = mesh(p, g, m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o;
}
export function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

// ——— 街区：路缘石一圈 + 内部人行道石板 ———
function block(p, M, x0, x1, z0, z1, r, holes = []) {
  const k = 0.3, ri = r.map((v) => Math.max(0, v - k));
  const outer = rrect(x0, x1, z0, z1, r), inner = rrect(x0 + k, x1 - k, z0 + k, z1 - k, ri);
  slab(p, outer, [inner], Y.bottom, Y.curb, M.curb);
  slab(p, inner, holes, Y.bottom, Y.walk, M.walk);
}
function zebra(p, M, along, a0, a1, b0, b1) {
  // along='x'：条纹沿 x（宽 a0..a1），沿 z 从 b0 到 b1 排列
  for (let b = b0 + 0.4; b + 0.5 <= b1 - 0.3; b += 1.0) {
    if (along === 'x') bx(p, a0, a1, Y.road, Y.road + 0.012, b, b + 0.5, M.zebra);
    else bx(p, b, b + 0.5, Y.road, Y.road + 0.012, a0, a1, M.zebra);
  }
}

// ——— 街道家具 ———
// 梧桐：带铸铁树篦子，树干微斜，树冠由几团低多边形叶簇组成
export function tree(p, M, x, z, seed) {
  const r = rng(seed * 7919 + 13);
  bx(p, x - 0.7, x + 0.7, Y.walk, Y.walk + 0.02, z - 0.7, z + 0.7, M.grate);
  const h = 4.2 + r() * 0.8, trunk = cyl(p, x, Y.walk, z, 0.2, 0.15, h, M.trunk, 10);
  trunk.rotation.z = (r() - 0.5) * 0.08; trunk.rotation.x = (r() - 0.5) * 0.08;
  const n = 6 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = i === 0 ? 0 : 1.1 + r() * 1.0, s = 1.35 + r() * 0.8;
    const o = mesh(p, new T.IcosahedronGeometry(s, 1), r() < 0.5 ? M.leaf : M.leaf2);
    o.position.set(x + Math.cos(a) * d, Y.walk + h + 0.6 + r() * 1.8 - (i === 0 ? -0.6 : 0), z + Math.sin(a) * d);
    o.scale.y = 0.78;
  }
}
// 铸铁路灯（巴黎六角灯笼）
export function lamp(p, M, x, z) {
  cyl(p, x, Y.walk, z, 0.2, 0.16, 0.55, M.green, 12);
  cyl(p, x, Y.walk + 0.55, z, 0.075, 0.05, 3.3, M.green, 10);
  cyl(p, x, Y.walk + 3.82, z, 0.09, 0.09, 0.08, M.green, 10);
  cyl(p, x, Y.walk + 3.9, z, 0.16, 0.26, 0.55, M.iron, 6);
  cyl(p, x, Y.walk + 4.45, z, 0.32, 0.06, 0.24, M.green, 6);
  cyl(p, x, Y.walk + 4.69, z, 0.03, 0.0, 0.16, M.green, 6);
}
// 报亭：深绿八角亭，弧顶 + 尖饰，四周贴海报
export function kiosk(p, M, x, z) {
  const g = new T.Group(); g.position.set(x, Y.walk, z); p.add(g);
  cyl(g, 0, 0, 0, 1.2, 1.2, 0.35, M.green, 8);
  cyl(g, 0, 0.35, 0, 1.1, 1.1, 1.8, M.poster, 8);
  cyl(g, 0, 2.15, 0, 1.28, 1.28, 0.22, M.green, 8);
  const dome = mesh(g, new T.SphereGeometry(1.3, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.green);
  dome.position.y = 2.37; dome.scale.y = 0.55;
  cyl(g, 0, 3.05, 0, 0.12, 0.02, 0.5, M.green, 8);
  mesh(g, new T.SphereGeometry(0.09, 8, 6), M.green).position.y = 3.6;
}
// 莫里斯广告柱：深绿柱身 + 海报筒 + 小穹顶
export function morris(p, M, x, z) {
  cyl(p, x, Y.walk, z, 0.72, 0.72, 0.3, M.green, 16);
  cyl(p, x, Y.walk + 0.3, z, 0.62, 0.62, 2.5, M.poster2, 20);
  cyl(p, x, Y.walk + 2.8, z, 0.74, 0.74, 0.16, M.green, 16);
  const d = mesh(p, new T.SphereGeometry(0.66, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.green);
  d.position.set(x, Y.walk + 2.96, z); d.scale.y = 0.6;
  cyl(p, x, Y.walk + 3.3, z, 0.08, 0.02, 0.35, M.green, 8);
}
// 长椅：两条腿 + 木条座面与靠背
export function bench(p, M, x, z, alongX) {
  const g = new T.Group(); g.position.set(x, Y.walk, z); if (!alongX) g.rotation.y = Math.PI / 2; p.add(g);
  for (const dx of [-0.75, 0.75]) bx(g, dx - 0.04, dx + 0.04, 0, 0.44, -0.22, 0.22, M.green);
  bx(g, -0.9, 0.9, 0.42, 0.47, -0.22, 0.2, M.rattan);
  bx(g, -0.9, 0.9, 0.55, 0.85, -0.25, -0.21, M.rattan);
}
// 咖啡馆：右立面（不会转开的那面）首层，牛血红条纹遮阳篷 + 三张小圆桌
function cafe(p, M) {
  const x0 = ENV.x, out = 1.9, w = 7, hi = 3.05, lo = 2.5, slope = Math.atan2(hi - lo, out);
  // 篷面：u 沿街（条纹贴图横向排布），坡向朝街外下倾
  const sheet = new T.PlaneGeometry(w, Math.hypot(out, hi - lo));
  sheet.rotateX(-Math.PI / 2); sheet.rotateY(Math.PI / 2); sheet.rotateZ(-slope); sheet.translate(x0 + out / 2, (hi + lo) / 2, 0);
  mesh(p, sheet, M.awning);
  const val = new T.PlaneGeometry(w, 0.32); val.rotateY(Math.PI / 2); val.translate(x0 + out, lo - 0.16, 0);
  mesh(p, val, M.awning);
  for (const z of [-w / 2 + 0.05, w / 2 - 0.05]) {
    const arm = mesh(p, new T.CylinderGeometry(0.025, 0.025, Math.hypot(out, 0.9), 6), M.iron);
    arm.position.set(x0 + out / 2, lo - 0.45, z); arm.rotation.z = -Math.atan2(out, 0.9);
  }
  for (const [i, z] of [-2.3, 0, 2.3].entries()) {
    const tx = x0 + 1.25 + (i % 2) * 0.25;
    cyl(p, tx, Y.walk, z, 0.2, 0.2, 0.03, M.iron, 16);
    cyl(p, tx, Y.walk + 0.03, z, 0.03, 0.03, 0.66, M.iron, 8);
    cyl(p, tx, Y.walk + 0.69, z, 0.32, 0.32, 0.035, M.marble, 24);
    for (const dz of [-0.62, 0.62]) chair(p, M, tx + 0.18, z + dz, dz > 0 ? Math.PI : 0);
  }
}
function chair(p, M, x, z, rot) {
  const g = new T.Group(); g.position.set(x, Y.walk, z); g.rotation.y = rot + 0.35; p.add(g);
  bx(g, -0.2, 0.2, 0.42, 0.47, -0.2, 0.2, M.rattan);
  bx(g, -0.2, 0.2, 0.47, 0.88, -0.23, -0.19, M.rattan);
  for (const [lx, lz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) bx(g, lx - 0.02, lx + 0.02, 0, 0.42, lz - 0.02, lz + 0.02, M.iron);
}
// 隔离桩：路缘内侧一排深绿小铁桩
function bollards(p, M, list) { for (const [x, z] of list) { cyl(p, x, Y.walk, z, 0.07, 0.06, 0.62, M.green, 8); cyl(p, x, Y.walk + 0.62, z, 0.08, 0.08, 0.06, M.green, 8); } }

// ——— 邻楼临街立面：首层店面 + 腰线 + 各层落地窗（窗套、窗楣、中梃）+ 二层与顶层通长阳台 ———
// 立面局部坐标：a 沿立面，y 高度，d 从墙面向外
const SHOPS = ['shop0', 'shop1', 'shop2', 'shop3', 'shop4'];
function facade(p, M, o, f, r) {
  const { x0, x1, z0, z1, eave } = o, alongX = f === '+z' || f === '-z';
  const a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1;
  const c = f === '+z' ? z1 : f === '-z' ? z0 : f === '+x' ? x1 : x0, s = f === '-x' || f === '-z' ? -1 : 1;
  const fb = (A0, A1, Y0, Y1, D0, D1, m) => alongX ? bx(p, A0, A1, Y0, Y1, c + s * D0, c + s * D1, m) : bx(p, c + s * D0, c + s * D1, Y0, Y1, A0, A1, m);
  // 栏杆：上下横档 + 竖杆
  const rail = (A0, A1, y0, d) => {
    fb(A0, A1, y0 + 0.86, y0 + 0.92, d - 0.05, d, M.iron);
    fb(A0, A1, y0 + 0.08, y0 + 0.12, d - 0.04, d, M.iron);
    const n = Math.max(2, Math.round((A1 - A0) / 0.2));
    for (let i = 0; i <= n; i++) { const a = A0 + (A1 - A0) * i / n; fb(a - 0.015, a + 0.015, y0 + 0.08, y0 + 0.88, d - 0.03, d - 0.01, M.iron); }
  };
  const gTop = 4.0, top = eave - 0.5, n = Math.max(3, Math.round((top - gTop) / 3.05)), fh = (top - gTop) / n;
  const bays = Math.max(1, Math.round((a1 - a0) / 3.3)), bw = (a1 - a0) / bays;
  // 首层：店招通长，每开间一樘橱窗，两侧壁柱；随机一间是大门
  const shop = M[SHOPS[Math.floor(r() * SHOPS.length)]], door = Math.floor(r() * bays);
  fb(a0 + 0.15, a1 - 0.15, gTop - 0.95, gTop - 0.15, 0, 0.16, shop);
  fb(a0, a1, gTop - 0.15, gTop + 0.15, 0, 0.22, M.carve);
  for (let i = 0; i < bays; i++) {
    const a = a0 + bw * (i + 0.5), h = bw / 2;
    fb(a - h, a - h + 0.32, Y.walk, gTop - 0.95, 0, 0.12, M.carve);
    if (i === bays - 1) fb(a + h - 0.32, a + h, Y.walk, gTop - 0.95, 0, 0.12, M.carve);
    if (i === door) { fb(a - 0.8, a + 0.8, Y.walk, gTop - 1.05, 0.01, 0.06, M.door); continue; }
    fb(a - h + 0.32, a + h - 0.32, Y.walk + 0.5, gTop - 0.95, 0.01, 0.04, M.glassN);
    fb(a - h + 0.32, a + h - 0.32, Y.walk, Y.walk + 0.5, 0, 0.1, shop);
    fb(a - 0.03, a + 0.03, Y.walk + 0.5, gTop - 0.95, 0, 0.07, shop);
  }
  for (let k = 0; k < n; k++) {
    const fy = gTop + k * fh, balcony = k === 1 || (k === n - 1 && n >= 4);
    if (balcony) { fb(a0 + 0.2, a1 - 0.2, fy - 0.05, fy + 0.12, 0, 0.7, M.carve); rail(a0 + 0.25, a1 - 0.25, fy + 0.12, 0.68); }
    for (let i = 0; i < bays; i++) {
      const a = a0 + bw * (i + 0.5), w = Math.min(1.25, bw * 0.42), wy0 = fy + 0.2, wy1 = fy + fh - 0.6;
      const q = r(); fb(a - w / 2, a + w / 2, wy0, wy1, 0.005, 0.03, q < 0.22 ? M.glow : q < 0.62 ? M.glassN : M.glass);
      fb(a - w / 2 - 0.16, a - w / 2, wy0, wy1 + 0.05, 0, 0.07, M.carve);
      fb(a + w / 2, a + w / 2 + 0.16, wy0, wy1 + 0.05, 0, 0.07, M.carve);
      fb(a - w / 2 - 0.25, a + w / 2 + 0.25, wy1 + 0.05, wy1 + 0.24, 0, 0.14, M.carve);
      fb(a - w / 2 - 0.2, a + w / 2 + 0.2, wy0 - 0.08, wy0, 0, 0.12, M.carve);
      fb(a - 0.025, a + 0.025, wy0, wy1, 0, 0.05, M.carve);
      fb(a - w / 2, a + w / 2, wy1 - 0.5, wy1 - 0.45, 0, 0.05, M.carve);
      if (!balcony) rail(a - w / 2 - 0.05, a + w / 2 + 0.05, wy0, 0.16);
    }
  }
}

// ——— 邻楼：盒体 + 檐口 + 孟莎屋顶 + 烟囱 + 临街老虎窗 ———
// faces：临街的面（'+z' '+x' '-x'），老虎窗与立面贴图只做这些面
export function neighbor(p, M, o) {
  const { x0, x1, z0, z1, eave, roof = 4, tone = 'n1', faces = [], seed = 1 } = o;
  bx(p, x0, x1, Y.walk, eave - 0.5, z0, z1, M[tone]);
  bx(p, x0 - 0.3, x1 + 0.3, eave - 0.5, eave - 0.05, z0 - 0.3, z1 + 0.3, M.carve);
  frustum(p, x0 - 0.15, x1 + 0.15, z0 - 0.15, z1 + 0.15, eave - 0.05, eave + roof, Math.min(1.5, (z1 - z0) / 2 - 0.5, (x1 - x0) / 2 - 0.5), M.roof);
  const r = rng(seed * 31 + 7);
  // 烟囱沿分户墙排一列
  for (const x of [x0 + 0.6, x1 - 0.6]) {
    const zc = (z0 + z1) / 2 + (r() - 0.5) * 2, h = eave + roof + 0.9 + r() * 0.6;
    bx(p, x - 0.5, x + 0.5, eave + roof - 0.5, h, zc - 1.0, zc + 1.0, M[tone]);
    for (const dz of [-0.55, 0, 0.55]) cyl(p, x, h, zc + dz, 0.12, 0.1, 0.35, M.pot, 8);
  }
  for (const f of faces) {
    const alongX = f === '+z' || f === '-z', a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, n = Math.max(1, Math.round((a1 - a0) / 3.3));
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * (i + 0.5) / n, y0 = eave + 0.35, y1 = eave + 2.1;
      if (f === '+z') { bx(p, a - 0.55, a + 0.55, y0, y1, z1 - 1.0, z1 + 0.02, M.n3); bx(p, a - 0.3, a + 0.3, y0 + 0.3, y1 - 0.35, z1 + 0.02, z1 + 0.05, M.glass); }
      else if (f === '-z') { bx(p, a - 0.55, a + 0.55, y0, y1, z0 - 0.02, z0 + 1.0, M.n3); bx(p, a - 0.3, a + 0.3, y0 + 0.3, y1 - 0.35, z0 - 0.05, z0 - 0.02, M.glassN); }
      else if (f === '+x') { bx(p, x1 - 1.0, x1 + 0.02, y0, y1, a - 0.55, a + 0.55, M.n3); bx(p, x1 + 0.02, x1 + 0.05, y0 + 0.3, y1 - 0.35, a - 0.3, a + 0.3, M.glass); }
      else { bx(p, x0 - 0.02, x0 + 1.0, y0, y1, a - 0.55, a + 0.55, M.n3); bx(p, x0 - 0.05, x0 - 0.02, y0 + 0.3, y1 - 0.35, a - 0.3, a + 0.3, M.glass); }
    }
    facade(p, M, o, f, r);
  }
}

// 左邻与背邻：主楼左侧留约 1m 缝（侧立面阳台、檐口外挑 0.9），背面同理
export const NEIGHBORS = [
  // 正面街这一侧，向左排开
  { x0: -24, x1: -9.5, z0: -12, z1: ENV.z, eave: 18.7, roof: 4.2, tone: 'n1', faces: ['+z'], seed: 1 },
  { x0: -38, x1: -24, z0: -13, z1: ENV.z, eave: 16.6, roof: 3.8, tone: 'n2', faces: ['+z'], seed: 2 },
  { x0: -55, x1: -38, z0: -12, z1: ENV.z, eave: 19.4, roof: 4.4, tone: 'n3', faces: ['+z'], seed: 3 },
  { x0: -74, x1: -55, z0: -13, z1: ENV.z, eave: 17.2, roof: 4.0, tone: 'n4', faces: ['+z'], seed: 4 },
  { x0: -95, x1: -74, z0: -12, z1: ENV.z, eave: 18.4, roof: 4.2, tone: 'n1', faces: ['+z'], seed: 5 },
  // 背后：沿右侧街继续排，街区内部更矮
  { x0: -9.5, x1: ENV.x, z0: -19, z1: -5.6, eave: 18.2, roof: 4.0, tone: 'n2', faces: ['+x'], seed: 6 },
  { x0: -1, x1: ENV.x, z0: -34, z1: -19, eave: 19.6, roof: 4.3, tone: 'n3', faces: ['+x'], seed: 7 },
  { x0: -1, x1: ENV.x, z0: -52, z1: -34, eave: 17.6, roof: 4.0, tone: 'n1', faces: ['+x'], seed: 8 },
  { x0: -24, x1: -9.5, z0: -24, z1: -12, eave: 15.4, roof: 3.6, tone: 'n4', seed: 9 },
  { x0: -24, x1: -1, z0: -40, z1: -24, eave: 16.8, roof: 3.8, tone: 'n2', seed: 10 },
  // 右侧街对面：只在 z<-14 起楼。对角是一小片铺石空地（placette），
  // 镜头从右侧看过来时不会被对街的楼挡住（main.js 在街角世界里把方位角限制在正面—右侧之间）
  { x0: STREET.oppX, x1: 47, z0: -31, z1: -14, eave: 17.2, roof: 3.9, tone: 'n1', faces: ['-x', '+z'], seed: 12 },
  { x0: STREET.oppX, x1: 46, z0: -49, z1: -31, eave: 18.8, roof: 4.2, tone: 'n3', faces: ['-x'], seed: 13 },
  { x0: 47, x1: 66, z0: -31, z1: -14, eave: 18.2, roof: 4.0, tone: 'n2', faces: ['+z'], seed: 14 },
];

export function buildStreet(gray = false) {
  const g = new T.Group(); g.name = 'street';
  const M = materials(gray); g.userData.M = M;   // 窗景（vista.js）沿用同一套材质
  const { front: F, frontFar: FF, right: R, rightFar: RF, ground: G, corner: C } = STREET;
  // 车道：整片石块路面，街区石板压在上面
  bx(g, -G, G, Y.bottom, Y.road, -G, G, M.road);
  const hole = rrect(-ENV.x, ENV.x, -ENV.z, ENV.z);
  block(g, M, -G, R, -G, F, [0, 0, C, 0], [hole]);
  block(g, M, RF, G, -G, F, [0, 0, 0, C]);
  block(g, M, -G, R, FF, G, [0, C, 0, 0]);
  block(g, M, RF, G, FF, G, [C, 0, 0, 0]);
  zebra(g, M, 'x', 6.2, 9.8, F, FF);
  zebra(g, M, 'z', 3.2, 6.8, R, RF);
  for (const o of NEIGHBORS) neighbor(g, M, o);
  // 树：只放两翼，不挡主楼低层，也避开立面剖开时扫过的扇形
  [-28, -36, -44, -52, -60].forEach((x, i) => tree(g, M, x, 9.0, i + 1));
  [-11, -19, -27, -35].forEach((z, i) => tree(g, M, 13.1, z, i + 11));
  [-8, -16, -24, -32].forEach((z, i) => tree(g, M, 26.0, z, i + 21));
  [[34, -8], [42, -8], [50, -8]].forEach(([x, z], i) => tree(g, M, x, z, i + 31));
  morris(g, M, 28.6, 6.6);
  bench(g, M, 31.5, 0.5, true); bench(g, M, 39, 0.5, true);
  // 路灯：细，可以靠近立面
  for (const [x, z] of [[-2.5, 10.0], [-22, 10.0], [-48, 10.0], [14.0, -5.5], [14.0, -23], [25.0, -2], [25.0, -20], [12.6, 9.6]]) lamp(g, M, x, z);
  kiosk(g, M, -19.5, 8.3);
  cafe(g, M);
  bollards(g, M, [[3, 10.1], [5, 10.1], [10.4, 10.1], [14.1, 6.6], [14.1, 3.4]]);
  return g;
}
