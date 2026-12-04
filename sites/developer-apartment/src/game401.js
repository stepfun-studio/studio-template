// 401 游戏制作人：关卡溢出屏幕。
// 整间房在后期里被画成像素画（post.js · room401）。桌上的显示器开着关卡编辑器，只有一块起点砖和一个小人；
// 共创时刻：像素小精灵跳进屏幕 → 关卡从左到右自己长出来 → 砖块、水管、金币、云、旗杆一块块飞出屏幕，
// 铺进真实的房间（屏幕上每一格都对应房间里的一块，按同一张侧视图换算）→ 主角跳出屏幕跑完整关 → COURSE CLEAR。
// 镜头在共创时自动推到屏幕前、再退成正侧视（整间房像一屏横版游戏），播完回到原来的视角。
// 走进房间就是玩家：空格跳、踩砖、吃金币、顶问号砖、踩小怪、摸旗杆；左上角血条金币，右上角小地图。
import * as T from 'three';
import { material } from './primitives.js';

// ——— 尺寸（米，房间局部坐标）———
// 房间内皮 x -7.68…3.19 · z -3.69…3.9（前沿开口）· 墙高 3.2 · 门在右隔墙 z 1.4…3.6
// 一格 0.4 m（一级台阶高）。书桌 2.6×0.9（真实 1.6，放大当舞台）· 显示器 1.7×0.96（真实 34″ 0.8×0.34）
// 主角 0.9 m（两格高，经典比例）· 电竞椅座高 0.48 · 街机 0.7×1.75×0.75
const WALL = { z: -3.655, x0: -7.655, x1: 3.165, h: 3.2, front: 3.9 };
const CELL = 0.4;
const SCREEN = { x: -3.6, y: 1.33, z: -3.21, w: 1.7, h: 0.96 };
// 屏幕画布 256×144；关卡侧视按 35 px/m 画上去（一格 14 px），底部 10 px 是"地板"
const CV = { w: 256, h: 144, ppm: 35, floor: 10 };
CV.x0 = -0.4 - CV.w / 2 / CV.ppm;
const SC = (SCREEN.w / CV.w) * CV.ppm;                 // 关卡 → 屏幕的缩放（≈0.232）
const ROW = -1.2;                                     // 主跑道的 z（两排砖 -1.4 / -1.0）
const POLE = { x: 2.8, z: ROW, y0: 1.2, y1: 3.0 };
const TL = {
  cam: 0.9, dive: 1.0, diveEnd: 1.4, grow: 1.5, growEnd: 3.3, camOut: 3.5, camOutEnd: 4.7,
  spill: 3.9, spillEnd: 6.3, fly: 0.7, back: 6.3, hero: 6.5, bump: 8.62, stomp: 9.45,
  pole: 11.3, poleEnd: 11.85, clear: 11.9, fw: 12.0, reset: 12.9, camBack: 12.7, end: 13.8, pre: 0.8,
};

const PAL = {
  ink: '#17131f', deep: '#2b2740', wall: '#3c3858', floor: '#5e5574', lilac: '#8b7f9e', pale: '#c9c1d6', white: '#f4f1e8',
  gold: '#f2d066', orange: '#e0912f', brick: '#c25a35', brown: '#6e3524', skin: '#f0b88a', red: '#d8453a', blue: '#3a5fcf',
  green: '#45b25e', dgreen: '#1f6b46', sky: '#6cc0ee', grey: '#9a93a8', wood: '#b07a4e',
};
export const PALETTE_401 = ['ink', 'deep', 'wall', 'floor', 'lilac', 'pale', 'white', 'gold', 'orange', 'brick', 'brown', 'skin', 'red', 'blue', 'green', 'dgreen', 'sky', 'grey', 'wood'].map((k) => PAL[k]).concat(['#ffffff']);

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, t) => clamp01((t - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out3 = (t) => 1 - Math.pow(1 - t, 3);
const back = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const V = (x, y, z) => new T.Vector3(x, y, z);
const r3 = (x) => Math.round(x * 1000) / 1000;
const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };

// ================= 像素字（3×5）与像素画 =================
const FONT = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3],
  H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 5, 5, 5], N: [6, 5, 5, 5, 5],
  O: [2, 5, 5, 5, 2], P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7],
  V: [5, 5, 5, 5, 2], W: [5, 5, 5, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2], Z: [7, 1, 2, 4, 7],
  0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [6, 1, 2, 4, 7], 3: [6, 1, 2, 1, 6], 4: [5, 5, 7, 1, 1], 5: [7, 4, 6, 1, 6], 6: [3, 4, 7, 5, 7],
  7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 6], '-': [0, 0, 7, 0, 0], '×': [0, 5, 2, 5, 0], '!': [2, 2, 2, 0, 2], '?': [6, 1, 2, 0, 2],
  '.': [0, 0, 0, 0, 2], ':': [0, 2, 0, 2, 0], '>': [4, 2, 1, 2, 4], ' ': [0, 0, 0, 0, 0],
};
function ptext(g, str, x, y, s, col, align = 'left') {
  const w = str.length * 4 * s - s;
  let cx = align === 'center' ? Math.round(x - w / 2) : align === 'right' ? x - w : x;
  g.fillStyle = col;
  for (const ch of str) {
    const rows = FONT[ch] || FONT[' '];
    rows.forEach((bits, r) => { for (let c = 0; c < 3; c++) if (bits & (4 >> c)) g.fillRect(cx + c * s, y + r * s, s, s); });
    cx += 4 * s;
  }
}
// 字符画：每个字符一个像素，'.' 透明
function sprite(g, rows, x, y, s, map) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.' && map[ch]) { g.fillStyle = map[ch]; g.fillRect(x + i * s, y + j * s, s, s); } }));
}
const HEART = ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
const COIN = ['.ggg.', 'gwgg.', 'gwggo', 'gwggo', 'gwggo', '.ggo.'].map((r) => r.padEnd(5, '.'));
const HERO = ['..rrrr..', '.rrrrrrr', '.bbsss..', 'bsbssss.', '.ssss...', '..rbbr..', '.rrbbrr.', 'ssbbbbss', '..bbbb..', '.bb..bb.', 'nn....nn'];
const GOOMBA = ['...nn...', '..nnnn..', '.nwnnwn.', 'nnwknwkn', 'nnnnnnnn', '.nnnnnn.', '..ssss..', '.kk..kk.'];
const SPIRIT = ['.cc.', 'cwwc', 'ckkc', '.cc.'];
const CMAP = { r: PAL.red, b: PAL.blue, s: PAL.skin, n: PAL.brown, w: PAL.white, k: PAL.ink, g: PAL.gold, o: PAL.orange, c: '#7fe7ff' };

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw?.(g, w, h); return c; }
function ntex(c) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; return t; }
const rect = (g, col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };

// 16×16 砖块贴图
const TILE_ART = {
  brick: (g) => {
    rect(g, PAL.brick, 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) {
      const y = r * 4; rect(g, '#e0794a', 0, y, 16, 1); rect(g, PAL.brown, 0, y + 3, 16, 1);
      for (const x of r % 2 ? [3, 11] : [7, 15]) rect(g, PAL.brown, x, y, 1, 3);
    }
  },
  hard: (g) => {
    rect(g, '#b06a3e', 0, 0, 16, 16); rect(g, '#e7a463', 0, 0, 16, 2); rect(g, '#e7a463', 0, 0, 2, 16);
    rect(g, PAL.brown, 0, 14, 16, 2); rect(g, PAL.brown, 14, 0, 2, 16); rect(g, '#d08850', 4, 4, 8, 8); rect(g, PAL.brown, 11, 4, 1, 8); rect(g, PAL.brown, 4, 11, 8, 1);
  },
  ground: (g) => {
    rect(g, '#c87a45', 0, 0, 16, 16); rect(g, PAL.green, 0, 0, 16, 3); rect(g, PAL.dgreen, 0, 3, 16, 1);
    for (const [x, y] of [[3, 7], [10, 6], [6, 11], [13, 12], [1, 13]]) { rect(g, PAL.brown, x, y, 2, 1); rect(g, '#e7a463', x, y - 1, 1, 1); }
    rect(g, PAL.brown, 0, 15, 16, 1);
  },
  q: (g) => {
    rect(g, '#f2b233', 0, 0, 16, 16); rect(g, '#8a5a1a', 0, 15, 16, 1); rect(g, '#8a5a1a', 15, 0, 1, 16); rect(g, '#fff1c0', 0, 0, 15, 1); rect(g, '#fff1c0', 0, 0, 1, 15);
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) rect(g, '#8a5a1a', x, y, 1, 1);
    sprite(g, ['.qqq.', 'qq.qq', '...qq', '..qq.', '..q..', '.....', '..q..'], 6, 4, 1, { q: '#8a5a1a' });
    sprite(g, ['.qqq.', 'qq.qq', '...qq', '..qq.', '..q..', '.....', '..q..'], 5, 3, 1, { q: '#fff1c0' });
  },
  used: (g) => {
    rect(g, '#8a6a4a', 0, 0, 16, 16); rect(g, '#4a3426', 0, 15, 16, 1); rect(g, '#4a3426', 15, 0, 1, 16);
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) rect(g, '#4a3426', x, y, 1, 1);
  },
};
const tileMats = {};
function tileMat(kind) {
  if (!tileMats[kind]) { const t = ntex(canvas(16, 16, TILE_ART[kind])); tileMats[kind] = new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.22, roughness: 0.9 }); }
  return tileMats[kind];
}
const flat = (c, o = {}) => material(c, { flatShading: true, ...o });

// ——— 几何小工具 ———
function mesh(p, geo, mat, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, mat?.isMaterial ? mat : flat(mat)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
const bx = (p, x, y, z, w, h, d, c) => mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
const cyl = (p, x, y, z, rt, rb, h, c, seg = 8) => mesh(p, new T.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
function group(p, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; }
function rodTo(p, a, b, r, c) { const d = b.clone().sub(a), m = cyl(p, 0, 0, 0, r, r, d.length(), c, 6); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; }
function paper(p, w, h, c, glow = 0.3) { const t = ntex(c); return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: glow, roughness: 0.9 })); }

// ================= 家具（低多边形）=================
function desk(p) {
  const x = SCREEN.x, z = -3.15, top = PAL.wood, leg = PAL.deep;
  bx(p, x, 0.735, z, 2.6, 0.05, 0.9, top);
  for (const sx of [-1.22, 1.22]) for (const sz of [-0.38, 0.38]) bx(p, x + sx, 0.355, z + sz, 0.06, 0.71, 0.06, leg);
  bx(p, x, 0.62, z - 0.38, 2.4, 0.12, 0.03, leg);
}
function monitor(p, screenTex) {
  const x = SCREEN.x;
  bx(p, x, 0.77, -3.3, 0.46, 0.02, 0.26, PAL.deep);
  bx(p, x, 0.96, -3.33, 0.08, 0.38, 0.05, PAL.deep);
  bx(p, x, SCREEN.y, -3.245, SCREEN.w + 0.07, SCREEN.h + 0.07, 0.06, '#1e1b28');
  bx(p, x, SCREEN.y - SCREEN.h / 2 - 0.028, -3.212, 0.12, 0.012, 0.006, PAL.green);          // 电源灯
  const scr = new T.Mesh(new T.PlaneGeometry(SCREEN.w, SCREEN.h), new T.MeshBasicMaterial({ map: screenTex }));
  scr.position.set(x, SCREEN.y, SCREEN.z); scr.userData.noBatch = true; p.add(scr);
  return scr;
}
function consoleSet(p) {
  const x = -2.55, z = -3.2;
  bx(p, x, 0.81, z, 0.42, 0.11, 0.3, PAL.pale);
  bx(p, x, 0.868, z + 0.05, 0.42, 0.008, 0.1, PAL.wall);
  bx(p, x + 0.12, 0.83, z + 0.152, 0.05, 0.02, 0.006, PAL.red);
  bx(p, x - 0.1, 0.83, z + 0.152, 0.08, 0.02, 0.006, PAL.wall);
  // 插着的卡带
  bx(p, x, 0.93, z - 0.05, 0.22, 0.14, 0.03, PAL.grey);
  const lab = paper(p, 0.16, 0.08, canvas(16, 8, (g) => { rect(g, PAL.red, 0, 0, 16, 8); ptext(g, '4-1', 2, 2, 1, PAL.white); }), 0.2);
  lab.position.set(x, 0.945, z - 0.034); p.add(lab);
  // 手柄 + 线
  const cx = -3.0, cz = -2.86;
  bx(p, cx, 0.775, cz, 0.26, 0.035, 0.11, PAL.pale);
  bx(p, cx - 0.07, 0.795, cz, 0.06, 0.01, 0.018, PAL.ink); bx(p, cx - 0.07, 0.795, cz, 0.018, 0.01, 0.06, PAL.ink);
  for (const dx of [0.05, 0.09]) cyl(p, cx + dx, 0.797, cz + (dx === 0.05 ? 0.01 : -0.01), 0.014, 0.014, 0.012, PAL.red, 8);
  rodTo(p, V(cx + 0.13, 0.775, cz - 0.02), V(x - 0.21, 0.79, z + 0.06), 0.006, PAL.ink);
}
function snacks(p) {
  // 薯片袋（斜靠）+ 奶茶
  const bag = bx(p, -4.55, 0.88, -3.25, 0.22, 0.26, 0.07, PAL.orange); bag.rotation.set(-0.25, 0.3, 0.08);
  const lab = paper(p, 0.14, 0.1, canvas(14, 10, (g) => { rect(g, PAL.red, 0, 0, 14, 10); ptext(g, 'YUM', 1, 3, 1, PAL.gold); }), 0.2);
  lab.position.set(0, 0, 0.036); bag.add(lab);
  cyl(p, -4.2, 0.84, -2.95, 0.05, 0.042, 0.16, '#e8d5b0', 10);
  cyl(p, -4.2, 0.925, -2.95, 0.054, 0.054, 0.012, PAL.white, 10);
  rodTo(p, V(-4.2, 0.92, -2.95), V(-4.18, 1.03, -2.97), 0.007, PAL.red);
  for (const [dx, dz] of [[-0.02, 0.01], [0.015, -0.015], [0.02, 0.02]]) bx(p, -4.2 + dx, 0.78, -2.95 + dz, 0.018, 0.018, 0.018, PAL.ink);
}
function chair(p) {
  const c = group(p, -4.75, 0, -2.25); c.rotation.y = 0.65;
  bx(c, 0, 0.48, 0, 0.56, 0.1, 0.56, PAL.ink); bx(c, 0, 0.495, 0, 0.36, 0.1, 0.5, PAL.red);
  bx(c, 0, 0.98, 0.27, 0.52, 0.86, 0.09, PAL.ink); bx(c, 0, 1.0, 0.22, 0.26, 0.7, 0.02, PAL.red);
  bx(c, 0, 1.32, 0.25, 0.3, 0.14, 0.1, PAL.red);
  for (const s of [-1, 1]) { bx(c, s * 0.3, 0.66, 0.02, 0.05, 0.05, 0.36, PAL.ink); bx(c, s * 0.3, 0.57, 0.15, 0.04, 0.16, 0.04, PAL.ink); }
  cyl(c, 0, 0.26, 0, 0.03, 0.03, 0.42, PAL.grey, 6);
  for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; rodTo(c, V(0, 0.07, 0), V(Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3), 0.02, PAL.ink); }
}
function lounge(p) {
  // 前左：懒人沙发、街机地毯、矮柜 + CRT 电视 + 一排卡带
  const rug = paper(p, 2.4, 1.8, canvas(12, 9, (g) => { for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) rect(g, (i + j) % 2 ? PAL.red : PAL.white, i, j); rect(g, PAL.ink, 0, 0, 12, 1); rect(g, PAL.ink, 0, 8, 12, 1); }), 0.15);
  rug.rotation.x = -Math.PI / 2; rug.position.set(-5.9, 0.006, 2.1); rug.receiveShadow = true; p.add(rug);
  const bag = mesh(p, new T.IcosahedronGeometry(0.55, 1), PAL.blue, -6.35, 0.3, 2.35); bag.scale.set(1, 0.58, 1);
  const dent = mesh(p, new T.IcosahedronGeometry(0.3, 1), '#2f4fae', -6.3, 0.5, 2.3); dent.scale.set(1, 0.4, 1);
  const cab = group(p, -7.35, 0, 0.5);
  bx(cab, 0, 0.3, 0, 0.5, 0.6, 1.6, PAL.wall); bx(cab, 0.252, 0.3, 0, 0.005, 0.5, 1.5, PAL.deep);
  const cols = [PAL.red, PAL.blue, PAL.gold, PAL.green, PAL.pale, PAL.orange, PAL.red, PAL.lilac];
  cols.forEach((c, i) => bx(cab, 0.05, 0.665, -0.72 + i * 0.075, 0.2, 0.13, 0.05, c));
  // CRT
  bx(cab, 0.0, 0.82, 0.4, 0.46, 0.42, 0.5, PAL.grey); bx(cab, -0.12, 0.82, 0.4, 0.22, 0.3, 0.36, PAL.lilac);
  const crt = paper(p, 0.36, 0.28, canvas(18, 14, (g) => { rect(g, '#1d2b53', 0, 0, 18, 14); sprite(g, HEART, 5, 4, 1, { r: PAL.red }); ptext(g, '1UP', 3, 1, 1, PAL.white); }), 0.9);
  crt.rotation.y = Math.PI / 2; crt.position.set(0.232, 0.84, 0.4); cab.add(crt);
}
function arcade(p) {
  // 后墙右角：街机（屏幕斜放、摇杆、跑马灯）
  const g = group(p, 2.5, 0, -3.22);
  for (const s of [-1, 1]) bx(g, s * 0.33, 0.875, 0, 0.04, 1.75, 0.75, PAL.red);
  bx(g, 0, 0.45, 0.05, 0.62, 0.9, 0.62, PAL.ink); bx(g, 0, 1.55, -0.12, 0.62, 0.4, 0.5, PAL.ink);
  bx(g, 0, 0.92, 0.25, 0.66, 0.06, 0.32, PAL.wall);
  cyl(g, -0.12, 0.98, 0.26, 0.012, 0.012, 0.08, PAL.ink, 6); mesh(g, new T.IcosahedronGeometry(0.035, 0), PAL.red, -0.12, 1.03, 0.26);
  for (const [dx, c] of [[0.06, PAL.gold], [0.14, PAL.green], [0.22, PAL.blue]]) cyl(g, dx, 0.955, 0.26, 0.022, 0.022, 0.02, c, 8);
  const scr = paper(p, 0.5, 0.4, canvas(25, 20, (q) => { rect(q, '#1d2b53', 0, 0, 25, 20); ptext(q, 'INSERT', 1, 3, 1, PAL.white); ptext(q, 'COIN', 5, 10, 1, PAL.gold); }), 0.9);
  scr.position.set(0, 1.25, 0.12); scr.rotation.x = -0.35; g.add(scr);
  bx(g, 0, 1.25, 0.08, 0.6, 0.5, 0.04, PAL.ink).rotation.x = -0.35;
  const mq = paper(p, 0.62, 0.2, canvas(31, 10, (q) => { rect(q, PAL.gold, 0, 0, 31, 10); ptext(q, 'ARCADE', 4, 3, 1, PAL.red); }), 0.85);
  mq.position.set(0, 1.66, 0.135); g.add(mq);
  bx(g, 0, 1.79, -0.05, 0.7, 0.04, 0.6, PAL.red);
}
function walls(p) {
  // 左墙：三张关卡草图（铅笔画在方格纸上）
  const sketch = (seed) => canvas(64, 48, (g) => {
    rect(g, PAL.white, 0, 0, 64, 48);
    g.fillStyle = '#c9d8ee'; for (let x = 0; x < 64; x += 4) g.fillRect(x, 0, 1, 48); for (let y = 0; y < 48; y += 4) g.fillRect(0, y, 64, 1);
    const ink = PAL.wall;
    rect(g, ink, 0, 40, 64 - seed * 8, 1); rect(g, ink, 64 - seed * 8 + 8, 40, 64, 1);
    for (let i = 0; i < 3 + seed; i++) g.strokeRect(8 + i * 12 + 0.5, 30 - (i % 2) * 8 + 0.5, 8, 4);
    rect(g, ink, 54, 12, 1, 28); rect(g, PAL.red, 55, 12, 5, 4);
    ptext(g, '1-' + (seed + 1), 2, 2, 1, ink); ptext(g, '?', 22, 18, 2, PAL.red);
  });
  [[-2.1, 0], [-0.75, 1], [0.6, 2]].forEach(([z, s], i) => {
    const m = paper(p, 1.1, 0.82, sketch(s), 0.28); m.rotation.y = Math.PI / 2; m.rotation.z = (i - 1) * 0.04; m.position.set(WALL.x0 + 0.012, 1.95, z); p.add(m);
    bx(p, WALL.x0 + 0.02, 2.33, z, 0.01, 0.03, 0.03, PAL.red);
  });
  // 后墙左：像素主角大海报
  const poster = paper(p, 0.9, 1.2, canvas(12, 16, (g) => { rect(g, PAL.sky, 0, 0, 12, 16); sprite(g, HERO, 2, 3, 1, CMAP); rect(g, PAL.green, 0, 14, 12, 2); }), 0.3);
  poster.position.set(-5.9, 1.95, WALL.z + 0.012); p.add(poster);
}

// ================= 关卡（溢出到房间里的部分）=================
function layout() {
  const tiles = [];
  const add = (kind, x, y, z) => tiles.push({ kind, x: r3(x), y: r3(y), z: r3(z) });
  for (const z of [-3.0, -2.6, -2.2, -1.8]) add('brick', -3.6, 0.85, z);                         // 从屏幕伸出的桥
  for (const z of [-1.4, -1.0]) for (const k of [0, 1]) add('hard', -3.6, k * CELL, z);            // 起点台（两格高）
  for (let i = 0; i < 7; i++) for (const z of [-1.4, -1.0]) add('ground', -3.2 + i * CELL, 0, z);   // 地面 A
  [['q', -2.4], ['brick', -2.0], ['q', -1.6], ['brick', -1.2]].forEach(([k, x]) => add(k, x, 2.4, ROW));   // 头顶一排：站在地面砖上（脚 0.4 + 身高 1.75）刚好顶得到
  for (const x of [-0.4, 0]) add('brick', x, 0.8, ROW);                                            // 坑上的浮空平台
  for (let i = 0; i < 7; i++) for (const z of [-1.4, -1.0]) add('ground', 0.4 + i * CELL, 0, z);    // 地面 B
  for (const z of [-1.4, -1.0]) { add('hard', 2.0, 0.4, z); for (const x of [2.4, 2.8]) for (const k of [0, 1]) add('hard', x, 0.4 + k * CELL, z); }   // 终点台阶
  const coins = [[-3.6, 1.65, -2.6], [-3.6, 1.65, -2.2], [-3.0, 0.8, ROW], [-2.7, 0.8, ROW], [-0.4, 1.55, ROW], [0.0, 1.55, ROW], [1.2, 1.55, ROW], [2.0, 1.9, ROW]];
  const clouds = [[-0.2, 2.25, -2.4, 1], [1.7, 2.3, -2.6, 0.8], [-5.4, 2.4, -1.6, 0.9]];
  return { tiles, coins, clouds };
}
// 屏幕坐标换算：关卡里一点 → 画布像素 → 屏幕上的世界坐标
const cx = (x) => (x - CV.x0) * CV.ppm, cy = (y) => CV.h - CV.floor - y * CV.ppm;
const onScreen = (x, y, depth = 0) => V(SCREEN.x + (cx(x) / CV.w - 0.5) * SCREEN.w, SCREEN.y + (0.5 - cy(y) / CV.h) * SCREEN.h, SCREEN.z + 0.004 + depth);

function coinMesh(p) {
  const g = new T.Group(); p.add(g);
  const m = mesh(g, new T.CylinderGeometry(0.14, 0.14, 0.05, 8), flat(PAL.gold, { emissive: PAL.orange, emissiveIntensity: 0.35 }));
  m.rotation.x = Math.PI / 2;
  mesh(g, new T.BoxGeometry(0.05, 0.14, 0.06), flat('#fff1c0', { emissive: '#fff1c0', emissiveIntensity: 0.3 }), -0.03, 0, 0);
  return g;
}
function cloudMesh(p, s) {
  const g = new T.Group(); p.add(g);
  const m = flat(PAL.white, { emissive: '#ffffff', emissiveIntensity: 0.35 });
  for (const [x, y, w, h] of [[0, 0, 1.2, 0.3], [-0.2, 0.22, 0.5, 0.2], [0.25, 0.18, 0.45, 0.25]]) bx(g, x * s, y * s, 0, w * s, h * s, 0.5 * s, m);
  for (const x of [-0.12, 0.12]) bx(g, x * s, 0.04 * s, 0.252 * s, 0.05, 0.1, 0.01, PAL.ink);
  return g;
}
function pipeMesh(p) {
  const g = new T.Group(); p.add(g);
  cyl(g, 0, -0.08, 0, 0.27, 0.27, 0.64, PAL.green, 10);
  cyl(g, 0, 0.32, 0, 0.34, 0.34, 0.16, PAL.green, 10);
  cyl(g, 0, 0.4, 0, 0.27, 0.27, 0.004, PAL.ink, 10);
  bx(g, -0.13, -0.05, 0.22, 0.06, 0.6, 0.06, '#9be3a8');
  return g;
}
function flagMesh(p) {
  const g = new T.Group(); p.add(g);
  const h = POLE.y1 - POLE.y0;
  cyl(g, 0, 0, 0, 0.03, 0.03, h, PAL.pale, 6);
  mesh(g, new T.IcosahedronGeometry(0.08, 0), flat(PAL.gold, { emissive: PAL.orange, emissiveIntensity: 0.3 }), 0, h / 2 + 0.06, 0);
  const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(-0.5, -0.17); s.lineTo(0, -0.34); s.lineTo(0, 0);
  const cloth = new T.Mesh(new T.ShapeGeometry(s), flat(PAL.green, { side: T.DoubleSide, emissive: PAL.green, emissiveIntensity: 0.2 }));
  cloth.castShadow = true; g.add(cloth);
  const star = mesh(cloth, new T.BoxGeometry(0.08, 0.08, 0.01), PAL.white, -0.16, -0.17, 0.005); star.rotation.z = Math.PI / 4;
  g.userData.cloth = cloth;
  return g;
}
function heroMesh(p) {
  const g = new T.Group(); p.add(g);
  const legs = [-1, 1].map((s) => { const l = group(g, s * 0.08, 0.26, 0); bx(l, 0, -0.1, 0, 0.12, 0.2, 0.12, PAL.blue); bx(l, 0, -0.22, 0.03, 0.14, 0.08, 0.2, PAL.brown); return l; });
  bx(g, 0, 0.36, 0, 0.32, 0.22, 0.22, PAL.blue);
  bx(g, 0, 0.52, 0, 0.34, 0.14, 0.22, PAL.red);
  for (const s of [-1, 1]) bx(g, s * 0.075, 0.47, 0.115, 0.04, 0.04, 0.01, PAL.gold);
  const arms = [-1, 1].map((s) => { const a = group(g, s * 0.22, 0.56, 0); bx(a, 0, -0.1, 0, 0.1, 0.22, 0.12, PAL.red); bx(a, 0, -0.24, 0, 0.1, 0.08, 0.1, PAL.white); return a; });
  bx(g, 0, 0.72, 0, 0.3, 0.26, 0.26, PAL.skin);
  bx(g, 0, 0.88, -0.01, 0.32, 0.08, 0.3, PAL.red); bx(g, 0, 0.85, 0.17, 0.22, 0.03, 0.1, PAL.red);
  for (const s of [-1, 1]) bx(g, s * 0.06, 0.75, 0.131, 0.04, 0.07, 0.01, PAL.ink);
  bx(g, 0, 0.66, 0.135, 0.18, 0.04, 0.02, PAL.brown);
  bx(g, 0, 0.7, 0.14, 0.06, 0.05, 0.04, '#e89a70');
  g.userData.legs = legs; g.userData.arms = arms;
  return g;
}
function goombaMesh(p) {
  const g = new T.Group(); p.add(g);
  const head = mesh(g, new T.CylinderGeometry(0.16, 0.22, 0.22, 8), PAL.brown, 0, 0.24, 0);
  bx(g, 0, 0.36, 0, 0.3, 0.06, 0.3, PAL.brown);
  bx(g, 0, 0.09, 0, 0.18, 0.12, 0.16, PAL.skin);
  for (const s of [-1, 1]) {
    bx(g, s * 0.08, 0.04, 0.03, 0.12, 0.08, 0.16, PAL.ink);
    bx(g, s * 0.07, 0.27, 0.19, 0.07, 0.09, 0.01, PAL.white); bx(g, s * 0.06, 0.26, 0.196, 0.03, 0.06, 0.01, PAL.ink);
    const brow = bx(g, s * 0.075, 0.33, 0.2, 0.09, 0.025, 0.01, PAL.ink); brow.rotation.z = s * 0.35;
  }
  g.userData.head = head;
  return g;
}
function spiritMesh(p) {
  // 像素小精灵（AI）：一颗发光的方块，两只眼睛，两片翅膀
  const g = new T.Group(); p.add(g);
  bx(g, 0, 0, 0, 0.16, 0.16, 0.16, flat('#7fe7ff', { emissive: '#7fe7ff', emissiveIntensity: 0.9 }));
  for (const s of [-1, 1]) {
    bx(g, s * 0.035, 0.01, 0.081, 0.03, 0.05, 0.005, PAL.ink);
    const w = bx(g, s * 0.12, 0.03, -0.02, 0.08, 0.06, 0.02, flat(PAL.white, { emissive: '#ffffff', emissiveIntensity: 0.6 })); w.rotation.z = s * 0.4; w.userData.wing = s;
  }
  bx(g, 0, 0.11, 0, 0.03, 0.06, 0.03, flat(PAL.gold, { emissive: PAL.gold, emissiveIntensity: 0.6 }));
  return g;
}

// 墙顶 HUD 条（游戏界面画在后墙上：侧视时就是画面顶部的计分栏）
function hudStrip(g, w, h, coins, time) {
  g.clearRect(0, 0, w, h);
  // 字号 9（一个字格≈9 cm）：全景视角下也能读；去掉了 MAKER 一栏给字让位
  const s = 9, y = 6, col = PAL.white;
  sprite(g, COIN, 60, y - 2, s, CMAP); ptext(g, '×' + String(coins).padStart(2, '0'), 120, y, s, col);
  ptext(g, 'WORLD 4-1', 290, y, s, col);
  ptext(g, 'TIME ' + String(time).padStart(3, '0'), 655, y, s, col);
}

// ================= 屏幕：关卡编辑器 =================
function drawScreen(g, st) {
  const { t, items, heroOn, spirit, done } = st;
  const W = CV.w, H = CV.h;
  // 背景：编辑器的暗网格 → 天空随生长线从左往右铺开
  const front = t == null ? (done ? W : -1) : t < TL.grow ? -1 : sm(TL.grow, TL.growEnd - 0.2, t) * W;
  rect(g, '#22202c', 0, 0, W, H);
  if (front > 0) rect(g, PAL.sky, 0, 0, Math.min(W, front), H);
  g.fillStyle = 'rgba(255,255,255,.07)';
  for (let x = Math.max(0, Math.floor(front / 14) * 14); x < W; x += 14) g.fillRect(Math.round(cx(-3.8) % 14) + x, 0, 1, H - CV.floor);
  for (let y = H - CV.floor; y > 0; y -= 14) g.fillRect(Math.max(0, front), y, W, 1);
  rect(g, PAL.floor, 0, H - CV.floor, W, CV.floor); rect(g, PAL.lilac, 0, H - CV.floor, W, 1);
  // 关卡格
  const blink = Math.floor((st.now || 0) * 2) % 2;
  for (const it of items) {
    const s = it.screen; if (!s) continue;
    if (s.state === 'gone') { if (s.ghost) { g.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < s.w; k += 3) { g.fillRect(s.x + k, s.y, 1, 1); g.fillRect(s.x + k, s.y + s.h - 1, 1, 1); } for (let k = 0; k < s.h; k += 3) { g.fillRect(s.x, s.y + k, 1, 1); g.fillRect(s.x + s.w - 1, s.y + k, 1, 1); } } continue; }
    if (s.state === 'hidden') continue;
    const k = s.pop, w = Math.round(s.w * k), h = Math.round(s.h * k), x = Math.round(s.x + (s.w - w) / 2), y = Math.round(s.y + (s.h - h) / 2);
    it.draw(g, x, y, w, h);
  }
  if (heroOn) sprite(g, HERO, Math.round(cx(-3.6)) - 4, Math.round(cy(0.8)) - 11 * 2, 2, CMAP);
  // AI 小精灵：扫描线上的光标
  if (spirit) { rect(g, 'rgba(127,231,255,.35)', spirit[0] - 1, 0, 2, H - CV.floor); sprite(g, SPIRIT, spirit[0] - 4, spirit[1], 2, CMAP); }
  // 顶栏
  rect(g, 'rgba(23,19,31,.7)', 0, 0, W, 12);
  ptext(g, 'LEVEL 4-1', 4, 3, 1, PAL.white);
  const label = t == null ? (done ? 'EXPORTED > ROOM' : (blink ? 'EMPTY' : 'EMPTY _')) : t < TL.grow ? 'EMPTY' : t < TL.growEnd ? 'AI BUILDING...' : t < TL.spill ? (blink ? 'PLAY >' : '') : t < TL.spillEnd ? 'EXPORTING...' : 'EXPORTED > ROOM';
  ptext(g, label, W - 4, 3, 1, t != null && t >= TL.grow && t < TL.growEnd ? '#7fe7ff' : PAL.gold, 'right');
}

// ================= 模块 =================
export const game = {
  done: store.get('apt-401') === '1', t: null, frozen: false, pre: false, room: null, built: false, parts: null,
  hud: null, coinsShown: -1,
  build(p) {
    const P = (this.parts = {});
    const sc = canvas(CV.w, CV.h); P.sc = sc; P.scTex = ntex(sc);
    desk(p); monitor(p, P.scTex); consoleSet(p); snacks(p); chair(p); lounge(p); arcade(p); walls(p);
    // 墙顶 HUD
    P.hudC = canvas(1000, 56); P.hudTex = ntex(P.hudC);
    const hud = new T.Mesh(new T.PlaneGeometry(10.2, 0.571), new T.MeshBasicMaterial({ map: P.hudTex, transparent: true, depthWrite: false }));
    hud.position.set(-2.25, 2.88, WALL.z + 0.014); hud.userData.noBatch = true; hud.raycast = () => {}; p.add(hud);
    // 会动的一切放在 lv（不合批、不进碰撞体）
    const lv = group(p); lv.userData.noBatch = lv.userData.noCollide = true; P.lv = lv;
    const L = layout(), items = [];
    const S = 14;   // 一格在画布上的像素
    const tileDraw = (kind) => { const art = canvas(16, 16, TILE_ART[kind]); const used = canvas(16, 16, TILE_ART.used); return function (g, x, y, w, h) { g.drawImage(this.used ? used : art, x, y, w, h); }; };
    // 同一 (x,y) 的两排砖在侧视里重合：屏幕上只画一格
    const seen = new Map();
    for (const tl of L.tiles) {
      const o = new T.Mesh(new T.BoxGeometry(CELL * 0.98, CELL * 0.98, CELL * 0.98), tileMat(tl.kind));
      o.castShadow = o.receiveShadow = true; lv.add(o);
      const it = { kind: tl.kind, o, final: V(tl.x, tl.y + CELL / 2, tl.z), size: CELL, tile: tl, draw: tileDraw(tl.kind) };
      const key = tl.x + ',' + tl.y;
      if (tl.y === 0.85) it.screen = null;                       // 桥只在房间里：屏幕侧视里它和起点台重叠
      else if (!seen.has(key)) { seen.set(key, it); it.screen = { x: Math.round(cx(tl.x) - S / 2), y: Math.round(cy(tl.y) - S), w: S, h: S, ghost: true }; }
      else it.twin = seen.get(key);
      if (tl.kind === 'q') { it.q = true; o.userData.q = it; }
      items.push(it);
    }
    // 水管
    { const o = pipeMesh(lv); const it = { kind: 'pipe', o, final: V(1.2, 0.8, ROW), size: 0.8, screen: { x: Math.round(cx(1.2) - 12), y: Math.round(cy(1.2)), w: 24, h: 28, ghost: true } };
      it.draw = (g, x, y, w, h) => { rect(g, PAL.dgreen, x, y, w, h); rect(g, PAL.green, x + 1, y + 1, w - 2, h - 2); rect(g, PAL.dgreen, x, y + Math.round(h * 0.2), w, 1); rect(g, '#9be3a8', x + 3, y + 2, 2, h - 4); };
      items.push(it); }
    // 金币
    P.coins = L.coins.map(([x, y, z]) => {
      const o = coinMesh(lv); const it = { kind: 'coin', o, final: V(x, y, z), size: 0.28, coin: true };
      it.screen = { x: Math.round(cx(x) - 3), y: Math.round(cy(y) - 5), w: 5, h: 6 };
      if (L.coins.findIndex((c) => c[0] === x && c[1] === y) !== L.coins.findIndex((c) => c[0] === x && c[1] === y && c[2] === z)) it.screen = null;
      it.draw = (g, x2, y2) => sprite(g, COIN, x2, y2, 1, CMAP);
      o.userData.coin = it; items.push(it); return it;
    });
    // 云
    P.clouds = L.clouds.map(([x, y, z, s]) => { const o = cloudMesh(lv, s); const it = { kind: 'cloud', o, final: V(x, y, z), size: 1.2 * s, screen: { x: Math.round(cx(x) - 21 * s), y: Math.round(cy(y) - 6), w: Math.round(42 * s), h: 12 } };
      it.draw = (g, x2, y2, w, h) => { rect(g, PAL.white, x2, y2 + 4, w, h - 4); rect(g, PAL.white, x2 + w * 0.2, y2, w * 0.35, h); rect(g, PAL.ink, x2 + w * 0.4, y2 + 5, 1, 2); rect(g, PAL.ink, x2 + w * 0.6, y2 + 5, 1, 2); };
      items.push(it); return it; });
    // 小怪
    { const o = goombaMesh(lv); P.enemy = { kind: 'enemy', o, final: V(-1.0, 0.4, ROW), size: 0.4, screen: { x: Math.round(cx(-1.0) - 8), y: Math.round(cy(0.4) - 16), w: 16, h: 16 } };
      P.enemy.draw = (g, x, y) => sprite(g, GOOMBA, x, y, 2, CMAP); o.userData.enemy = true; items.push(P.enemy); }
    // 旗杆
    { const o = flagMesh(lv); P.flag = { kind: 'flag', o, final: V(POLE.x, (POLE.y0 + POLE.y1) / 2, POLE.z), size: 1.8, screen: { x: Math.round(cx(POLE.x) - 10), y: Math.round(cy(POLE.y1) - 3), w: 12, h: Math.round((POLE.y1 - POLE.y0) * CV.ppm) + 3, ghost: true } };
      P.flag.draw = (g, x, y, w, h) => { rect(g, PAL.pale, x + w - 2, y + 3, 1, h - 3); rect(g, PAL.gold, x + w - 3, y, 3, 3); rect(g, PAL.green, x + 1, y + 4, w - 3, 6); };
      items.push(P.flag); }
    // 出场顺序：沿关卡从左到右（桥最先：它贴着屏幕）
    const order = items.slice().sort((a, b) => (a.final.x * 100 + a.final.z + a.final.y * 0.01) - (b.final.x * 100 + b.final.z + b.final.y * 0.01));
    const span = TL.spillEnd - TL.fly - TL.spill;
    order.forEach((it, k) => { it.launch = TL.spill + (k / (order.length - 1)) * span; });
    for (const it of items) {
      const sx = it.screen || it.twin?.screen;
      const ref = it.screen ? it : it.twin;
      it.src = onScreen(it.final.x, it.final.y, it.size * SC / 2);
      it.appear = TL.grow + clamp01((sx ? sx.x + sx.w / 2 : cx(it.final.x)) / CV.w) * (TL.growEnd - TL.grow - 0.35);
      if (ref && ref !== it) ref.launch = Math.min(ref.launch, it.launch);
    }
    // 起点台与桥一开始就在屏幕上（空白关卡里唯一的一块地）
    for (const it of items) if (it.final.x === -3.6) it.appear = -99;
    P.items = items;
    P.hero = heroMesh(lv); P.spirit = spiritMesh(lv);
    // 地上原地转圈的金币和星星（房间里本来就有的）
    P.floorCoin = coinMesh(lv); P.floorCoin.position.set(-5.2, 0.35, 1.2); P.floorCoin.userData.coin = { floor: true, o: P.floorCoin };
    const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, r = i % 2 ? 0.08 : 0.19; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    P.star = new T.Mesh(new T.ExtrudeGeometry(st, { depth: 0.06, bevelEnabled: false }), flat(PAL.gold, { emissive: PAL.gold, emissiveIntensity: 0.45 }));
    P.star.geometry.center(); P.star.castShadow = true; P.star.position.set(-4.4, 0.42, 2.5); lv.add(P.star); P.star.userData.coin = { floor: true, o: P.star };
    // 问号砖顶出的金币
    P.pops = items.filter((it) => it.q).map((it) => { const c = coinMesh(lv); c.visible = false; it.pop = c; return c; });
    // 烟花：3 簇像素方块
    const N = 90, fw = new T.InstancedMesh(new T.BoxGeometry(0.13, 0.13, 0.13), new T.MeshBasicMaterial({ toneMapped: false }), N);
    fw.frustumCulled = false; fw.raycast = () => {};
    const fcol = [PAL.gold, PAL.red, '#7fe7ff', PAL.white, PAL.green, PAL.orange], c = new T.Color();
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    P.fwP = Array.from({ length: N }, (_, i) => {
      const b = Math.floor(i / 30), u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, sp = 1.4 + rnd() * 0.8;
      fw.setColorAt(i, c.set(fcol[(b * 2 + i) % fcol.length]));
      return { b, d: V(Math.sqrt(1 - u * u) * Math.cos(a), u, Math.sqrt(1 - u * u) * Math.sin(a) * 0.5).multiplyScalar(sp) };
    });
    lv.add(fw); P.fw = fw; P.fwO = [V(1.6, 2.3, -1.6), V(-0.8, 2.45, -1.8), V(0.4, 2.2, -1.0)];
    // 主角路线（关键帧：t, x, 脚底 y, z, 弧高, 缓动）
    this.buildHero();
    this.built = true;
  },
  buildHero() {
    const P = this.parts, E = P.enemy;
    const ex = (t) => -1.0 - 0.25 * Math.max(0, t - (E.launch + TL.fly));
    const s0 = onScreen(-3.6, 0.8);
    const top = 0.4 + 0.38;
    const K = [
      [TL.hero, s0.x, s0.y, SCREEN.z + 0.05, 0, 'lin'],
      [TL.hero + 0.6, -3.6, 1.25, -2.6, 0.5, 'arc'],
      [TL.hero + 1.1, -3.6, 1.25, -1.8, 0, 'lin'],
      [TL.hero + 1.35, -3.6, 0.8, ROW, 0.22, 'arc'],
      [TL.hero + 1.6, -3.0, 0.4, ROW, 0.22, 'arc'],
      [TL.hero + 1.9, -2.4, 0.4, ROW, 0, 'lin'],
      [TL.bump, -2.4, 1.5, ROW, 0, 'up'],
      [TL.bump + 0.28, -2.15, 0.4, ROW, 0, 'down'],
      [TL.stomp, ex(TL.stomp), top, ROW, 0.55, 'arc'],
      [TL.stomp + 0.5, -0.2, 1.2, ROW, 0.6, 'arc'],
      [TL.stomp + 0.7, 0.1, 1.2, ROW, 0, 'lin'],
      [TL.stomp + 1.1, 1.2, 1.2, ROW, 0.45, 'arc'],
      [TL.stomp + 1.5, 2.4, 1.2, ROW, 0.5, 'arc'],
      [TL.pole, 2.68, 2.3, ROW, 0, 'up'],
      [TL.poleEnd, 2.68, 1.2, ROW, 0, 'lin'],
      [TL.poleEnd + 0.25, 2.45, 1.2, ROW, 0.25, 'arc'],
    ];
    P.heroK = K; P.enemyX = ex;
    // 主角经过时吃掉金币（按时间预算好：冻结在任意一刻也一致）
    for (const c of P.coins) {
      c.take = null;
      for (let t = TL.hero + 0.6; t < TL.poleEnd; t += 0.01) { const h = this.heroAt(t).p; if (Math.abs(h.x - c.final.x) < 0.3 && Math.abs(h.z - c.final.z) < 0.3 && c.final.y > h.y - 0.05 && c.final.y < h.y + 0.95) { c.take = t; break; } }
    }
  },
  heroAt(t) {
    const K = this.parts.heroK;
    if (t <= K[0][0]) return { p: V(K[0][1], K[0][2], K[0][3]), v: V(0, 0, 1), k: 0 };
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [ta, xa, ya, za] = K[i], [tb, xb, yb, zb, arc, mode] = K[i + 1];
    const u = clamp01((t - ta) / (tb - ta));
    const yk = mode === 'up' ? 1 - (1 - u) * (1 - u) : mode === 'down' ? u * u : u;
    const p = V(xa + (xb - xa) * u, ya + (yb - ya) * yk + 4 * arc * u * (1 - u), za + (zb - za) * u);
    return { p, v: V(xb - xa, 0, zb - za), k: i, u, air: mode !== 'lin' || arc > 0 };
  },
  // 合批之后：屏幕外的 DOM HUD（漫游时显示）
  attach(room) {
    if (!this.built) return;
    this.room = room;
    const st = document.createElement('style');
    st.textContent = `#hud401{position:fixed;inset:0;z-index:3;pointer-events:none;image-rendering:pixelated}#hud401 canvas{position:absolute;image-rendering:pixelated}#hud401 .l{left:28px;top:24px;width:300px;height:96px}#hud401 .m{right:28px;top:24px;width:220px;height:154px;border:3px solid #17131f;box-shadow:0 0 0 2px #f4f1e8}#hud401 .b{left:50%;top:38%;transform:translate(-50%,-50%);width:min(80vw,720px);height:auto}#hud401 .j{position:absolute;right:24px;bottom:96px;width:84px;height:84px;border-radius:50%;border:3px solid #17131f;background:#d8453a;color:#f4f1e8;font:700 15px/1 ui-monospace,monospace;pointer-events:auto;box-shadow:0 4px 0 #17131f;display:none}@media(pointer:coarse){#hud401 .j{display:block}}#hud401 .hurt{position:absolute;inset:0;background:#d8453a;opacity:0;transition:opacity .25s}@media(max-width:600px){#hud401 .l{left:12px;top:12px;width:220px;height:70px}#hud401 .m{right:12px;top:12px;width:132px;height:92px}}`;
    document.head.append(st);
    const el = document.createElement('div'); el.id = 'hud401'; el.hidden = true;
    el.innerHTML = '<div class="hurt"></div><canvas class="l" width="100" height="32"></canvas><canvas class="m" width="220" height="154"></canvas><canvas class="b" width="240" height="40"></canvas><button class="j" type="button">JUMP</button>';
    document.body.append(el);
    const [l, m, b] = el.querySelectorAll('canvas');
    this.hud = { el, l, m, b, hurt: el.querySelector('.hurt'), banner: null };
    el.querySelector('.j').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.walker?.jump(); });
    this.pose(this.done ? TL.end : -1);
  },
  // —— 时间线 ——
  play(delay = 0) { this.pre = this.done && this.t == null; this.t = this.pre ? -TL.pre : -delay; this.frozen = false; this.live = null; },
  freeze(t) { this.t = t; this.frozen = true; this.pre = false; },
  reset(done) { this.t = null; this.frozen = false; this.pre = false; this.done = done; if (done) store.set('apt-401', '1'); if (this.room) this.pose(done ? TL.end : -1); },
  finish() { if (this.t != null) this.reset(true); },
  get playing() { return this.t != null && !this.frozen; },
  // 镜头：共创时接管（w=权重），由 main.js 与用户原来的取景混合
  cam(aspect, mobile) {
    const t = this.t; if (t == null || t < 0) return null;
    const w = ease(sm(0, TL.cam, t)) * (1 - ease(sm(TL.camBack, TL.end, t)));
    if (w <= 0) return null;
    // 近景：显示器占画面中间约一半宽（左右两栏文字不压到屏幕）
    const close = { target: V(SCREEN.x, SCREEN.y - 0.04, SCREEN.z), dir: V(0, 0.2, 1).normalize(), half: mobile ? 0.98 / aspect : Math.max(0.75, 1.9 / aspect) };
    // 侧视：整条关卡（x -4.4…3.2）落在两栏之间，像一屏横版游戏；左侧休息区退到画面边上
    const side = mobile ? { target: V(-0.6, 1.5, -0.5), dir: V(0, 0.13, 1).normalize(), half: Math.max(2.4, 4.2 / aspect) }
      : { target: V(-0.6, 1.6, -0.5), dir: V(0, 0.13, 1).normalize(), half: Math.max(2.8, 7.3 / aspect) };   // 近景：像素后期按屏幕切格，拉远会糊、动起来一跳一大格（用户确认近景更好）
    const k = ease(sm(TL.camOut, TL.camOutEnd, t));
    return { w, target: close.target.clone().lerp(side.target, k), dir: close.dir.clone().lerp(side.dir, k).normalize(), half: close.half + (side.half - close.half) * k };
  },
  // 由时间算出整间房的状态（可以冻结在任意一刻截图）。t = null：待机 / 完成态
  pose(t) {
    const P = this.parts;
    const T0 = t == null ? (this.done ? TL.end : -1) : t;
    const d = T0 < 0 ? (this.pre ? ease(clamp01(-T0 / TL.pre)) : 0) : null;    // 重播前：关卡被吸回屏幕，d 从 1 落到 0
    const fin = d == null && T0 >= TL.end;
    for (const it of P.items) {
      const o = it.o;
      let u;
      if (d != null) u = d; else u = sm(it.launch, it.launch + TL.fly, T0);
      o.visible = u > 0.001;
      if (it.screen) it.screen.state = d != null ? (d > 0.001 ? 'gone' : it.appear < -1 ? 'on' : 'hidden') : T0 >= it.launch ? 'gone' : T0 >= it.appear ? 'on' : 'hidden';
      if (it.screen) it.screen.pop = d != null ? 1 : back(sm(it.appear, it.appear + 0.18, T0));
      if (it.screen && T0 < 0 && d == null) it.screen.state = it.appear < -1 ? 'on' : 'hidden';
      if (!o.visible) continue;
      const e = d != null ? u : out3(u);
      o.position.lerpVectors(it.src, it.final, e);
      if (d == null) o.position.y += Math.sin(Math.PI * u) * (0.35 + it.src.distanceTo(it.final) * 0.08);
      o.scale.setScalar(SC + (1 - SC) * e);
      o.rotation.set(d == null ? (1 - e) * Math.PI * 0.5 : 0, 0, 0);
    }
    // 问号砖：主角顶到时弹一下，顶出一枚金币，变成空砖
    for (const it of P.items) if (it.q) {
      const hitT = it.final.x === -2.4 ? TL.bump : null;
      const usedNow = d == null && hitT != null && T0 >= hitT && T0 < TL.reset;
      it.used = usedNow;
      it.o.material = tileMat(usedNow ? 'used' : 'q');
      if (hitT != null && d == null) { const b = sm(hitT, hitT + 0.2, T0); if (b > 0 && b < 1) it.o.position.y += Math.sin(Math.PI * b) * 0.1; }
      const pu = hitT != null && d == null ? sm(hitT, hitT + 0.55, T0) : 0;
      it.pop.visible = pu > 0 && pu < 1;
      if (it.pop.visible) { it.pop.position.set(it.final.x, it.final.y + 0.3 + Math.sin(Math.PI * pu) * 0.7, it.final.z); it.pop.rotation.y = pu * 20; it.pop.scale.setScalar(1 - pu * 0.3); }
    }
    // 金币：被主角经过时吃掉，结尾一起重新出现
    for (const c of P.coins) {
      if (!c.o.visible) continue;
      if (d == null && c.take != null && T0 >= c.take && T0 < TL.reset) {
        const k = sm(c.take, c.take + 0.35, T0);
        c.o.visible = k < 1; c.o.position.y += k * 0.5; c.o.scale.setScalar(1 - k);
      } else if (d == null && T0 >= TL.reset && c.take != null) c.o.scale.setScalar(back(sm(TL.reset, TL.reset + 0.3, T0)) || 0.001);
    }
    // 小怪：落地后朝左走，被踩扁，结尾复活
    const E = P.enemy;
    if (E.o.visible && d == null && T0 >= E.launch + TL.fly) {
      if (T0 < TL.stomp) { E.o.position.x = P.enemyX(T0); E.o.position.y = 0.4 + Math.abs(Math.sin(T0 * 9)) * 0.03; E.o.rotation.y = -Math.PI / 2 + Math.sin(T0 * 9) * 0.15; }
      else if (T0 < TL.reset) { E.o.position.x = P.enemyX(TL.stomp); E.o.position.y = 0.4; const k = sm(TL.stomp + 0.5, TL.stomp + 0.8, T0); E.o.scale.set(1, 0.3 * (1 - k) + 0.001, 1); E.o.visible = k < 1; }
      else { E.o.scale.setScalar(back(sm(TL.reset, TL.reset + 0.3, T0)) || 0.001); }
    }
    // 旗：主角抓住旗杆时滑下来
    const cloth = P.flag.o.userData.cloth, ph = POLE.y1 - POLE.y0;
    const fk = d == null && T0 < TL.reset ? sm(TL.pole, TL.poleEnd, T0) : 0;
    cloth.position.y = ph / 2 - 0.08 - fk * (ph - 0.5);
    // 主角
    const H = P.hero;
    const heroOn3D = d == null && T0 >= TL.hero;
    H.visible = heroOn3D || fin || (d != null && d > 0.5);
    if (fin || d != null) { H.position.set(2.45, 1.2, ROW); H.rotation.y = 0; H.scale.setScalar(1); this.legs(H, 0); }
    else if (heroOn3D) {
      const h = this.heroAt(T0), a = sm(TL.hero, TL.hero + 0.6, T0);
      H.position.copy(h.p); H.scale.setScalar(SC + (1 - SC) * out3(a));
      const pole = T0 >= TL.pole && T0 < TL.poleEnd;
      H.rotation.y = T0 >= TL.poleEnd + 0.25 ? 0 : pole ? Math.PI / 2 : Math.atan2(h.v.x, h.v.z);
      this.legs(H, h.air || pole ? 0.6 : Math.sin(T0 * 22) * 0.7, pole);
    }
    // AI 小精灵：待机在显示器右上角；共创时跳进屏幕，导出完成后跳回来
    const Sp = P.spirit, perch = V(SCREEN.x + 0.72, SCREEN.y + SCREEN.h / 2 + 0.12, -3.24);
    Sp.visible = true; Sp.scale.setScalar(1);
    if (d == null && T0 >= 0 && T0 < TL.back + 0.5) {
      if (T0 < TL.dive) { const k = T0 / TL.dive; Sp.position.copy(perch); Sp.position.x -= k * 0.5; Sp.position.y += Math.abs(Math.sin(k * Math.PI * 2)) * 0.18; }
      else if (T0 < TL.diveEnd) { const k = sm(TL.dive, TL.diveEnd, T0); const a = perch.clone().add(V(-0.5, 0, 0)), b = V(SCREEN.x, SCREEN.y, SCREEN.z + 0.02); Sp.position.lerpVectors(a, b, k); Sp.position.y += Math.sin(Math.PI * k) * 0.25; Sp.position.z += Math.sin(Math.PI * k) * 0.25; Sp.scale.setScalar(1 - k * 0.8); }
      else if (T0 < TL.back) Sp.visible = false;
      else { const k = sm(TL.back, TL.back + 0.5, T0); const a = V(SCREEN.x + 0.3, SCREEN.y, SCREEN.z + 0.02); Sp.position.lerpVectors(a, perch, k); Sp.position.y += Math.sin(Math.PI * k) * 0.3; Sp.position.z += Math.sin(Math.PI * k) * 0.2; Sp.scale.setScalar(0.2 + 0.8 * k); }
    } else Sp.position.copy(perch);
    // 烟花
    this.fireworks(d == null && T0 < TL.end ? T0 - TL.fw : -1);   // 完成态（T0=end）不留残余烟花粒子
    this.tt = T0; this.dd = d;
    this.screenState = { t: t == null ? null : T0 < 0 && d == null ? -1 : T0, heroOn: d != null ? d < 0.5 : T0 < TL.hero, done: this.done && t == null };
  },
  legs(H, s, pole = false) {
    const [l1, l2] = H.userData.legs, [a1, a2] = H.userData.arms;
    l1.rotation.x = s; l2.rotation.x = -s; a1.rotation.x = pole ? -2.6 : -s; a2.rotation.x = pole ? -2.6 : s;
  },
  fireworks(tau) {
    const P = this.parts, m = new T.Matrix4(), q = new T.Quaternion(), sc = V(1, 1, 1), p = V(0, 0, 0);
    let any = false;
    P.fwP.forEach((f, i) => {
      const tt = tau - f.b * 0.28;
      if (tt < 0 || tt > 1.3) { m.makeScale(0, 0, 0); P.fw.setMatrixAt(i, m); return; }
      any = true;
      p.copy(P.fwO[f.b]).addScaledVector(f.d, tt).add(V(0, -1.6 * tt * tt, 0));
      sc.setScalar(1 - tt / 1.3); m.compose(p, q, sc); P.fw.setMatrixAt(i, m);
    });
    P.fw.visible = any; P.fw.instanceMatrix.needsUpdate = true;
  },
  // —— 每帧 ——
  update(dt, now, { active, walk, walker, mobile }) {
    if (!this.room) return;
    this.now = now;   // pick / 顶砖回调与每帧动画共用同一时钟（main.js 的 timer，而不是 performance.now）
    if (this.playing) {
      this.t += dt;
      if (this.t >= TL.spillEnd && !this.done) { this.done = true; store.set('apt-401', '1'); }
      if (this.t >= TL.end) { this.t = null; this.pre = false; }
    }
    const P = this.parts;
    this.pose(this.t);
    if (!active) { if (this.hud) this.hud.el.hidden = true; return; }
    const idle = this.t == null || (this.t >= TL.end);
    const fin = this.done && this.t == null;
    // 待机动画（完成态）：金币自转、小怪巡逻、云飘、主角呼吸、小精灵跳
    for (const c of P.coins) if (c.o.visible) c.o.children[0].parent.rotation.y = now * 3 + c.final.x;
    for (const pc of [P.floorCoin, P.star]) { pc.rotation.y = now * 2.4; pc.visible = true; pc.scale.setScalar(1); }
    P.floorCoin.position.y = 0.35 + Math.sin(now * 2) * 0.04; P.star.position.y = 0.42 + Math.sin(now * 2 + 1) * 0.05;
    if (fin) {
      P.clouds.forEach((c, i) => { c.o.position.x = c.final.x + Math.sin(now * 0.15 + i * 2) * 0.35; });
      const st = this.live;
      if (!st?.squash || now > st.squash + 3) {
        const ph = (now * 0.35) % 2, x = -3.0 + 2.0 * (ph < 1 ? ph : 2 - ph);
        P.enemy.o.position.set(x, 0.4 + Math.abs(Math.sin(now * 9)) * 0.03, ROW); P.enemy.o.rotation.y = (ph < 1 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(now * 9) * 0.15; P.enemy.o.scale.setScalar(1); P.enemy.o.visible = true;
      } else { P.enemy.o.scale.set(1, 0.3, 1); }
      P.hero.position.y = 1.2 + Math.abs(Math.sin(now * 2.2)) * 0.025;
      P.hero.rotation.y = Math.sin(now * 0.5) * 0.4;
      const hop = (now % 3.2) / 0.45; if (hop < 1) P.spirit.position.y += Math.sin(Math.PI * hop) * 0.12;
      for (const w of P.spirit.children) if (w.userData.wing) w.rotation.z = w.userData.wing * (0.4 + Math.sin(now * 14) * 0.3);
    } else if (this.t == null) {
      const hop = (now % 2.6) / 0.4; if (hop < 1) P.spirit.position.y += Math.sin(Math.PI * hop) * 0.1;
    }
    // 点选 / 游戏留下的临时状态（金币被吃、问号砖被顶）
    if (fin) this.applyLive(now, walk);
    // 屏幕
    if (!this.lastScr || now - this.lastScr > 1 / 30) {
      this.lastScr = now;
      const s = this.screenState, t = s.t;
      const spirit = t != null && t >= TL.diveEnd && t < TL.back ? (t < TL.growEnd ? [Math.round(sm(TL.grow, TL.growEnd - 0.2, t) * CV.w), 40 + Math.round(Math.sin(t * 6) * 6)] : [CV.w - 30, 20]) : null;
      drawScreen(P.sc.getContext('2d'), { t, items: P.items, heroOn: s.heroOn, spirit, done: fin || (t != null && t >= TL.spillEnd), now });
      P.scTex.needsUpdate = true;
    }
    // 墙顶 HUD：金币数、倒计时
    const coins = this.t != null ? P.coins.filter((c) => c.take != null && this.t >= c.take && this.t < TL.reset).length + (this.t >= TL.bump && this.t < TL.reset ? 1 : 0) : (this.live?.coins || 0);
    const time = this.t != null && this.t > 0 ? Math.max(0, 400 - Math.floor(this.t * 3)) : 400;
    if (coins !== this.coinsShown || time !== this.timeShown) { this.coinsShown = coins; this.timeShown = time; const g = P.hudC.getContext('2d'); hudStrip(g, P.hudC.width, P.hudC.height, coins, time); P.hudTex.needsUpdate = true; }
    // 漫游：玩
    if (walk && walker) this.stepWalk(dt, now, walker); else if (this.hud) this.hud.el.hidden = true;
  },
  // ——— 漫游 = 玩 ———
  // 关卡砖块的碰撞体（终态位置）
  physics() {
    const P = this.parts, out = [];
    for (const it of P.items) {
      if (it.tile) { const { x, y, z } = it.tile, h = CELL / 2; out.push([x - h, y, z - h, x + h, y + CELL, z + h, it]); }
      if (it.kind === 'pipe') out.push([1.2 - 0.34, 0.4, ROW - 0.34, 1.2 + 0.34, 1.2, ROW + 0.34, it]);
    }
    return { solids: () => out, onHead: (ref) => { if (ref?.q) this.bump(ref, this.now ?? 0); } };
  },
  enterWalk() { this.reset(true); this.live = { coins: 0, hearts: 3, taken: new Map(), used: new Map(), bumpT: new Map(), squash: null, inv: 0, cleared: null, over: null, walk: true }; },
  exitWalk() { this.live = null; if (this.hud) this.hud.el.hidden = true; },
  bump(it, now) {
    const L = this.live || (this.live = { coins: 0, taken: new Map(), used: new Map(), bumpT: new Map() });
    L.bumpT.set(it, now);
    if (!L.used.has(it)) { L.used.set(it, now); L.coins++; }
  },
  applyLive(now, walk) {
    const L = this.live, P = this.parts; if (!L) return;
    for (const c of [...P.coins, P.floorCoin.userData.coin, P.star.userData.coin]) {
      const at = L.taken.get(c); if (at == null) continue;
      const k = sm(at, at + 0.35, now), o = c.o;
      if (!walk && now > at + 5) { L.taken.delete(c); continue; }      // 单间里点掉的金币 5 秒后回来
      o.visible = k < 1; o.position.y += k * 0.5; o.scale.setScalar(Math.max(0.001, 1 - k));
    }
    for (const it of P.items) if (it.q) {
      const used = L.used.get(it);
      if (used != null && !walk && now > used + 5) { L.used.delete(it); L.bumpT.delete(it); }
      it.o.material = tileMat(L.used.has(it) ? 'used' : 'q');
      const bt = L.bumpT.get(it); if (bt == null) continue;
      const b = sm(bt, bt + 0.2, now); if (b < 1) it.o.position.y = it.final.y + Math.sin(Math.PI * b) * 0.1;
      const pu = sm(bt, bt + 0.55, now); it.pop.visible = pu < 1 && L.used.get(it) === bt;
      if (it.pop.visible) { it.pop.position.set(it.final.x, it.final.y + 0.3 + Math.sin(Math.PI * pu) * 0.7, it.final.z); it.pop.rotation.y = pu * 20; }
    }
    if (L.cleared != null) {
      const k = sm(L.cleared, L.cleared + 0.6, now), cloth = P.flag.o.userData.cloth, ph = POLE.y1 - POLE.y0;
      cloth.position.y = ph / 2 - 0.08 - k * (ph - 0.5);
      this.fireworks(now - L.cleared - 0.3);
    }
  },
  // 单间里点一下：金币被收走、问号砖被顶、小怪被踩扁
  pick(ray) {
    if (!this.room || !(this.done && this.t == null)) return false;
    const hits = ray.intersectObject(this.parts.lv, true);
    const now = this.now ?? 0;
    for (const h of hits) {
      for (let o = h.object; o && o !== this.room; o = o.parent) {
        const L = this.live || (this.live = { coins: 0, taken: new Map(), used: new Map(), bumpT: new Map() });
        if (o.userData.coin) { if (!L.taken.has(o.userData.coin)) { L.taken.set(o.userData.coin, now); L.coins++; } return true; }
        if (o.userData.q) { this.bump(o.userData.q, now); return true; }
        if (o.userData.enemy) { L.squash = now; return true; }
      }
    }
    return false;
  },
  stepWalk(dt, now, walker) {
    const L = this.live, P = this.parts, hud = this.hud; if (!L || !hud) return;
    this.walker = walker;
    hud.el.hidden = false;
    const p = walker.pose;
    // 吃金币
    for (const c of [...P.coins, P.floorCoin.userData.coin, P.star.userData.coin]) {
      if (L.taken.has(c)) continue;
      const o = c.o, wp = o.position;
      if (Math.abs(wp.x - p.x) < 0.42 && Math.abs(wp.z - p.z) < 0.42 && wp.y > p.y - 0.1 && wp.y < p.y + 1.85) { L.taken.set(c, now); L.coins += o === P.star ? 5 : 1; }
    }
    // 小怪
    const E = P.enemy.o;
    if (E.visible && (!L.squash || now > L.squash + 3)) {
      if (Math.abs(E.position.x - p.x) < 0.45 && Math.abs(E.position.z - p.z) < 0.45) {
        if (p.vy < 0 && p.y > E.position.y + 0.15) { L.squash = now; walker.bounce(4.2); }
        else if (p.y < E.position.y + 0.38 && now > L.inv) {
          L.hearts--; L.inv = now + 1.5; hud.hurt.style.opacity = 0.35; setTimeout(() => (hud.hurt.style.opacity = 0), 160);
          const dx = p.x - E.position.x, dz = p.z - E.position.z, n = Math.hypot(dx, dz) || 1; walker.nudge((dx / n) * 0.6, (dz / n) * 0.6); walker.bounce(3);
          if (L.hearts <= 0) { L.over = now; L.hearts = 3; L.coins = 0; L.taken.clear(); L.used.clear(); L.bumpT.clear(); }
        }
      }
    }
    // 旗杆
    if (L.cleared == null && Math.abs(p.x - POLE.x) < 0.5 && Math.abs(p.z - POLE.z) < 0.5) L.cleared = now;
    this.drawHud(now, walker);
  },
  drawHud(now, walker) {
    const L = this.live, P = this.parts, { l, m, b } = this.hud;
    // 左上：血、金币、关卡
    let g = l.getContext('2d'); g.clearRect(0, 0, l.width, l.height);
    for (let i = 0; i < 3; i++) sprite(g, HEART, 2 + i * 9, 2, 1, { r: i < L.hearts ? PAL.red : '#5e5574' });
    sprite(g, COIN, 3, 14, 1, CMAP); ptext(g, '×' + String(L.coins).padStart(2, '0'), 11, 15, 1, PAL.white);
    ptext(g, 'WORLD 4-1', 3, 25, 1, PAL.white);
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(23,19,31,.55)'; g.fillRect(0, 0, 44, 32); g.globalCompositeOperation = 'source-over';
    // 右上：小地图（俯视，1 m = 20 px）
    g = m.getContext('2d'); const W = m.width, H = m.height, s = 20, ox = 7.68, oz = 3.69;
    const X = (x) => (x + ox) * s, Z = (z) => (z + oz) * s;
    rect(g, PAL.floor, 0, 0, W, H);
    rect(g, PAL.wall, 0, 0, W, 4); rect(g, PAL.wall, 0, 0, 4, H); rect(g, PAL.wall, W - 4, 0, 4, Z(1.4)); rect(g, PAL.wall, W - 4, Z(3.6), 4, H);
    for (const c of this.colliders || []) { g.fillStyle = 'rgba(201,193,214,.35)'; g.fillRect(X(c[0]), Z(c[1]), (c[2] - c[0]) * s, (c[3] - c[1]) * s); }
    for (const it of P.items) if (it.tile) { const t = it.tile; rect(g, t.kind === 'q' ? PAL.gold : t.y >= 0.8 ? '#e0794a' : t.kind === 'ground' ? PAL.green : '#b06a3e', X(t.x - 0.2), Z(t.z - 0.2), 7, 7); }
    rect(g, PAL.dgreen, X(1.2) - 6, Z(ROW) - 6, 12, 12);
    for (const c of P.coins) if (!L.taken.has(c)) rect(g, PAL.gold, X(c.final.x) - 1, Z(c.final.z) - 1, 3, 3);
    rect(g, PAL.green, X(POLE.x) - 2, Z(POLE.z) - 6, 4, 8);
    const E = P.enemy.o; if (E.visible) rect(g, PAL.red, X(E.position.x) - 2, Z(E.position.z) - 2, 5, 5);
    const p = walker.pose, px = X(p.x), pz = Z(p.z);
    g.save(); g.translate(px, pz); g.rotate(p.yaw); g.fillStyle = PAL.white; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath(); g.fill(); g.restore();
    // 中间：过关 / 失败
    g = b.getContext('2d'); g.clearRect(0, 0, b.width, b.height);
    const msg = L.over != null && now < L.over + 1.6 ? 'GAME OVER' : L.cleared != null && now < L.cleared + 3 ? 'COURSE CLEAR!' : null;
    // 与左上角面板同一套深色底板，字不加投影（3×5 小字加投影会糊成一团）
    if (msg) { const w = msg.length * 16 - 4; g.fillStyle = 'rgba(23,19,31,.72)'; g.fillRect(Math.round(b.width / 2 - w / 2) - 8, 4, w + 16, 32); ptext(g, msg, b.width / 2, 10, 4, PAL.gold, 'center'); }
  },
};
export { TL as GAME_TL };
