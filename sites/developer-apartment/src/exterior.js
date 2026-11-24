// 外立面：四面完整的奥斯曼石材公寓 + 孟莎屋顶 + 中轴穹顶。
// 结构约定（见 layout.js）：
// · 四个转角归左右立面所有；正立面是一块夹在两角之间、可以整块转开的板。
// · 每个立面在自己的局部坐标里建模（x 沿立面、z 外法线、z=0 外墙面）。
// · 绕楼一圈的水平构件（勒脚、腰线、檐口、孟莎屋面）在世界坐标里按"静态 U 形 + 正立面一段"拆分，
//   转角处天然斜接，转开正立面时静态部分仍是完整的转角。
import * as T from 'three';
import { ROOMS } from './data.js';
import { exteriorTextures, windowTexture } from './textures.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { H, ROOF_Y, ENV, STONE_TOP, CORNICE, MANSARD, BAYS, WIN, levelY } from './layout.js';

const S = ENV.ix;                          // 正立面板半宽 7.92
const SIDES = [
  { name: 'front', pos: [0, 0, ENV.z], rot: 0, half: S },
  { name: 'back', pos: [0, 0, -ENV.z], rot: Math.PI, half: S },
  { name: 'left', pos: [-ENV.x, 0, 0], rot: -Math.PI / 2, half: ENV.z },
  { name: 'right', pos: [ENV.x, 0, 0], rot: Math.PI / 2, half: ENV.z },
];
const isCore = (side, x) => side.name === 'right' || (side.name === 'front' && x > 4) || (side.name === 'back' && x < -4);
const isDoor = (side, x, k) => side.name === 'front' && k === 0 && x > 4;
const BALCONY = [1, 4];                    // 通长阳台所在层（index）
const DOOR = { w: 2.4, top: 3.12 };

// ——— 材质：外立面专用，不进 primitives 的共享缓存（贴图不会串到房间里） ———
const PALETTE = {
  stone: '#dacdb5', rustic: '#d3c5ab', carve: '#e7dcc6', slate: '#36414a', zinc: '#7d888e',
  iron: '#262c2b', frame: '#eeeae1', wood: '#4b3527', brass: '#b0904f', gold: '#c9a24c',
  brick: '#cbbda4', pot: '#a98a72', lining: '#cfc6b5', core: '#efd9b0',
};
export function exteriorMaterials(gray) {
  const M = {};
  for (const [k, c] of Object.entries(PALETTE)) {
    const g = gray ? ({ slate: '#8f9294', zinc: '#a3a6a7', iron: '#5d6060', wood: '#7a7671', brick: '#c4c1ba', pot: '#a8a29a' }[k] ?? '#cfccc5') : c;
    M[k] = new T.MeshStandardMaterial({ color: g, roughness: k === 'iron' ? .55 : k === 'gold' || k === 'brass' ? .38 : .86, metalness: k === 'gold' || k === 'brass' ? .7 : 0 });
  }
  M.slate.side = T.DoubleSide; M.zinc.side = T.DoubleSide;
  if (gray) {
    M.glass = ROOMS.map(() => new T.MeshStandardMaterial({ color: '#7d858c', roughness: .2 }));
    M.coreGlass = new T.MeshStandardMaterial({ color: '#7d858c', roughness: .2 });
  } else {
    // 窗里透出各户的暖光：同一张画既是颜色也是自发光，外面再叠一层环境反射
    const glass = (w) => new T.MeshStandardMaterial({ color: '#8a847a', map: w.map, emissive: '#ffffff', emissiveMap: w.map, emissiveIntensity: .5, roughness: .06, metalness: 0 });
    M.glass = ROOMS.map((r, i) => glass(windowTexture(r.color, r.wall, 101 + i)));
    M.coreGlass = glass(windowTexture('#c8b48c', '#efe4cf', 99));
    const X = exteriorTextures();
    for (const k of ['stone', 'rustic', 'carve', 'slate', 'zinc']) {
      Object.assign(M[k], X[k]); M[k].normalScale = new T.Vector2(.9, .9); M[k].userData.boxUV = true;
      M[k].color.offsetHSL(0, 0, .03);          // 贴图是 0.8–1.0 的灰度调制，底色补一点亮度
    }
    Object.assign(M.brick, X.stone); M.brick.normalScale = new T.Vector2(.9, .9); M.brick.userData.boxUV = true;   // 烟囱：抹灰石面，与立面同色系
    M.zinc.metalness = .35; M.zinc.roughness = .5; M.slate.roughness = .7;
  }
  M.innerGlass = new T.MeshBasicMaterial({ color: gray ? '#dfe3dc' : '#efe6d4', side: T.BackSide });
  for (const g of [...M.glass, M.coreGlass, M.innerGlass]) g.userData.noShadow = true;
  M.lining.side = T.DoubleSide;
  M.quoin = M.stone.clone(); M.quoin.color.multiplyScalar(gray ? 1 : 1.03); M.quoin.userData = { ...M.stone.userData };
  M.wall = ROOMS.map((r) => new T.MeshStandardMaterial({ color: gray ? '#d8d5ce' : r.inWall || r.wall, roughness: .9, side: T.DoubleSide }));
  M.railing = new T.MeshStandardMaterial({ color: PALETTE.iron, roughness: .55, map: railTexture(), alphaTest: .5, side: T.DoubleSide });
  if (gray) M.railing.color.set('#5d6060');
  return M;
}
// 外立面专用环境反射：玻璃、金属件、锌皮、石板瓦吃一点室内柔光盒的反射
export function applyEnvironment(M, renderer) {
  const pm = new T.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  const set = (m, i) => { m.envMap = env; m.envMapIntensity = i; m.needsUpdate = true; };
  for (const g of [...M.glass, M.coreGlass]) set(g, .9);
  set(M.gold, 1.2); set(M.brass, 1.0); set(M.iron, .5); set(M.zinc, .35); set(M.slate, .12);
  return env;
}
// 铁艺花格：一个单元宽 0.46m —— 竖条 + 两个对接的 C 形涡卷 + 中间小圆
function railTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
  g.lineWidth = 7; for (const x of [4, 124]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  g.lineWidth = 6; g.beginPath(); g.moveTo(0, 30); g.lineTo(128, 30); g.moveTo(0, 226); g.lineTo(128, 226); g.stroke();
  g.lineWidth = 5;
  for (const [cy, d] of [[86, 1], [170, -1]]) {
    g.beginPath(); g.arc(64 - 26, cy, 24, -Math.PI / 2, Math.PI / 2, d < 0); g.stroke();
    g.beginPath(); g.arc(64 + 26, cy, 24, Math.PI / 2, Math.PI * 1.5, d < 0); g.stroke();
  }
  g.beginPath(); g.arc(64, 128, 14, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(64, 30); g.lineTo(64, 62); g.moveTo(64, 194); g.lineTo(64, 226); g.stroke();
  const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ——— 几何小工具 ———
function mesh(parent, geo, m, shadow = true) {
  const o = new T.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
}
// 按包围范围放盒子
function bx(p, x0, x1, y0, y1, z0, z1, m) {
  const o = mesh(p, new T.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), m);
  o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o;
}
// 立面上的开口轮廓：矩形或半圆拱
function opening(path, x, y0, w, h, arch) {
  const l = x - w / 2, r = x + w / 2, top = y0 + h;
  path.moveTo(l, y0); path.lineTo(r, y0);
  if (arch) { const s = top - w / 2; path.lineTo(r, s); path.absarc(x, s, w / 2, 0, Math.PI, false); }
  else { path.lineTo(r, top); path.lineTo(l, top); }
  path.lineTo(l, y0);
  return path;
}
// 立面局部坐标里的拉伸体：shape 在 (x,y)，沿 z 从 z0 拉到 z1
function extrude(p, shape, z0, z1, m, seg = 18) {
  const g = new T.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: seg });
  g.translate(0, 0, z0); return mesh(p, g, m);
}
// 世界坐标平面多边形 (x,z) 竖向拉伸 y0→y1
function plan(p, pts, y0, y1, m) {
  const clean = pts.filter((q, i) => { const n = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 1e-4; });
  const shape = new T.Shape(clean.map(([x, z]) => new T.Vector2(x, -z)));
  const g = new T.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return mesh(p, g, m);
}
const X = (o) => ENV.x + o, Z = (o) => ENV.z + o;
// 绕楼一圈的水平带：相对外墙面从 a 凸出到 b。正立面一段进 front，其余进 st。
// gaps：正立面上需要断开的 x 区间（车马门）。
function band(st, front, y0, y1, a, b, m, gaps = []) {
  plan(st, [[-S, Z(b)], [-X(b), Z(b)], [-X(b), -Z(b)], [X(b), -Z(b)], [X(b), Z(b)], [S, Z(b)],
    [S, Z(a)], [X(a), Z(a)], [X(a), -Z(a)], [-X(a), -Z(a)], [-X(a), Z(a)], [-S, Z(a)]], y0, y1, m);
  let x = -S;
  for (const [g0, g1] of [...gaps, [S, S]]) { if (g0 > x) bx(front, x, g0, y0, y1, Z(a), Z(b), m); x = g1; }
}
// 外凸量 o 处的环线（世界 xz）：static 为 U 形折线，front 为正立面一段
function ring(o, part) {
  const x = X(o), z = Z(o);
  if (part === 'front') return [[-S, z], [S, z]];
  if (part === 'full') return [[-x, z], [-x, -z], [x, -z], [x, z], [-x, z]];
  return [[-S, z], [-x, z], [-x, -z], [x, -z], [x, z], [S, z]];
}
// 沿剖面放样的屋面：rows=[[o,y],...]，每段折线一条带（转角保持锐利、沿剖面平滑）
function skin(p, rows, part, m) {
  const pos = [], idx = [];
  const lines = rows.map(([o, y]) => ring(o, part).map(([x, z]) => [x, y, z]));
  const segs = lines[0].length - 1;
  for (let s = 0; s < segs; s++) {
    const base = pos.length / 3;
    for (const L of lines) pos.push(...L[s], ...L[s + 1]);
    for (let r = 0; r < rows.length - 1; r++) {
      const a = base + r * 2, b = a + 2;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return mesh(p, g, m);
}
// 孟莎剖面按样条加密：底部喇叭口是连续曲线
const PROFILE = (() => {
  const c = new T.SplineCurve(MANSARD.profile.map(([o, y]) => new T.Vector2(o, y)));
  return c.getPoints(16).map((v) => [v.x, v.y]);
})();
export const mansardOffset = (y) => {
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [o0, y0] = PROFILE[i], [o1, y1] = PROFILE[i + 1];
    if (y <= y1) return o0 + (o1 - o0) * (y - y0) / (y1 - y0);
  }
  return PROFILE.at(-1)[0];
};

// ——— 立面墙体（含所有窗洞）———
function wallShape(side) {
  const h = side.half, s = new T.Shape();
  if (side.name === 'front') {
    // 车马门直通地面：做成外轮廓上的缺口，而不是孔
    const x = BAYS.front[3], l = x - DOOR.w / 2, r = x + DOOR.w / 2, sp = DOOR.top - DOOR.w / 2;
    s.moveTo(-h, -0.18); s.lineTo(l, -0.18); s.lineTo(l, sp); s.absarc(x, sp, DOOR.w / 2, Math.PI, 0, true);
    s.lineTo(r, -0.18); s.lineTo(h, -0.18);
  } else { s.moveTo(-h, -0.18); s.lineTo(h, -0.18); }
  s.lineTo(h, STONE_TOP); s.lineTo(-h, STONE_TOP); s.lineTo(-h, -0.18);
  for (let k = 0; k < 6; k++) for (const x of BAYS[side.name]) {
    if (isDoor(side, x, k)) continue;
    const y = levelY(k);
    s.holes.push(k === 0 ? opening(new T.Path(), x, 0.4, WIN.archW, WIN.archTop - 0.4, true)
      : opening(new T.Path(), x, y + WIN.sill, WIN.w, WIN.head - WIN.sill, false));
  }
  return s;
}
// 窗扇：白色窗框 + 中梃 + 横档（法式落地窗的小方格），拱窗上部是放射形扇窗
function sash(p, M, x, y0, w, h, arch, z = -0.27) {
  const f = 0.075, t = 0.035, top = y0 + h, spring = arch ? top - w / 2 : top;
  const s = opening(new T.Shape(), x, y0, w, h, arch);
  s.holes.push(opening(new T.Path(), x, y0 + f, w - 2 * f, h - 2 * f, arch));
  extrude(p, s, z, z + 0.07, M.frame, 24);
  const zb = z + 0.035, inTop = arch ? spring : top - f;
  bx(p, x - 0.03, x + 0.03, y0 + f, inTop, zb - 0.02, zb + 0.02, M.frame);
  const rows = arch ? 3 : 4, y1 = y0 + f, span = (arch ? spring : top - f) - y1;
  for (let i = 1; i < rows; i++) bx(p, x - w / 2 + f, x + w / 2 - f, y1 + span * i / rows - t / 2, y1 + span * i / rows + t / 2, zb - 0.015, zb + 0.015, M.frame);
  if (arch) {
    bx(p, x - w / 2 + f, x + w / 2 - f, spring - 0.03, spring + 0.03, zb - 0.02, zb + 0.02, M.frame);
    for (const a of [Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4]) {
      const r = w / 2 - f, bar = bx(p, -r / 2, r / 2, -t / 2, t / 2, zb - 0.015, zb + 0.015, M.frame);
      bar.position.set(x + Math.cos(a) * r / 2, spring + Math.sin(a) * r / 2, zb); bar.rotation.z = a;
    }
  }
}
function glazing(p, M, side, x, k) {
  const room = !isCore(side, x), m = room ? M.glass[k] : M.coreGlass;
  const arch = k === 0, w = arch ? WIN.archW : WIN.w, y0 = arch ? 0.4 : levelY(k) + WIN.sill;
  const h = arch ? WIN.archTop - 0.4 : WIN.head - WIN.sill;
  const geo = new T.ShapeGeometry(opening(new T.Shape(), x, y0, w, h, arch), 18);
  glassPane(p, M, geo, m, -0.3, side.name === 'front');
  sash(p, M, x, y0, w, h, arch);
}
function glassPane(p, M, geo, m, z, inner) {
  // 每扇窗的 UV 归一化到 0..1，窗内光照贴图按扇铺满
  geo.computeBoundingBox(); const b = geo.boundingBox, uv = geo.getAttribute('uv'), pos = geo.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - b.min.x) / (b.max.x - b.min.x), (pos.getY(i) - b.min.y) / (b.max.y - b.min.y));
  mesh(p, geo, m, false).position.z = z;
  // 正立面转开后从里面看到的窗：内侧一层浅色（只朝内）
  if (inner) mesh(p, geo, M.innerGlass, false).position.z = z - 0.005;
}
// 窗套：贴墙一圈线脚，按楼层给不同的窗楣
function surround(p, M, side, x, k) {
  const y = levelY(k);
  if (k === 0) {
    const w = WIN.archW, s = opening(new T.Shape(), x, 0.4, w + 0.32, WIN.archTop + 0.16 - 0.4, true);
    s.holes.push(opening(new T.Path(), x, 0.4, w, WIN.archTop - 0.4, true));
    extrude(p, s, 0, 0.06, M.carve, 24);
    bx(p, x - 0.15, x + 0.15, WIN.archTop - 0.12, WIN.archTop + 0.3, 0, 0.13, M.carve);   // 拱心石
    return;
  }
  const w = WIN.w, y0 = y + WIN.sill, top = y + WIN.head, d = 0.13;
  const s = opening(new T.Shape(), x, y0, w + 2 * d, top + d - y0, false);
  s.holes.push(opening(new T.Path(), x, y0, w, top - y0, false));
  extrude(p, s, 0, 0.05, M.carve);
  if (k === 1) {
    // 二层：三角山花 + 托座
    bx(p, x - w / 2 - 0.3, x + w / 2 + 0.3, top + d, top + d + 0.12, 0, 0.2, M.carve);
    const ped = new T.Shape([new T.Vector2(x - w / 2 - 0.3, top + d + 0.12), new T.Vector2(x + w / 2 + 0.3, top + d + 0.12), new T.Vector2(x, top + d + 0.55)]);
    extrude(p, ped, 0, 0.16, M.carve);
    for (const sx of [-1, 1]) bx(p, x + sx * (w / 2 + 0.2) - 0.07, x + sx * (w / 2 + 0.2) + 0.07, top - 0.25, top + d, 0, 0.16, M.carve);
  } else if (k === 4) {
    // 五层：弧形窗楣
    const R = 1.6, cy = top + d + 0.13 - R, a0 = Math.asin((w / 2 + 0.28) / R);
    const seg = new T.Shape(); seg.moveTo(x - w / 2 - 0.28, top + d); seg.lineTo(x + w / 2 + 0.28, top + d);
    seg.absarc(x, cy, R, Math.PI / 2 - a0, Math.PI / 2 + a0, false);
    extrude(p, seg, 0, 0.15, M.carve, 16);
  } else if (k !== 5) {
    // 三、四层：平檐窗楣
    bx(p, x - w / 2 - 0.26, x + w / 2 + 0.26, top + d, top + d + 0.14, 0, 0.17, M.carve);
  }
  if (k === 1 || k === 4) return;            // 通长阳台层不需要窗台
  if (k !== 5 && k !== 2 && k !== 3) bx(p, x - w / 2 - 0.18, x + w / 2 + 0.18, y0 - 0.1, y0, 0, 0.14, M.carve);
}
// 铁艺栏杆：两道扶手 + alpha 镂空花格面片（沿 x 方向）
function railX(p, M, x0, x1, y, z, h = 0.92) {
  const L = x1 - x0, g = new T.PlaneGeometry(L, h - 0.1), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 0.46);
  const pane = mesh(p, g, M.railing, false); pane.position.set((x0 + x1) / 2, y + 0.04 + (h - 0.1) / 2, z);
  bx(p, x0, x1, y + h - 0.06, y + h + 0.02, z - 0.045, z + 0.045, M.iron);
  bx(p, x0, x1, y, y + 0.05, z - 0.025, z + 0.025, M.iron);
  return pane;
}
function railZ(p, M, x, z0, z1, y, h = 0.92) {
  const g = new T.Group(); g.position.set(x, 0, (z0 + z1) / 2); g.rotation.y = Math.PI / 2; p.add(g);
  railX(g, M, -(z1 - z0) / 2, (z1 - z0) / 2, y, 0, h);
}
// 阳台托座：侧面 S 形轮廓
function bracket(p, M, x, y) {
  const s = new T.Shape(); s.moveTo(0, -0.02); s.lineTo(-0.82, -0.02);
  s.quadraticCurveTo(-0.3, -0.12, -0.16, -0.6); s.lineTo(0, -0.62); s.lineTo(0, -0.02);
  const g = new T.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -0.08); g.rotateY(Math.PI / 2);
  const o = mesh(p, g, M.carve); o.position.set(x, y, 0); return o;
}
function carriageDoor(p, M) {
  const x = BAYS.front[3], w = DOOR.w, top = DOOR.top, sp = top - w / 2, z = -0.4;
  // 门扇：深色木，上部拱形扇窗
  const leaf = new T.Shape(); opening(leaf, x, -0.18, w, sp + 0.18, false);
  extrude(p, leaf, z, z + 0.06, M.wood);
  const fan = new T.Shape(); fan.moveTo(x - w / 2, sp); fan.lineTo(x + w / 2, sp); fan.absarc(x, sp, w / 2, 0, Math.PI, false);
  glassPane(p, M, new T.ShapeGeometry(fan, 20), M.coreGlass, z + 0.02, true);
  for (let i = 1; i < 6; i++) {
    const a = i * Math.PI / 6, r = w / 2, bar = bx(p, -r / 2, r / 2, -0.025, 0.025, z + 0.06, z + 0.1, M.iron);
    bar.position.set(x + Math.cos(a) * r / 2, sp + Math.sin(a) * r / 2, z + 0.08); bar.rotation.z = a;
  }
  bx(p, x - w / 2, x + w / 2, sp - 0.06, sp + 0.06, z, z + 0.12, M.wood);
  bx(p, x - 0.03, x + 0.03, -0.18, sp - 0.06, z, z + 0.1, M.iron);
  for (const sx of [-1, 1]) {
    const cx = x + sx * w / 4;
    for (const [a, b] of [[0.25, 0.95], [1.15, sp - 0.25]]) bx(p, cx - w / 4 + 0.16, cx + w / 4 - 0.16, a, b, z + 0.06, z + 0.11, M.wood);
    const knob = mesh(p, new T.SphereGeometry(0.06, 10, 8), M.brass); knob.position.set(x + sx * 0.14, 1.15, z + 0.14);
  }
  // 门套：宽拱圈 + 大拱心石
  const s = opening(new T.Shape(), x, -0.18, w + 0.4, top + 0.2 + 0.18, true);
  s.holes.push(opening(new T.Path(), x, -0.18 + 0.001, w, top + 0.18 - 0.002, true));
  extrude(p, s, 0, 0.08, M.carve, 24);
  bx(p, x - 0.2, x + 0.2, top - 0.08, top + 0.42, 0, 0.16, M.carve);
}

// ——— 一个立面（墙 + 窗 + 阳台），局部坐标 ———
function rusticShape(side) {
  const h = side.half, y0 = 0.38, y1 = H - 0.16, s = new T.Shape();
  if (side.name === 'front') {
    const x = BAYS.front[3], l = x - DOOR.w / 2 - 0.2, r = x + DOOR.w / 2 + 0.2, sp = DOOR.top - DOOR.w / 2;
    s.moveTo(-h, y0); s.lineTo(l, y0); s.lineTo(l, sp); s.absarc(x, sp, DOOR.w / 2 + 0.2, Math.PI, 0, true); s.lineTo(r, y0); s.lineTo(h, y0);
  } else { s.moveTo(-h, y0); s.lineTo(h, y0); }
  s.lineTo(h, y1); s.lineTo(-h, y1); s.lineTo(-h, y0);
  for (const x of BAYS[side.name]) if (!isDoor(side, x, 0)) s.holes.push(opening(new T.Path(), x, 0.42, WIN.archW + 0.32, WIN.archTop + 0.16 - 0.42, true));
  return s;
}
function facadeSide(p, M, side) {
  extrude(p, wallShape(side), -ENV.t, 0, M.stone);
  // 底层横向粗面石饰面（薄贴面，压在墙面外 3cm）
  extrude(p, rusticShape(side), 0, 0.03, M.rustic, 24);
  for (let k = 0; k < 6; k++) for (const x of BAYS[side.name]) {
    if (isDoor(side, x, k)) { carriageDoor(p, M); continue; }
    glazing(p, M, side, x, k); surround(p, M, side, x, k);
    if (k === 0) railX(p, M, x - WIN.archW / 2, x + WIN.archW / 2, 0.4, -0.12, 0.62);
  }
  const h = side.half, inset = side.name === 'front' || side.name === 'back' ? 0.22 : 0.3;
  for (const k of BALCONY) {
    const y = levelY(k), x0 = -h + inset, x1 = h - inset;
    bx(p, x0, x1, y - 0.02, y + 0.2, 0, 0.95, M.carve);
    bx(p, x0 - 0.03, x1 + 0.03, y - 0.06, y + 0.02, 0, 0.99, M.carve);
    railX(p, M, x0 + 0.05, x1 - 0.05, y + 0.2, 0.88);
    for (const sx of [x0 + 0.05, x1 - 0.05]) railZ(p, M, sx, 0.02, 0.88, y + 0.2);
    for (const x of BAYS[side.name]) for (const dx of [-1.02, 1.02]) bracket(p, M, x + dx, y - 0.02);
  }
  for (const k of [2, 3, 5]) for (const x of BAYS[side.name]) {
    const y = levelY(k);
    bx(p, x - 0.95, x + 0.95, y + 0.12, y + 0.3, 0, 0.34, M.carve);
    railX(p, M, x - 0.9, x + 0.9, y + 0.3, 0.29, 0.86);
    for (const dx of [-0.6, 0.6]) bracket(p, M, x + dx, y + 0.12).scale.set(1, 0.4, 0.4);
  }
}

// ——— 孟莎层的老虎窗（k=6）与牛眼窗（k=7） ———
const DORMER = { w: 2.0, h: 2.75, win: 1.25, sill: 0.28, winH: 2.12 };
function dormer(p, M, side, x) {
  const D = DORMER, y0 = CORNICE.y1, top = y0 + D.h, w = D.w, wy = y0 + D.sill;
  const front = new T.Shape(); front.moveTo(x - w / 2, y0); front.lineTo(x + w / 2, y0); front.lineTo(x + w / 2, top); front.lineTo(x - w / 2, top); front.lineTo(x - w / 2, y0);
  front.holes.push(opening(new T.Path(), x, wy, D.win, D.winH, true));
  // 孟莎底部喇叭口外凸 0.64，老虎窗正面要站在它前面（压在檐口上）
  extrude(p, front, 0.4, 0.7, M.stone, 24);
  // 两片侧墙 + 顶板：中间是通到窗的空腔（剖开后从里面能看穿）
  for (const sx of [-1, 1]) bx(p, x + sx * (w / 2 - 0.05), x + sx * (D.win / 2 + 0.02), y0, top, -0.42, 0.4, M.stone);
  bx(p, x - w / 2 + 0.05, x + w / 2 - 0.05, top - 0.25, top, -0.42, 0.4, M.stone);
  bx(p, x - w / 2 + 0.05, x + w / 2 - 0.05, y0, wy, -0.42, 0.4, M.stone);
  bx(p, x - w / 2 - 0.02, x + w / 2 + 0.02, top, top + 0.3, -0.42, 0.3, M.slate);
  // 弧形山花 + 两侧涡卷托
  const ped = new T.Shape(); ped.moveTo(x - w / 2 - 0.12, top); ped.lineTo(x + w / 2 + 0.12, top);
  ped.absarc(x, top - 0.9, Math.hypot(w / 2 + 0.12, 0.9), Math.atan2(0.9, w / 2 + 0.12), Math.PI - Math.atan2(0.9, w / 2 + 0.12), false);
  extrude(p, ped, 0.3, 0.78, M.carve);
  for (const sx of [-1, 1]) {
    bx(p, x + sx * (w / 2 - 0.1) - 0.12, x + sx * (w / 2 - 0.1) + 0.12, y0, top, 0.7, 0.76, M.carve);
    const sc = mesh(p, new T.CylinderGeometry(0.17, 0.17, 0.12, 16), M.carve); sc.rotation.x = Math.PI / 2; sc.position.set(x + sx * (w / 2 - 0.1), y0 + 0.2, 0.78);
  }
  const ar = opening(new T.Shape(), x, wy - 0.12, D.win + 0.26, D.winH + 0.25, true);
  ar.holes.push(opening(new T.Path(), x, wy, D.win, D.winH, true));
  extrude(p, ar, 0.7, 0.75, M.carve, 24);
  const m = isCore(side, x) ? M.coreGlass : M.glass[6];
  glassPane(p, M, new T.ShapeGeometry(opening(new T.Shape(), x, wy, D.win, D.winH, true), 18), m, 0.46, side.name === 'front');
  sash(p, M, x, wy, D.win, D.winH, true, 0.47);
  bx(p, x - w / 2 - 0.08, x + w / 2 + 0.08, y0, y0 + 0.12, 0.3, 0.86, M.carve);
}
const OEIL = { y: levelY(7) + 1.65, r: 0.4 };
function oeil(p, M, side, x) {
  const y = OEIL.y, o = mansardOffset(y);
  const c = mesh(p, new T.CylinderGeometry(0.56, 0.56, 0.62, 28, 1, true), M.zinc); c.rotation.x = Math.PI / 2; c.position.set(x, y, o + 0.1);
  const hood = mesh(p, new T.CylinderGeometry(0.66, 0.66, 0.74, 28, 1, false, -Math.PI / 2, Math.PI), M.zinc);
  hood.rotation.x = Math.PI / 2; hood.position.set(x, y + 0.04, o + 0.12);
  const r = mesh(p, new T.TorusGeometry(0.46, 0.1, 10, 32), M.carve); r.position.set(x, y, o + 0.42);
  bx(p, x - 0.09, x + 0.09, y + 0.42, y + 0.66, o + 0.38, o + 0.5, M.carve);
  const m = isCore(side, x) ? M.coreGlass : M.glass[7];
  glassPane(p, M, new T.CircleGeometry(OEIL.r, 28).translate(x, y, 0), m, o + 0.36, side.name === 'front');
  const cross = [[0.06, 0.8], [0.8, 0.06]];
  for (const [w, h] of cross) bx(p, x - w / 2, x + w / 2, y - h / 2, y + h / 2, o + 0.37, o + 0.4, M.frame);
}
// 转角壁柱带：石材层四角的分块凸带（静态，归侧立面）
function quoins(st, M) {
  for (let j = 0, y = H + 0.12; y < CORNICE.y0 - 0.1; j++, y += 0.5) {
    const y1 = Math.min(y + 0.44, CORNICE.y0), wf = 0.58, ws = 0.62, e = 0.045;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      bx(st, sx * ENV.x, sx * (ENV.x - wf), y, y1, sz * ENV.z, sz * (ENV.z + e), M.quoin);
      bx(st, sx * (ENV.x + e), sx * ENV.x, y, y1, sz * (ENV.z + e), sz * (ENV.z - ws), M.quoin);
    }
  }
}
// 正立面板内侧衬里：各户墙色，孟莎层衬在屋面后面（遮住老虎窗的背面）
function lining(p, M) {
  const part = (x0, x1, y0, y1, holes, m, z) => {
    const s = new T.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0);
    s.holes.push(...holes); const g = mesh(p, new T.ShapeGeometry(s, 18), m, false); g.position.z = z;
  };
  const px = 3.3, bays = BAYS.front;
  for (let k = 0; k < 6; k++) {
    const y = levelY(k), holes = bays.filter((x) => x < px).map((x) => k === 0
      ? opening(new T.Path(), x, 0.4, WIN.archW, WIN.archTop - 0.4, true)
      : opening(new T.Path(), x, y + WIN.sill, WIN.w, WIN.head - WIN.sill, false));
    part(-S, px, Math.max(y, -0.18), y + H, holes, M.wall[k], -ENV.t - 0.006);
  }
  const zM = -0.45, y6 = CORNICE.y1;
  for (const [k, y0, y1] of [[6, y6, levelY(7)], [7, levelY(7), ROOF_Y]]) for (const [x0, x1, m] of [[-S, px, M.wall[k]], [px, S, M.lining]]) {
    const holes = bays.filter((x) => x > x0 && x < x1).map((x) => k === 6
      ? opening(new T.Path(), x, y6 + DORMER.sill, DORMER.win, DORMER.winH, true)
      : new T.Path().absarc(x, OEIL.y, OEIL.r + 0.02, 0, Math.PI * 2, false));
    part(x0, x1, y0, y1, holes, m, zM);
  }
}

// ——— 屋顶：上部锌皮缓坡、平顶、烟囱、穹顶 ———
function roof(st, M) {
  const top = MANSARD.terrasson, last = PROFILE.at(-1);
  skin(st, [last, [top.o, top.y]], 'full', M.zinc);
  bx(st, -X(top.o), X(top.o), top.y - 0.08, top.y + 0.02, -Z(top.o), Z(top.o), M.zinc);
  band(st, st, last[1] - 0.05, last[1] + 0.1, last[0] - 0.02, last[0] + 0.1, M.zinc);   // 折线处的锌皮卷边
  for (const [x, z] of [[-5.5, -1.7], [5.3, -1.7]]) {
    bx(st, x - 0.65, x + 0.65, ROOF_Y, top.y + 1.5, z - 0.42, z + 0.42, M.brick);
    bx(st, x - 0.75, x + 0.75, top.y + 1.5, top.y + 1.68, z - 0.52, z + 0.52, M.carve);
    for (const dx of [-0.42, -0.14, 0.14, 0.42]) {
      const pot = mesh(st, new T.CylinderGeometry(0.09, 0.11, 0.5, 10), M.pot); pot.position.set(x + dx, top.y + 1.93, z);
    }
  }
  return dome(st, M, top.y);
}
function dome(st, M, y0) {
  const d = new T.Group(); d.position.set(0, y0, 0.2); st.add(d);
  bx(d, -2.25, 2.25, 0, 0.45, -2.25, 2.25, M.stone);
  const cyl = (r0, r1, h, y, m, seg = 40) => { const o = mesh(d, new T.CylinderGeometry(r1, r0, h, seg), m); o.position.y = y + h / 2; return o; };
  cyl(1.85, 1.85, 1.5, 0.45, M.stone);
  cyl(2.05, 2.05, 0.22, 1.95, M.carve);
  const shell = mesh(d, new T.SphereGeometry(1.95, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.slate);
  shell.position.y = 2.17; shell.scale.y = 1.2;
  cyl(0.42, 0.42, 0.7, 4.45, M.carve, 16);
  const cap = mesh(d, new T.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.gold); cap.position.y = 5.15;
  cyl(0.08, 0.0, 0.8, 5.6, M.gold, 8);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, g = new T.Group(); g.rotation.y = a; d.add(g);
    const ring = mesh(g, new T.TorusGeometry(0.42, 0.08, 8, 28), M.gold); ring.position.set(0, 1.2, 1.88);
    const gl = mesh(g, new T.CircleGeometry(0.38, 24), M.coreGlass, false); gl.position.set(0, 1.2, 1.86);
  }
  return d;
}

// ——— 正立面板转开时露出的剖面：孟莎层两侧空腔与屋顶的切口封板（静态，合上时藏在正立面后面） ———
function cutFaces(st, M) {
  const pts = [[ENV.iz - 0.08, STONE_TOP], ...PROFILE.map(([o, y]) => [Z(o), y]), [ENV.iz - 0.08, ROOF_Y + 0.2]];
  for (const sx of [-1, 1]) {
    const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z, y)));
    const g = mesh(st, new T.ShapeGeometry(s), M.lining);
    g.rotation.y = -Math.PI / 2; g.position.x = sx * (S + 0.005);
  }
  bx(st, -S, S, ROOF_Y - 0.2, ROOF_Y + 0.18, ENV.iz - 0.08, Z(PROFILE.at(-1)[0]) - 0.02, M.lining);
}

export function buildExterior(architecture, facade, gray = false) {
  const M = exteriorMaterials(gray);
  // 正立面内容统一用世界坐标书写：facade 组在铰链处，内层组反向平移回世界原点
  const fw = new T.Group(); fw.position.set(-facade.position.x, -facade.position.y, -facade.position.z); facade.add(fw);
  for (const side of SIDES) {
    const parent = side.name === 'front' ? fw : architecture;
    const g = new T.Group(); g.position.set(...side.pos); g.rotation.y = side.rot; parent.add(g);
    facadeSide(g, M, side);
    for (const x of BAYS[side.name]) { dormer(g, M, side, x); oeil(g, M, side, x); }
  }
  // 水平带：勒脚、首层顶腰线、各层楼面线、檐口叠涩
  const door = [[BAYS.front[3] - DOOR.w / 2 - 0.02, BAYS.front[3] + DOOR.w / 2 + 0.02]];
  band(architecture, fw, -0.18, 0.38, 0, 0.08, M.rustic, door);
  band(architecture, fw, H - 0.16, H + 0.12, 0, 0.16, M.carve);
  for (const k of [2, 3, 5]) band(architecture, fw, levelY(k) - 0.06, levelY(k) + 0.04, 0, 0.07, M.carve);
  const c = CORNICE;
  band(architecture, fw, c.y0, c.y0 + 0.14, 0, 0.1, M.carve);
  band(architecture, fw, c.y0 + 0.14, c.y0 + 0.4, 0, 0.24, M.carve);
  band(architecture, fw, c.y0 + 0.4, c.y1 - 0.12, -ENV.t, 0.56, M.carve);
  band(architecture, fw, c.y1 - 0.12, c.y1, -ENV.t, c.out, M.carve);
  // 孟莎屋面
  skin(architecture, PROFILE, 'static', M.slate);
  skin(fw, PROFILE, 'front', M.slate);
  cutFaces(architecture, M);
  quoins(architecture, M);
  const fl = new T.Group(); fl.position.z = ENV.z; fw.add(fl); lining(fl, M);   // 衬里用正立面局部坐标
  const domeGroup = roof(architecture, M);
  return { M, dome: domeGroup };
}
