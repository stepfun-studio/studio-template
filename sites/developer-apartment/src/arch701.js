// 701 建筑师 ——《营造法式》：整栋楼是西式的，只有这一间是宋式木构的"图样房"。
// 房间壳、门、外立面都不动（切换与走进房间时不突兀），差异全在室内的建模：
//   背墙 / 左墙：柱网 + 阑额普拍枋 + 一圈斗拱铺作带（像站在殿堂的檐下）；地面通铺方砖
//   左半间（宋式）：画案 + 圈椅 + 灯笼、材分八等木料架、庑殿殿堂小模（低案）、单抄单昂五铺作斗拱大样（两半间交界前沿）
//   右半间（现代）：方砖上铺一张羊毛地毯，上面是白色大工作台 + A0 平面图 + 建筑师台灯 + 两把 B33 悬臂椅、
//                  白色模型台 + 密斯馆小模、巴塞罗那椅 + 脚凳；右墙材料样板板，背墙最右一间靠着 A0/A1 图卷
//   四开间之间挂四轴图样立轴（同一件事的两种画法）；画案右端：丁字尺、三角板、比例尺、笔筒、橡皮
// 宋式木构是他研究、参照的对象，不是他的生活：现代馆、样板、工程图纸、制图工具才说明
// 坐在这间房里的是个用 AI 干活的现代建筑师。
// 斗拱按"材分制"建模：1 材 = 广 15 分 × 厚 10 分，栔 6 分；一个函数按分值缩放，大样与铺作带同源。
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, cylinder, rod, material, text, panel, texture } from './primitives.js';

const COL = {
  zhu: '#9b3f2f',      // 柱、阑额：朱
  gong: '#b08a5a',     // 拱、昂
  dou: '#7a5a3b',      // 斗
  fang: '#94714b',     // 枋
  stone: '#cfc6b4',    // 柱础、台基
  tile: '#56626b',     // 瓦
  body: '#e3dccb',     // 殿身墙
  dark: '#3a2c22',     // 案、椅
};
const SONG = '"Songti SC","STSong","Noto Serif SC",serif';
// 宋尺 1 尺 ≈ 0.312 m
const CUN = 0.0312;

// —— 斗：上 6/10 为耳与平（方块），下 4/10 为欹（向下收分的方台）——
function dou(g, x, y, z, s, h, color = COL.dou) {
  box(g, x, y + h * 0.4 + h * 0.3, z, s, h * 0.6, s, color);
  const r0 = (s / 2) * Math.SQRT2, r1 = r0 * 0.74;
  const q = cylinder(g, x, y + h * 0.2, z, r1, h * 0.4, color, 4, r0);
  q.rotation.y = Math.PI / 4;
}

// —— 一朵斗拱 ——（g 的局部：原点在栌斗底面中心，+z 为出跳方向，x 为面阔方向）
// f：每分的米数；inner：是否做里跳；ang：第二跳用下昂；beam：柱头枋 / 撩檐枋长度（分，0 不做）
function dougong(g, f, { inner = true, ang = false, beam = 0 } = {}) {
  const B = (x, y, z, w, h, d, c = COL.gong) => box(g, x * f, (y + h / 2) * f, z * f, w * f, h * f, d * f, c);
  const D = (x, y, z, s, h = 10) => dou(g, x * f, y * f, z * f, s * f, h * f);
  const span = (a, b) => [(a + b) / 2, b - a];   // 由起止求中心与长度
  // 栌斗：长广 32 分，高 20 分
  D(0, 0, 0, 32, 20);
  // 第一跳：泥道拱（62）横、华拱（出 30 分，拱头再出 6）纵
  B(0, 12, 0, 62, 15, 10);
  { const [c, l] = span(inner ? -36 : -16, 36); B(0, 12, c, 10, 15, l); }
  for (const x of [-23, 23]) D(x, 27, 0, 14);
  for (const z of inner ? [-30, 30] : [30]) D(0, 27, z, 16);
  // 第二层：慢拱（92）在中缝，瓜子拱（62）在第一跳上
  B(0, 33, 0, 92, 15, 10, COL.gong);
  for (const z of inner ? [-30, 30] : [30]) {
    B(0, 33, z, 62, 15, 10);
    for (const x of [-23, 23]) D(x, 48, z, 14);
  }
  for (const x of [-39, 39]) D(x, 48, 0, 14);
  if (!ang) {
    // 双抄：第二跳华拱出到 60 分
    { const [c, l] = span(inner ? -66 : -16, 66); B(0, 33, c, 10, 15, l); }
    for (const z of inner ? [-60, 60] : [60]) D(0, 48, z, 16);
    // 第三层：令拱（72）在跳头，耍头出到 78
    for (const z of inner ? [-60, 60] : [60]) { B(0, 54, z, 72, 15, 10); for (const x of [-29, 29]) D(x, 69, z, 14); }
    { const [c, l] = span(inner ? -16 : -16, 78); B(0, 54, c, 10, 15, l, COL.fang); }
    if (beam) { B(0, 54, 0, beam, 15, 10, COL.fang); B(0, 75, 0, beam, 15, 10, COL.fang); B(0, 75, 60, beam, 30, 10, COL.fang); }
    return 105 * f;
  }
  // 单抄单昂：下昂从里跳高处斜穿中缝，压在第一跳交互斗上，昂嘴伸出到 95 分、低于栌斗口
  const s = 0.4, th = Math.atan(s), z0 = -50, z1 = 95;
  const yAt = (z) => 40.5 - s * (z - 30);
  const len = (z1 - z0) / Math.cos(th), zc = (z0 + z1) / 2;
  const a = box(g, 0, yAt(zc) * f, zc * f, 10 * f, 15 * f, len * f, COL.gong); a.rotation.x = th;
  // 昂嘴：前端削尖的一小段
  const tip = box(g, 0, (yAt(z1) - 3) * f, (z1 + 4) * f, 10 * f, 8 * f, 12 * f, COL.gong); tip.rotation.x = th + 0.5;
  // 昂上：交互斗 → 令拱 → 散斗 → 撩檐枋
  const zl = 70, yl = yAt(zl) + 8;
  D(0, yl, zl, 16);
  B(0, yl + 6, zl, 72, 15, 10);
  for (const x of [-29, 29]) D(x, yl + 21, zl, 14);
  if (beam) B(0, yl + 27, zl, beam, 30, 10, COL.fang);
  // 里跳：华拱第二跳 + 令拱托算桯方；昂尾挑起
  if (inner) { const [c, l] = span(-66, 0); B(0, 33, c, 10, 15, l); D(0, 48, -60, 16); B(0, 54, -60, 72, 15, 10); }
  // 中缝：柱头枋两层
  if (beam) { B(0, 54, 0, beam, 15, 10, COL.fang); B(0, 75, 0, beam, 15, 10, COL.fang); }
  return 105 * f;
}

// —— 柱：柱础（方石 + 覆盆）+ 卷杀收分的柱身 ——
function column(p, x, z, h, r) {
  box(p, x, 0.04, z, r * 3, 0.08, r * 3, COL.stone);
  cylinder(p, x, 0.11, z, r * 1.35, 0.06, COL.stone, 24, r * 1.08);
  cylinder(p, x, 0.14 + (h - 0.14) / 2, z, r, h - 0.14, COL.zhu, 24, r * 0.88);
}

// —— 檐下一面墙：柱网 + 阑额 + 普拍枋 + 铺作（柱头 + 每间一朵补间）+ 柱头枋 / 撩檐枋 ——
// p 的局部：x 沿墙，+z 朝室内，z=0 为柱中线
const FR = { colH: 2.6, colR: 0.14, f: 0.0045 };
function frieze(p, xs, skip = -1) {
  const { colH, colR, f } = FR, x0 = xs[0] - 0.2, x1 = xs[xs.length - 1] + 0.2, L = x1 - x0, cx = (x0 + x1) / 2;
  xs.forEach((x, i) => i !== skip && column(p, x, 0, colH, colR));
  box(p, cx, 2.45, 0, L, 0.14, 0.1, COL.zhu);              // 阑额
  box(p, cx, colH + 0.03, 0, L, 0.06, 0.2, COL.fang);       // 普拍枋
  const y0 = colH + 0.06;
  const spots = [];
  xs.forEach((x, i) => { spots.push(x); if (i < xs.length - 1) spots.push((x + xs[i + 1]) / 2); });
  for (const x of spots) { if (skip >= 0 && x === xs[skip]) continue; const g = new T.Group(); g.position.set(x, y0, 0); p.add(g); dougong(g, f, { inner: false }); }
  // 通长的柱头枋（两层）与撩檐枋
  box(p, cx, y0 + 61.5 * f, 0, L, 15 * f, 10 * f, COL.fang);
  box(p, cx, y0 + 82.5 * f, 0, L, 15 * f, 10 * f, COL.fang);
  box(p, cx, y0 + 90 * f, 60 * f, L, 30 * f, 10 * f, COL.fang);
}

// —— 庑殿殿堂小模：台基、柱、阑额、铺作带、带举折与起翘的四坡屋面 ——
function hipRoof(ex, ez, rx, y0, H, lift) {
  const N = 7, rings = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, ax = ex + (rx - ex) * u, az = ez * (1 - u), y = y0 + H * Math.pow(u, 1.55);
    const up = lift * Math.pow(1 - u, 2.2);                   // 翼角起翘：越靠檐口越翘
    rings.push([[ax, y + up, az], [-ax, y + up, az], [-ax, y + up, -az], [ax, y + up, -az]]);
  }
  const pos = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % 4], c = rings[i + 1][(k + 1) % 4], d = rings[i + 1][k];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  // 檐口中段比翼角低：每一圈的四边中点也压低（把每条边细分成两段太复杂，这里靠 lift 只抬角点）
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  return geo;
}
function hall(p, x, y, z, ry = 0) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  box(g, 0, 0.05, 0, 1.5, 0.1, 1.0, COL.stone);             // 台基
  box(g, 0, 0.11, 0.56, 0.36, 0.02, 0.14, COL.stone);       // 踏道
  const xs = [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6], zs = [-0.36, -0.12, 0.12, 0.36], h = 0.3;
  for (const cx of xs) for (const cz of zs) {
    if (Math.abs(cx) < 0.59 && Math.abs(cz) < 0.35) continue;  // 只做外圈檐柱
    cylinder(g, cx, 0.1 + h / 2, cz, 0.022, h, COL.zhu, 10, 0.019);
  }
  box(g, 0, 0.1 + 0.13, 0, 1.08, 0.26, 0.6, COL.body);       // 殿身（扇门、槛墙一体）
  for (const cx of [-0.48, -0.24, 0, 0.24, 0.48]) box(g, cx, 0.22, 0.306, 0.16, 0.2, 0.006, '#8e4a37');   // 格扇门
  box(g, 0, 0.1 + h + 0.015, 0, 1.26, 0.03, 0.78, COL.zhu);  // 阑额普拍枋一圈
  // 铺作带：柱头一朵 + 每间一朵补间（做成小方斗，数量克制，远看不闪）
  const yb = 0.1 + h + 0.03;
  box(g, 0, yb + 0.025, 0, 1.3, 0.05, 0.82, COL.fang);
  for (let i = 0; i <= 10; i++) { const cx = -0.6 + i * 0.12; for (const cz of [-0.42, 0.42]) box(g, cx, yb + 0.06, cz, 0.04, 0.03, 0.04, COL.dou); }
  for (let i = 0; i <= 6; i++) { const cz = -0.36 + i * 0.12; for (const cx of [-0.66, 0.66]) box(g, cx, yb + 0.06, cz, 0.04, 0.03, 0.04, COL.dou); }
  // 屋面
  const ry0 = yb + 0.075;
  const roof = new T.Mesh(hipRoof(0.84, 0.6, 0.4, ry0, 0.36, 0.05), material(COL.tile, { side: T.DoubleSide, roughness: 0.9 }));
  roof.castShadow = roof.receiveShadow = true; g.add(roof);
  box(g, 0, ry0 + 0.36 + 0.012, 0, 0.84, 0.035, 0.04, '#3e474e');           // 正脊
  for (const s of [-1, 1]) {
    const w = box(g, s * 0.43, ry0 + 0.36 + 0.05, 0, 0.035, 0.09, 0.04, '#3e474e'); w.rotation.z = s * 0.25;   // 鸱吻
  }
  return g;
}

// —— 现代混凝土玻璃馆小模（与殿堂小模同案并置、同约 1:20：他手里的两套语言）——
// 密斯式方盒子：混凝土基座 + 钢柱收进玻璃面 + 悬挑薄屋面板 + 一道自由隔墙 + 比例人
function pavilion(p, x, y, z, ry = 0) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  const W = 0.78, D = 0.48, H = 0.24;
  box(g, 0, 0.03, 0, W + 0.06, 0.06, D + 0.06, '#b9b4a9');                 // 清水混凝土基座
  box(g, 0, 0.004, D / 2 + 0.08, 0.26, 0.016, 0.1, '#a9a49a');              // 前踏步
  // 玻璃盒：四周玻璃薄片（微透明，能看见柱、隔墙和比例人；静态物件，不受合批排序影响）
  const glass = material('#6f8f9b', { roughness: 0.12, metalness: 0.16, transparent: true, opacity: 0.42, depthWrite: false });
  for (const s of [-1, 1]) {
    box(g, s * W / 2, 0.06 + H / 2, 0, 0.008, H, D, glass);
    box(g, 0, 0.06 + H / 2, s * D / 2, W, H, 0.008, glass);
  }
  // 钢柱：长面三根、短面两根，收在玻璃面内侧
  for (const sx of [-1, 1]) for (const k of [-1, 0, 1]) box(g, sx * (W / 2 - 0.026), 0.06 + H / 2, k * (D / 2 - 0.035), 0.014, H, 0.014, '#4a4f52');
  for (const sz of [-1, 1]) box(g, 0, 0.06 + H / 2, sz * (D / 2 - 0.026), 0.014, H, 0.014, '#4a4f52');
  // 屋面板：混凝土薄板，四周一圈深色板边（密斯的白盒子是"薄"出来的）
  const yr = 0.06 + H;
  box(g, 0, yr + 0.028, 0, W + 0.12, 0.012, D + 0.12, '#efede6');
  for (const s of [-1, 1]) {
    box(g, 0, yr + 0.028, s * (D + 0.12) / 2, W + 0.12, 0.012, 0.006, '#b7b2a6');
    box(g, s * (W + 0.12) / 2, yr + 0.028, 0, 0.006, 0.012, D + 0.12, '#b7b2a6');
  }
  box(g, 0, yr + 0.005, 0, W + 0.07, 0.01, D + 0.07, '#cfcabf');
  // 室内一道自由隔墙（从屋面板挂到基座，不顶到两侧）
  box(g, -0.05, 0.06 + H / 2, 0.03, 0.01, H, D * 0.5, '#e6e2d8');
  // 比例人：约 1:20 —— 1.7 m 的人在模型里 7.5 cm 高，用来交代"这是模型"
  for (const [fx, fz] of [[0.24, 0.15], [-0.2, -0.16]]) {
    cylinder(g, fx, 0.06 + 0.024, fz, 0.0055, 0.048, '#5b646a', 6);
    box(g, fx, 0.06 + 0.062, fz, 0.009, 0.028, 0.005, '#5b646a');
  }
  return g;
}

// —— 材料样板板：A 字形立架，四块小样（清水混凝土 / 磨光石材 / 阳极氧化铝板 / 木饰面）——
function sampleTex() {
  return texture((c, W, H) => {
    c.fillStyle = '#efece4'; c.fillRect(0, 0, W, H);
    const pad = 30, gw = (W - pad * 3) / 2, gh = (H - pad * 3) / 2;
    const cell = (i, j, base, grain) => {
      const x = pad + i * (gw + pad), y = pad + j * (gh + pad);
      c.fillStyle = base; c.fillRect(x, y, gw, gh);
      c.save(); c.beginPath(); c.rect(x, y, gw, gh); c.clip(); grain(c, x, y, gw, gh); c.restore();
      c.strokeStyle = 'rgba(40,40,40,.16)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, gw - 2, gh - 2);
      c.fillStyle = 'rgba(255,255,255,.92)'; c.fillRect(x + 9, y + gh - 27, 92, 19);
      c.fillStyle = '#3a3a38'; c.font = '500 13px "PingFang SC", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(['清水混凝土', '磨光石材', '阳极铝板', '木饰面'][j * 2 + i], x + 15, y + gh - 17);
    };
    // 混凝土：细密斑点 + 几个气孔 + 一道对拉螺栓孔
    cell(0, 0, '#b8b3a8', (c, x, y, w, h) => {
      for (let i = 0; i < 2600; i++) { const v = 150 + ((i * 61) % 46); c.fillStyle = `rgba(${v},${v - 2},${v - 8},.5)`; c.fillRect(x + (i * 97) % w, y + (i * 53) % h, 2, 2); }
      for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x + (i * 71) % w, y + (i * 137) % h, 2 + (i % 3), 0, 7); c.fillStyle = 'rgba(90,88,82,.55)'; c.fill(); }
      c.beginPath(); c.arc(x + w * 0.5, y + h * 0.42, 6, 0, 7); c.fillStyle = 'rgba(96,94,88,.5)'; c.fill();
    });
    // 石材：磨光面，斜向纹理 + 一道高光
    cell(1, 0, '#d6d0c4', (c, x, y, w, h) => {
      for (let i = 0; i < 26; i++) { c.beginPath(); c.moveTo(x, y + (i * 13) % h); c.bezierCurveTo(x + w * 0.3, y + (i * 29) % h, x + w * 0.6, y + (i * 17) % h, x + w, y + (i * 23) % h); c.strokeStyle = `rgba(150,144,132,${0.1 + (i % 5) * 0.05})`; c.lineWidth = 2; c.stroke(); }
      const gd = c.createLinearGradient(x, y, x + w, y + h); gd.addColorStop(0.35, 'rgba(255,255,255,.5)'); gd.addColorStop(0.5, 'rgba(255,255,255,0)');
      c.fillStyle = gd; c.fillRect(x, y, w, h);
    });
    // 铝板：阳极氧化细拉丝（横向）
    cell(0, 1, '#a9b0b4', (c, x, y, w, h) => {
      for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(255,255,255,${0.03 + (i % 7) * 0.012})`; c.fillRect(x, y + (i * 2.4) % h, w, 1); }
      const gd = c.createLinearGradient(x, y, x, y + h); gd.addColorStop(0, 'rgba(255,255,255,.26)'); gd.addColorStop(0.55, 'rgba(255,255,255,0)'); gd.addColorStop(1, 'rgba(60,66,70,.16)');
      c.fillStyle = gd; c.fillRect(x, y, w, h);
    });
    // 木饰面：直纹 + 木节
    cell(1, 1, '#b58a5c', (c, x, y, w, h) => {
      for (let i = 0; i < 22; i++) { c.beginPath(); c.moveTo(x + (i * 17) % w, y); c.bezierCurveTo(x + (i * 37) % w, y + h * 0.4, x + (i * 23) % w, y + h * 0.7, x + (i * 31) % w, y + h); c.strokeStyle = `rgba(120,80,46,${0.16 + (i % 4) * 0.08})`; c.lineWidth = 1 + (i % 3); c.stroke(); }
      c.beginPath(); c.ellipse(x + w * 0.68, y + h * 0.58, 13, 8, 0.5, 0, 7); c.strokeStyle = 'rgba(112,72,40,.5)'; c.lineWidth = 3; c.stroke();
    });
  }, 640, 720);
}
function sampleBoard(p, x, z, ry) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  const W = 1.02, H = 1.0, lean = 0.13;                    // 板面 1.02 × 1.0，向后倾 13°
  const board = new T.Group(); board.position.set(0, 0.54, 0.02); board.rotation.x = lean; g.add(board);
  box(board, 0, 0, -0.006, W + 0.05, H + 0.05, 0.03, '#3b3d3c');              // 背板：后面，前面留 2 mm 空
  const face = panel(board, 0, 0, 0.011, W, H, sampleTex());
  face.material.transparent = false; face.material.map.anisotropy = 8;
  for (const s of [-1, 1]) box(board, s * (W / 2 + 0.019), 0, 0.006, 0.038, H + 0.05, 0.042, '#8d9295');   // 侧压边
  box(board, 0, H / 2 + 0.019, 0.006, W + 0.05, 0.038, 0.042, '#8d9295');
  box(board, 0, -H / 2 - 0.019, 0.006, W + 0.05, 0.038, 0.042, '#8d9295');
  // A 字腿：前后各一对斜撑 + 底部横撑（板面下端离地 0.46 - H/2·cos ≈ 0.13）
  const footY = 0.54 - (H / 2) * Math.cos(lean);
  for (const s of [-1, 1]) {
    rod(g, [s * (W / 2 - 0.06), 0.02, -0.34], [s * (W / 2 - 0.06), 0.46 + (H / 2) * Math.cos(lean) - 0.06, -0.02], 0.014, '#3b3d3c');
    rod(g, [s * (W / 2 - 0.06), 0.02, 0.28], [s * (W / 2 - 0.06), footY + 0.06, 0.02], 0.014, '#3b3d3c');
    box(g, s * (W / 2 - 0.06), 0.02, -0.03, 0.03, 0.02, 0.6, '#3b3d3c');
  }
  box(g, 0, 0.1, -0.18, 0.024, 0.024, W * 0.5, '#3b3d3c');                   // 后横撑
  return g;
}

// —— 靠墙立着的施工图：A0 卷两卷 + A1 卷一卷 + 一叠 A1 图纸（卷起角度随意，不排齐）——
function rolledDrawings(p, x, z, ry) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  const paper = material('#efece2', { roughness: 0.95 });
  const core = material('#d8d3c6', { roughness: 0.95 });
  const roll = (ox, oz, r, h, tilt, rot, edge) => {
    const m = new T.Group(); m.position.set(ox, 0, oz); m.rotation.set(tilt, rot, tilt * 0.6); g.add(m);
    const body = new T.Mesh(new T.CylinderGeometry(r, r * 0.985, h, 20, 1, true), paper);
    body.position.y = h / 2 + 0.01; body.castShadow = body.receiveShadow = true; m.add(body);
    const inner = new T.Mesh(new T.CylinderGeometry(r * 0.62, r * 0.62, h * 0.995, 18, 1, true), core);
    inner.position.y = h / 2 + 0.01; m.add(inner);
    // 外卷边：一道略深的纸口，让"卷"看得出来
    const lip = new T.Mesh(new T.CylinderGeometry(r * 1.02, r * 1.02, h * 0.02, 20, 1, true), material(edge));
    lip.position.y = h * 0.5; m.add(lip);
    return m;
  };
  // 卷长 = 图幅的一条边：A0 长边 1189 mm × 2，A1 长边 841 mm × 1
  roll(-0.26, 0.03, 0.075, 1.19, 0.05, 0.3, '#c8c2b2');
  roll(0.02, -0.02, 0.062, 1.19, 0.035, -0.15, '#b9c0c4');
  roll(0.27, 0.05, 0.052, 0.84, 0.06, 0.55, '#c8c2b2');
  // 一叠图：斜靠在墙上，几张纸的边错开
  for (let i = 0; i < 5; i++) {
    const s = box(g, -0.42 + i * 0.012, 0.44 + i * 0.006, -0.1 - i * 0.008, 0.62, 0.86, 0.012, i % 2 ? '#f1eee5' : '#e7e3d8');
    s.rotation.z = -0.16; s.rotation.x = -0.05;
  }
  // 橡皮筋
  const band = new T.Mesh(new T.TorusGeometry(0.081, 0.006, 5, 20), material('#7a6a4c'));
  band.rotation.x = Math.PI / 2; band.position.set(-0.26, 0.72, 0.03); band.rotation.z = -0.22; g.add(band);
  return g;
}

// —— 画案右端的现代制图工具：丁字尺、45° 三角板、三棱比例尺、马克笔筒 ——
function draftingTools(p, x, z, y) {
  const g = new T.Group(); g.position.set(x, y, z); p.add(g);
  // 丁字尺：尺身沿 x，丁头压在案沿外
  box(g, 0, 0.004, 0, 0.78, 0.006, 0.045, '#e8e5db');
  box(g, 0.02, 0.004, 0.11, 0.12, 0.006, 0.19, '#e8e5db');
  box(g, 0.02, 0.0045, 0.13, 0.1, 0.008, 0.03, '#cfcabc');
  for (let i = 0; i < 14; i++) box(g, -0.36 + i * 0.052, 0.0075, -0.016, 0.002, 0.002, i % 5 ? 0.008 : 0.014, '#5c5850');
  // 45° 三角板：Shape 挤出，中间挖一个同心三角孔
  const L = 0.3, th = 0.004;
  const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(L, 0); s.lineTo(0, L); s.lineTo(0, 0);
  const hole = new T.Path(); hole.moveTo(L * 0.16, L * 0.16); hole.lineTo(L * 0.58, L * 0.16); hole.lineTo(L * 0.16, L * 0.58); hole.lineTo(L * 0.16, L * 0.16);
  s.holes.push(hole);
  const tri = new T.Mesh(new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }), material('#d3e0db', { roughness: 0.3 }));
  tri.rotation.x = -Math.PI / 2; tri.rotation.z = 0.42;
  tri.position.set(-0.16, 0.006, 0.16); tri.castShadow = true; g.add(tri);
  // 三棱比例尺：三棱柱本身就是一个三棱柱，三个棱面各贴一排刻度（细、密，凑近才慢慢显出来）
  const sc = new T.Group(); sc.position.set(0.12, 0.016, 0.19); sc.rotation.y = -0.34; g.add(sc);
  const r = 0.014;
  const prism = new T.Mesh(new T.CylinderGeometry(r, r, 0.3, 3), material('#e8e5d8', { roughness: 0.45 }));
  prism.rotation.z = Math.PI / 2; prism.rotation.x = Math.PI / 2; prism.castShadow = true; sc.add(prism);
  // 刻度：每个棱面建一个小面组，沿法线偏移到面外，再在面组内贴一排短线，短线随面一起转
  for (let f = 0; f < 3; f++) {
    const a = (f * Math.PI * 2) / 3 - Math.PI / 2;
    const face = new T.Group(); face.rotation.x = a; face.position.set(0, Math.sin(a) * r, Math.cos(a) * r); sc.add(face);
    for (let i = 0; i < 50; i++) {
      const long = i % 10 === 0, mid = i % 5 === 0, len = long ? 0.008 : mid ? 0.0055 : 0.0036;
      box(face, -0.14 + i * 0.0057, -len / 2, 0, 0.0007, len, 0.0007, '#2f2d29');
    }
  }
  // 马克笔筒：白瓷笔筒 + 四支笔（笔帽颜色各不相同）
  cylinder(g, 0.33, 0.042, -0.02, 0.042, 0.084, '#efece2', 18, 0.04);
  const pens = [['#2f3238', -0.02, 0.01], ['#8f3f34', 0.025, -0.02], ['#3f5a48', -0.01, -0.03], ['#b08a4a', 0.03, 0.02]];
  pens.forEach(([col, dx, dz], i) => {
    const pen = cylinder(g, 0.33 + dx, 0.1, -0.02 + dz, 0.0065, 0.15, col, 8);
    pen.rotation.z = (i - 1.5) * 0.07; pen.rotation.x = (i % 2 ? 1 : -1) * 0.06;
    cylinder(g, 0.33 + dx, 0.176, -0.02 + dz, 0.0072, 0.026, '#3a3d40', 8);
  });
  // 一块橡皮 + 一支铅笔屑般的木屑（小细节，凑近才看得见）
  box(g, -0.3, 0.008, 0.24, 0.05, 0.016, 0.026, '#e9e2d2');
  return g;
}

// ======================= 右半间：方砖上铺一张地毯，现代家具都在地毯上 =======================
// 不隔断：同一间宋式房里，地毯圈出"他自己的"那一块 —— 工作台、模型台、巴塞罗那椅。
const RUG = { x0: -1.8, x1: 2.5, z0: -2.95, z1: 1.9, top: 0.0155 };
const STEEL = '#26292b';
// 镀铬与皮面：没有环境反射时镀铬是一块灰，所以吃外立面同一张 RoomEnvironment（setEnv 由 main.js 调）
const CHROME_M = new T.MeshStandardMaterial({ color: '#e4e6e8', metalness: 1, roughness: 0.16 });
const LEATHER_M = new T.MeshStandardMaterial({ color: '#1e1c1b', roughness: 0.44 });
const STRAP_M = new T.MeshStandardMaterial({ color: '#2a2725', roughness: 0.6 });
// 弯管：按折点 + 每个折角的弯曲半径生成（像真的钢管弯出来的：直段 + 圆弧）
function bentPath(pts, radii) {
  const P = pts.map((q) => new T.Vector3(...q)), path = new T.CurvePath();
  let cur = P[0].clone();
  const seg = (a, b) => { if (a.distanceTo(b) > 1e-5) path.add(new T.LineCurve3(a.clone(), b.clone())); };
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i].clone().sub(P[i - 1]).normalize(), b = P[i + 1].clone().sub(P[i]).normalize();
    const th = Math.acos(T.MathUtils.clamp(-a.dot(b), -1, 1)), t = radii[i - 1] / Math.tan(th / 2);
    const p0 = P[i].clone().addScaledVector(a, -t), p1 = P[i].clone().addScaledVector(b, t);
    seg(cur, p0); path.add(new T.QuadraticBezierCurve3(p0, P[i].clone(), p1)); cur = p1;
  }
  seg(cur, P[P.length - 1]);
  return path;
}
function steelTube(g, pts, radii, r, n = 240) {
  const m = new T.Mesh(new T.TubeGeometry(bentPath(pts, radii), n, r, 12, false), CHROME_M);
  m.castShadow = m.receiveShadow = true; g.add(m);
  for (const q of [pts[0], pts[pts.length - 1]]) { const c = new T.Mesh(new T.SphereGeometry(r, 12, 8), CHROME_M); c.position.set(...q); g.add(c); }
  return m;
}
// 扁钢：侧面轮廓（z, y）一条曲线，截面 w（轮廓面内）× th（沿 x），四边倒 1.8 mm 小圆角 → 高光沿边走
function flatBar(g, pts, x, w = 0.038, th = 0.011, n = 48) {
  const c = new T.CatmullRomCurve3(pts.map(([z, y]) => new T.Vector3(z, y, 0)), false, 'centripetal');
  const P = c.getSpacedPoints(n), bv = 0.0018, hw = w / 2 - bv, L = [], R = [];
  P.forEach((p, i) => {
    const t = c.getTangentAt(i / n);
    L.push(new T.Vector2(p.x - t.y * hw, p.y + t.x * hw)); R.push(new T.Vector2(p.x + t.y * hw, p.y - t.x * hw));
  });
  const geo = new T.ExtrudeGeometry(new T.Shape([...L, ...R.reverse()]), { depth: th - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2 });
  geo.translate(0, 0, -(th - 2 * bv) / 2);
  const m = new T.Mesh(geo, CHROME_M); m.rotation.y = -Math.PI / 2; m.position.x = x;   // 形状 (x,y) → 侧面 (z,y)，挤出 → x
  m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
// 横撑：两侧扁钢之间的一根扁钢（截面 w × 0.011，绕 x 转 rx 与曲线贴合）
function crossBar(g, y, z, len, rx, w = 0.034) {
  const m = new T.Mesh(new T.BoxGeometry(len, w, 0.011), CHROME_M);
  m.position.set(0, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
// 拉扣软包：一块块圆角小方垫拼成（垫与垫之间自然压出缝），缝的交点钉皮扣
// 局部坐标：x 宽 W，z 深 D，y 厚 Tk，中心在原点
function tufted(g, W, D, Tk, cols, rows) {
  const c = new T.Group(); g.add(c);
  const add = (geo, x, y, z, mat = LEATHER_M) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; c.add(m); return m; };
  add(new RoundedBoxGeometry(W - 0.01, Tk * 0.62, D - 0.01, 3, 0.022), 0, -Tk * 0.16, 0);
  const pw = W / cols, pd = D / rows, r = Math.min(Tk / 2, pw / 2, pd / 2) * 0.78;
  const pad = new RoundedBoxGeometry(pw - 0.002, Tk, pd - 0.002, 3, r);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) add(pad, -W / 2 + pw * (i + 0.5), 0, -D / 2 + pd * (j + 0.5));
  const btn = new T.SphereGeometry(0.0068, 10, 6);
  for (let i = 1; i < cols; i++) for (let j = 1; j < rows; j++) add(btn, -W / 2 + pw * i, Tk / 2 - r * 0.62, -D / 2 + pd * j, STRAP_M);
  return c;
}
// 地毯：方砖上一张羊毛地毯 —— 燕麦色毯面 + 一圈炭灰宽边，毯面有毛纤维的凹凸
function rug(p) {
  const { x0, x1, z0, z1, top } = RUG, W = x1 - x0, D = z1 - z0, pw = 1024, ph = Math.round((1024 * D) / W), k = pw / W;
  const cv = (fill) => { const c = document.createElement('canvas'); c.width = pw; c.height = ph; fill(c.getContext('2d')); return c; };
  const hsh = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const band = 0.11 * k, line = 0.018 * k, gap = 0.05 * k;
  const col = cv((c) => {
    c.fillStyle = '#c9c1b0'; c.fillRect(0, 0, pw, ph);
    for (let i = 0; i < 26000; i++) { const v = 176 + hsh(i) * 46; c.fillStyle = `rgba(${v + 8},${v},${v - 14},.32)`; c.fillRect(hsh(i + 0.1) * pw, hsh(i + 0.2) * ph, 1 + hsh(i + 0.3) * 2, 1); }
    c.fillStyle = '#3a3835'; c.fillRect(0, 0, pw, band); c.fillRect(0, ph - band, pw, band); c.fillRect(0, 0, band, ph); c.fillRect(pw - band, 0, band, ph);
    c.strokeStyle = '#3a3835'; c.lineWidth = line; const o = band + gap + line / 2; c.strokeRect(o, o, pw - 2 * o, ph - 2 * o);   // 内侧一道细线
    for (let i = 0; i < 9000; i++) { const x = hsh(i + 0.4) * pw, y = hsh(i + 0.5) * ph; if (x > band && x < pw - band && y > band && y < ph - band) continue; c.fillStyle = `rgba(90,86,80,${0.2 + hsh(i) * 0.25})`; c.fillRect(x, y, 2, 1); }
  });
  const bump = cv((c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, pw, ph);
    for (let i = 0; i < 40000; i++) { const v = Math.round(90 + hsh(i + 0.7) * 90); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(hsh(i + 0.8) * pw, hsh(i + 0.9) * ph, 2, 2); }
    c.fillStyle = 'rgba(40,40,40,.5)'; const o = band; c.fillRect(o - 1, o - 1, pw - 2 * o + 2, 2); c.fillRect(o - 1, ph - o - 1, pw - 2 * o + 2, 2); c.fillRect(o - 1, o, 2, ph - 2 * o); c.fillRect(pw - o - 1, o, 2, ph - 2 * o);
  });
  const tm = new T.CanvasTexture(col), tb = new T.CanvasTexture(bump);
  tm.colorSpace = T.SRGBColorSpace; tm.anisotropy = tb.anisotropy = 8;
  box(p, (x0 + x1) / 2, (top - 0.0005 + 0.005) / 2, (z0 + z1) / 2, W, top - 0.0005 - 0.005, D, '#34322f');   // 毯身厚 1 cm，侧边是炭灰包边
  const face = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: tm, bumpMap: tb, bumpScale: 1.4, roughness: 1 }));
  face.rotation.x = -Math.PI / 2; face.position.set((x0 + x1) / 2, top, (z0 + z1) / 2); face.receiveShadow = true; p.add(face);
}
// 大工作台：白色台面 + 两副黑钢 A 字架
function workTable(p, x, z, w = 2.4, d = 0.95, h = 0.75) {
  const g = new T.Group(); g.position.set(x, 0, z); p.add(g);
  box(g, 0, h - 0.015, 0, w, 0.03, d, '#f1efe9');
  for (const s of [-1, 1]) {
    const lx = s * (w / 2 - 0.3);
    for (const sz of [-1, 1]) rod(g, [lx, 0, sz * (d / 2 - 0.08)], [lx, h - 0.03, sz * 0.12], 0.014, STEEL);
    box(g, lx, h - 0.04, 0, 0.04, 0.02, d - 0.1, STEEL);
    box(g, lx, 0.28, 0, 0.025, 0.025, d - 0.32, STEEL);
  }
  box(g, 0, 0.28, 0, w - 0.6, 0.025, 0.025, STEEL);
  return g;
}
// 悬臂椅（布劳耶 B33 式）：一根 Ø25 镀铬钢管一笔弯成 —— 左靠背 → 座 → 前腿 → 地脚 → 后面绕一个 U → 右边原路回去
// 局部：+z 是椅子正面；座高 0.46，靠背顶 0.84，宽 0.47
function cantilever(p, x, z, ry) {
  const g = new T.Group(); g.position.set(x, RUG.top, z); g.rotation.y = ry; p.add(g);
  const r = 0.0125, s = 0.22, side = (k) => [[k * s, 0.84, -0.25], [k * s, 0.44, -0.18], [k * s, 0.445, 0.25], [k * s, r, 0.25], [k * s, r, -0.3]];
  const L = side(-1), R = side(1).reverse();
  steelTube(g, [...L, ...R], [0.05, 0.07, 0.07, 0.06, 0.06, 0.07, 0.07, 0.05], r, 420);
  // 皮面：座面一张、靠背一条，都包过钢管（比管外沿再宽 1 cm）
  const seat = new T.Mesh(new RoundedBoxGeometry(2 * s + 0.045, 0.016, 0.46, 2, 0.007), LEATHER_M);
  seat.position.set(0, 0.442 + r + 0.006, 0.035); seat.castShadow = seat.receiveShadow = true; g.add(seat);
  const ang = Math.atan2(0.07, 0.4);                   // 靠背管的后仰角
  const back = new T.Mesh(new RoundedBoxGeometry(2 * s + 0.045, 0.21, 0.014, 2, 0.006), LEATHER_M);
  back.position.set(0, 0.705, -0.226); back.rotation.x = -ang; back.castShadow = back.receiveShadow = true; g.add(back);
  return g;
}
// 巴塞罗那椅（密斯 1929）：75 × 77 × 77 cm。两侧各一对扁钢弯成 X：
//   A：前脚 → 一路往后上方弯到靠背顶（越往上越陡）     B：后脚 → 往前上方弯到座前沿（越往前越平）
// 三道扁钢横撑 + 座下皮带 + 拉扣皮垫（座 5×4、背 5×4）
function barcelona(p, x, z, ry) {
  const g = new T.Group(); g.position.set(x, RUG.top, z); g.rotation.y = ry; p.add(g);
  const A = [[0.37, 0.017], [0.24, 0.06], [0.08, 0.15], [-0.08, 0.28], [-0.2, 0.43], [-0.28, 0.6], [-0.32, 0.77]];
  const B = [[-0.37, 0.017], [-0.3, 0.13], [-0.19, 0.24], [-0.04, 0.31], [0.14, 0.348], [0.37, 0.36]];
  const X = 0.345;
  for (const s of [-1, 1]) { flatBar(g, A, s * X); flatBar(g, B, s * X); }
  // 横撑：贴着曲线，板面顺着曲线切向
  const curve = (pts) => new T.CatmullRomCurve3(pts.map(([z, y]) => new T.Vector3(0, y, z)), false, 'centripetal');
  const ca = curve(A), cb = curve(B);
  for (const [c, u] of [[cb, 0.985], [ca, 0.52], [ca, 0.9]]) {
    const q = c.getPointAt(u), t = c.getTangentAt(u);
    crossBar(g, q.y, q.z, 2 * X, Math.atan2(t.z, t.y));
  }
  // 座垫：前高后低 0.1 rad；底下四条皮带搭在两侧扁钢之间
  const seat = new T.Group(); seat.position.set(0, 0.372, 0.08); seat.rotation.x = -0.1; g.add(seat);
  tufted(seat, 0.66, 0.58, 0.075, 5, 4);
  for (const zz of [-0.16, -0.02, 0.12, 0.26]) {
    const y = 0.333 + 0.1 * (zz - 0.08) - 0.006, st = new T.Mesh(new T.BoxGeometry(2 * X - 0.012, 0.005, 0.05), STRAP_M);
    st.position.set(0, y, zz); st.rotation.x = -0.1; st.castShadow = true; g.add(st);
  }
  // 靠垫：顺着 A 上段后仰约 20°（扣面朝前上）
  const tilt = Math.atan2(0.12, 0.34), back = new T.Group(); back.position.set(0, 0.57, -0.235); back.rotation.x = Math.PI / 2 - tilt; g.add(back);
  tufted(back, 0.66, 0.46, 0.075, 5, 4);
  for (const yy of [-0.12, 0.04, 0.2]) {                  // 背后两条皮带（从背面看得见）
    const st = new T.Mesh(new T.BoxGeometry(2 * X - 0.012, 0.005, 0.05), STRAP_M);
    st.position.set(0, -0.0375 - 0.006, yy); back.add(st);
  }
  return g;
}
// 脚凳：59 × 58 × 37 cm，两侧扁钢对称交叉，顶上一块拉扣软垫（5×5）
function ottoman(p, x, z, ry) {
  const g = new T.Group(); g.position.set(x, RUG.top, z); g.rotation.y = ry; p.add(g);
  const C = [[-0.27, 0.015], [-0.16, 0.085], [-0.04, 0.175], [0.1, 0.25], [0.27, 0.29]];
  const X = 0.27;
  for (const s of [-1, 1]) { flatBar(g, C, s * X, 0.034); flatBar(g, C.map(([z, y]) => [-z, y]), s * X, 0.034); }
  for (const zz of [-0.255, 0.255]) crossBar(g, 0.284, zz, 2 * X, Math.atan2(0.17, 0.04));
  const top = new T.Group(); top.position.set(0, 0.3 + 0.0375, 0); g.add(top);
  tufted(top, 0.58, 0.57, 0.075, 5, 5);
  return g;
}
// 建筑师台灯（Tolomeo 式）：底座压在台面上，两节铝臂，斜着探到图纸上方
function archLamp(p, x, y, z, ry) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  cylinder(g, 0, 0.012, 0, 0.11, 0.024, '#b9bcbf', 24);
  const a = [0, 0.02, 0], b = [0, 0.5, -0.1], c = [0, 0.66, 0.36];
  rod(g, a, b, 0.008, '#b9bcbf'); rod(g, b, c, 0.007, '#b9bcbf');
  rod(g, [0, 0.4, -0.09], [0, 0.5, -0.28], 0.004, '#8e9194');                  // 平衡杆
  const head = cylinder(g, c[0], c[1] - 0.06, c[2] + 0.03, 0.07, 0.13, '#c3c6c9', 20, 0.025);
  head.rotation.x = 0.35;
  return g;
}
// 白色模型台：密斯馆放在上面，和左边的宋式殿堂小模对看
function plinth(p, x, z, w, d, h) { box(p, x, h / 2, z, w, h, d, '#ecebe6'); box(p, x, 0.03, z, w - 0.04, 0.06, d - 0.04, '#cfccc4'); }
// 台面上的 A0 平面图：柱网 + 自由墙 + 轴号 + 图签（现代制图语言，和宋式"地盘"对照）
function planTex() {
  return texture((c, W, H) => {
    c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#2b2e30'; c.fillStyle = '#2b2e30'; c.lineWidth = 2;
    c.strokeRect(24, 24, W - 48, H - 48);
    const ox = 110, oy = 110, nx = 6, nz = 4, dx = (W - 420) / nx, dz = (H - 220) / nz;
    c.setLineDash([14, 6, 3, 6]); c.lineWidth = 1; c.strokeStyle = '#9a9c9c';
    for (let i = 0; i <= nx; i++) { c.beginPath(); c.moveTo(ox + i * dx, oy - 50); c.lineTo(ox + i * dx, oy + nz * dz + 30); c.stroke(); }
    for (let j = 0; j <= nz; j++) { c.beginPath(); c.moveTo(ox - 50, oy + j * dz); c.lineTo(ox + nx * dx + 30, oy + j * dz); c.stroke(); }
    c.setLineDash([]); c.strokeStyle = '#2b2e30';
    c.font = '600 20px "Helvetica Neue", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i <= nx; i++) { c.beginPath(); c.arc(ox + i * dx, oy - 70, 17, 0, 7); c.lineWidth = 1.5; c.stroke(); c.fillText(String(i + 1), ox + i * dx, oy - 69); }
    for (let j = 0; j <= nz; j++) { c.beginPath(); c.arc(ox - 70, oy + j * dz, 17, 0, 7); c.stroke(); c.fillText('ABCDE'[j], ox - 70, oy + j * dz + 1); }
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) c.fillRect(ox + i * dx - 6, oy + j * dz - 6, 12, 12);   // 十字钢柱
    c.lineWidth = 3; c.strokeRect(ox + 8, oy + 8, nx * dx - 16, nz * dz - 16);   // 玻璃外墙
    c.fillStyle = '#3a3d3f';
    c.fillRect(ox + dx * 1.4, oy + dz * 0.9, dx * 1.8, 10);       // 自由墙
    c.fillRect(ox + dx * 3.6, oy + dz * 1.5, 10, dz * 1.6);
    c.fillRect(ox + dx * 4.2, oy + dz * 2.9, dx * 1.3, 10);
    c.fillStyle = 'rgba(122,138,144,.22)'; c.fillRect(ox + dx * 0.6, oy + dz * 2.4, dx * 1.6, dz * 1.1);   // 水池
    // 图签
    const tx = W - 280, ty = H - 200;
    c.strokeStyle = '#2b2e30'; c.lineWidth = 1.5; c.strokeRect(tx, ty, 240, 160);
    for (const y of [40, 80, 120]) { c.beginPath(); c.moveTo(tx, ty + y); c.lineTo(tx + 240, ty + y); c.stroke(); }
    c.fillStyle = '#2b2e30'; c.textAlign = 'left'; c.font = '600 18px "PingFang SC", sans-serif';
    c.fillText('一层平面图', tx + 14, ty + 21); c.font = '15px "Helvetica Neue", Arial, sans-serif';
    c.fillText('PLAN  1:100', tx + 14, ty + 61); c.fillText('A-101', tx + 14, ty + 101); c.fillText('REV 07', tx + 14, ty + 141);
    // 指北针
    c.beginPath(); c.arc(W - 160, 120, 34, 0, 7); c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.moveTo(W - 160, 82); c.lineTo(W - 172, 132); c.lineTo(W - 148, 132); c.closePath(); c.fill();
  }, 1189, 841);
}

// —— 画案（平头案）、圈椅、灯笼 ——
function anTable(p, x, z, w, d, h, color = COL.dark) {
  box(p, x, h - 0.03, z, w, 0.06, d, color);
  box(p, x, h - 0.1, z + d / 2 - 0.05, w - 0.3, 0.08, 0.025, color);   // 牙板
  box(p, x, h - 0.1, z - d / 2 + 0.05, w - 0.3, 0.08, 0.025, color);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lx = x + sx * (w / 2 - 0.2), lz = z + sz * (d / 2 - 0.08);
    const leg = box(p, lx, (h - 0.06) / 2, lz, 0.05, h - 0.06, 0.05, color); leg.rotation.z = -sx * 0.03;
  }
  for (const sx of [-1, 1]) box(p, x + sx * (w / 2 - 0.2), 0.16, z, 0.03, 0.03, d - 0.16, color);   // 托泥横枨
}
function quanyi(p, x, z, ry = 0, color = COL.dark) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  box(g, 0, 0.46, 0, 0.56, 0.04, 0.46, color);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, sx * 0.25, 0.23, sz * 0.2, 0.04, 0.46, 0.04, color);
  box(g, 0, 0.72, -0.21, 0.36, 0.5, 0.03, '#5a4434');        // 靠背板
  // 圈：半圆扶手
  const ring = new T.Mesh(new T.TorusGeometry(0.28, 0.018, 6, 24, Math.PI), material(color));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.86, 0); ring.rotation.z = Math.PI; g.add(ring);
  for (const sx of [-1, 1]) box(g, sx * 0.27, 0.67, 0.05, 0.03, 0.4, 0.03, color);
}
function lantern(p, x, z) {
  box(p, x, 0.03, z, 0.3, 0.06, 0.3, COL.dark);
  cylinder(p, x, 0.8, z, 0.018, 1.5, COL.dark, 8);
  box(p, x, 1.62, z, 0.3, 0.025, 0.3, COL.dark);
  box(p, x, 1.42, z, 0.26, 0.38, 0.26, '#f2dfb4', { emissive: '#f2c98a', emissiveIntensity: 0.55 });
  box(p, x, 1.22, z, 0.3, 0.025, 0.3, COL.dark);
}

// —— 图样立轴：绫裱天头地头 + 画心 + 竖排题签 ——
function scrollTex(draw, title) {
  return texture((c, W, H) => {
    c.fillStyle = '#6f8a83'; c.fillRect(0, 0, W, H);                  // 绫
    c.fillStyle = '#c9b98f'; c.fillRect(0, H * 0.15, W, 6); c.fillRect(0, H * 0.9 - 6, W, 6);   // 惊燕
    const px = 34, py = H * 0.15 + 18, pw = W - 68, ph = H * 0.75 - 36;
    c.fillStyle = '#ece3cb'; c.fillRect(px, py, pw, ph);              // 画心
    c.strokeStyle = '#3b3129'; c.fillStyle = '#3b3129'; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round';
    c.save(); c.translate(px, py); draw(c, pw, ph); c.restore();
    // 竖排题签（画心右上角）
    c.fillStyle = '#3b3129'; c.font = `600 30px ${SONG}`; c.textAlign = 'center'; c.textBaseline = 'top';
    [...title].forEach((ch, i) => c.fillText(ch, px + pw - 30, py + 20 + i * 34));
    c.fillStyle = '#a3402f'; c.fillRect(px + pw - 44, py + 28 + title.length * 34, 28, 28);   // 朱印
  }, 512, 1024);
}
const DRAW = {
  // 殿堂草架侧样：台基、檐柱 / 内柱、梁栿层层、举折屋面
  section(c, w, h) {
    const cx = w / 2 - 20, g = h * 0.86, s = w * 0.36;
    c.strokeRect(cx - s * 1.15, g, s * 2.3, 26);
    const top = g - h * 0.3;
    for (const k of [-1, 1]) { c.strokeRect(cx + k * s - 8, top, 16, g - top); c.strokeRect(cx + k * s * 0.45 - 8, top - 70, 16, g - top + 70); }
    for (let i = 0; i < 4; i++) { const y = top - 70 - i * 46, l = s * (1.05 - i * 0.26); c.strokeRect(cx - l, y - 22, l * 2, 22); if (i < 3) { c.strokeRect(cx - l * 0.72 - 6, y - 46, 12, 24); c.strokeRect(cx + l * 0.72 - 6, y - 46, 12, 24); } }
    const ridge = top - 70 - 3 * 46 - 60;
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(cx + k * s * 1.5, top - 20); c.quadraticCurveTo(cx + k * s * 0.55, top - 60, cx, ridge); c.stroke(); }
    c.beginPath(); c.moveTo(cx, ridge - 10); c.lineTo(cx, g + 26); c.setLineDash([10, 8]); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); c.lineWidth = 3;
  },
  // 斗拱正样：两朵并列
  dougong(c, w, h) {
    const f = 1.9;
    for (const ox of [w * 0.28, w * 0.62]) {
      let y = h * 0.78;
      const R = (cw, ch) => { c.strokeRect(ox - (cw * f) / 2, y - ch * f, cw * f, ch * f); };
      c.beginPath(); c.moveTo(ox - 16 * f, y - 8 * f); c.lineTo(ox - 12 * f, y); c.lineTo(ox + 12 * f, y); c.lineTo(ox + 16 * f, y - 8 * f); c.closePath(); c.stroke();
      y -= 8 * f; R(32, 12); y -= 12 * f;
      for (const [len] of [[62], [92], [72]]) { R(len, 15); y -= 15 * f; for (const sx of [-1, 1]) c.strokeRect(ox + sx * (len / 2 - 9) * f - 7 * f, y - 6 * f, 14 * f, 6 * f); y -= 6 * f; }
      R(110, 22);
      c.beginPath(); c.moveTo(ox, h * 0.82); c.lineTo(ox, h * 0.9); c.stroke();
    }
    c.fillStyle = '#3b3129'; c.font = `24px ${SONG}`; c.fillText('柱頭鋪作', w * 0.2, h * 0.88); c.fillText('補間鋪作', w * 0.54, h * 0.88);
  },
  // 地盘：金箱斗底槽柱网
  plan(c, w, h) {
    const ox = 50, oy = 140, dx = (w - 150) / 4, dy = (h - 300) / 6;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 6; j++) {
      const inner = i > 0 && i < 4 && j > 0 && j < 6, ring = inner && (i === 1 || i === 3 || j === 1 || j === 5);
      if (inner && !ring) continue;
      c.beginPath(); c.arc(ox + i * dx, oy + j * dy, ring ? 9 : 12, 0, 7); c.fill();
    }
    c.lineWidth = 1.5; c.strokeRect(ox, oy, 4 * dx, 6 * dy); c.setLineDash([8, 6]); c.strokeRect(ox + dx, oy + dy, 2 * dx, 4 * dy); c.setLineDash([]); c.lineWidth = 3;
    c.font = `22px ${SONG}`; ['一', '二', '三', '四', '五'].forEach((t, i) => c.fillText(t, ox + i * dx - 10, oy - 24));
  },
  // 材分：以材为祖
  cai(c, w, h) {
    const ox = 60, oy = 150, s = 13;
    c.strokeRect(ox, oy, 10 * s, 15 * s); c.strokeRect(ox, oy + 15 * s, 10 * s, 6 * s);
    c.font = `22px ${SONG}`; c.fillText('材廣十五分', ox + 10 * s + 14, oy + 7 * s); c.fillText('厚十分', ox + 10, oy - 14); c.fillText('栔廣六分', ox + 10 * s + 14, oy + 19 * s);
    const g = [9, 8.25, 7.5, 7.2, 6.6, 6, 5.25, 4.5];
    let x = ox; const y = h * 0.84;
    g.forEach((a, i) => { const ww = a * 2.6, hh = a * 3.9; c.strokeRect(x, y - hh, ww, hh); c.fillText('一二三四五六七八'[i], x + ww / 2 - 11, y + 30); x += ww + 12; });
    c.font = `600 34px ${SONG}`; c.fillText('凡構屋之制', ox, h * 0.56); c.fillText('皆以材為祖', ox, h * 0.56 + 46);
  },
};
function scroll(p, x, y, z, w, h, draw, title, ry = 0) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  const m = panel(g, 0, 0, 0, w, h, scrollTex(draw, title)); m.material.transparent = false;
  // 天杆与地轴
  const bar = cylinder(g, 0, h / 2 + 0.012, 0.012, 0.012, w + 0.04, COL.dark, 8); bar.rotation.z = Math.PI / 2;
  const axle = cylinder(g, 0, -h / 2 - 0.02, 0.02, 0.022, w + 0.16, COL.dark, 10); axle.rotation.z = Math.PI / 2;
  return g;
}

// —— 方砖地面：一块砖一张贴图，RepeatWrapping 铺满（有 mipmap，远看不闪；替代原来的 1px 网格线）——
function brickFloor(p, x0, x1, z0, z1) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#3f4a51'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#5a666e'; g.fillRect(5, 5, 246, 246);
  for (let i = 0; i < 600; i++) { const v = 80 + ((i * 37) % 30); g.fillStyle = `rgba(${v},${v + 10},${v + 16},.25)`; g.fillRect((i * 97) % 246 + 5, (i * 53) % 246 + 5, 3, 2); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
  const W = x1 - x0, D = z1 - z0, tile = 0.624;                // 方砖二尺
  t.repeat.set(W / tile, D / tile);
  const m = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: t, roughness: 0.92 }));
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2); m.receiveShadow = true; p.add(m);
}

// —— 材分八等：八根标准截面的木料（宋尺：一等材广九寸厚六寸 … 八等材广四寸五分厚三寸）——
const CAI = [9, 8.25, 7.5, 7.2, 6.6, 6, 5.25, 4.5];
function caiRack(p, x, z0, z1) {
  const L = z1 - z0, zc = (z0 + z1) / 2, rk = new T.Group(); p.add(rk);
  box(p, x, 0.05, zc, 0.5, 0.1, L, COL.dark);
  CAI.forEach((a, i) => {
    const z = z0 + 0.2 + (i * (L - 0.4)) / 7, gw = a * CUN, th = (a * CUN * 2) / 3, h = 1.45 - i * 0.07;
    box(rk, x, 0.1 + h / 2, z, th, h, gw, i % 2 ? '#a9845a' : '#b8936a');
    const lab = text(p, `${'一二三四五六七八'[i]}等`, x + 0.252, 0.05, z, 0.3, 0.075, '#e8dcc0', null, 64);
    lab.rotation.y = Math.PI / 2;
  });
  return rk;
}

// —— 落木：进入房间时，木构一块块从上方落下、按营造顺序搭起来 ——
// 立柱 → 阑额、普拍枋 → 斗拱逐层（栌斗、泥道拱 / 华拱、散斗 …）→ 柱头枋、撩檐枋；沿左墙由前往后、再沿背墙向右扫过去。
// 做法：把这些构件从静态合批里取出，按材质合并成少数几个网格，每个顶点带一个 aDrop =（开始时刻, 下落高度），
// 在顶点着色器里统一位移（阴影用同样注入的深度材质）——几百块木头只多十来个绘制调用，落地后与静态模型逐像素一致。
const DUR = 0.62;                               // 每块下落用时（秒）：前 80% 自由落体，后 20% 一次小回弹
const DROP = { uT: { value: 1e3 } };            // 动画时钟（秒）；很大 = 全部落定
const VERT = `
attribute vec2 aDrop;
uniform float uDropT;
float dropOff() {
  float k = (uDropT - aDrop.x) / ${DUR.toFixed(2)};
  if (k <= 0.0) return 1e4;                     // 还没开始落：移出视野
  if (k >= 1.0) return 0.0;
  float p = k / 0.8;
  if (p < 1.0) return aDrop.y * (1.0 - p * p);
  return aDrop.y * 0.035 * sin(3.14159 * (k - 0.8) / 0.2);
}`;
function dropInject(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDropT = DROP.uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += dropOff();');
  };
  m.customProgramCacheKey = () => 'drop701';
  return m;
}
const dropDepth = dropInject(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }));
const dropMats = new Map();
const dropMat = (src) => { if (!dropMats.has(src.uuid)) dropMats.set(src.uuid, dropInject(src.clone())); return dropMats.get(src.uuid); };
const hash = (n) => { const v = Math.sin(n * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
const STATIC = new Set([COL.stone]);            // 柱础、台基是石头：原地不动，给落下的木头一个"落点"
let dropEnd = 0, seq = 0;
// groups 里的木构件 → p 下一个不合批的组；when(box, center) 给出开始时刻，fall 为下落高度范围
function bakeDrop(p, anim, groups, when, fall = [2.4, 3.3]) {
  p.updateWorldMatrix(true, true);
  const inv = p.matrixWorld.clone().invert(), M = new T.Matrix4(), bb = new T.Box3(), c = new T.Vector3(), byMat = new Map(), kill = [];
  for (const g of groups) g.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.material.map || STATIC.has('#' + o.material.color.getHexString())) return;
    M.multiplyMatrices(inv, o.matrixWorld);
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(M);
    for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    if (!geo.getAttribute('uv')) geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
    geo.computeBoundingBox(); bb.copy(geo.boundingBox); bb.getCenter(c);
    const i = seq++, t0 = when(bb, c) + hash(i) * 0.05, h = fall[0] + hash(i + 0.5) * (fall[1] - fall[0]);
    dropEnd = Math.max(dropEnd, t0 + DUR);
    const n = geo.getAttribute('position').count, a = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) { a[k * 2] = t0; a[k * 2 + 1] = h; }
    geo.setAttribute('aDrop', new T.BufferAttribute(a, 2));
    if (!byMat.has(o.material.uuid)) byMat.set(o.material.uuid, { m: o.material, geos: [] });
    byMat.get(o.material.uuid).geos.push(geo); kill.push(o);
  });
  kill.forEach((o) => o.parent.remove(o));
  const set = new T.Group(); anim.add(set);       // 一组一个碰撞包围盒（木料架要能挡人；檐下一圈超宽，碰撞由柱础负责）
  for (const { m, geos } of byMat.values()) {
    const mesh = new T.Mesh(mergeGeometries(geos), dropMat(m));
    mesh.customDepthMaterial = dropDepth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    set.add(mesh); geos.forEach((g) => g.dispose());
  }
}

export const arch701 = {
  build(p, R) {
    // 室内范围（房间局部）：内皮 x -7.69…3.19，z -3.69…3.9，墙高 3.2
    brickFloor(p, -7.69, 3.19, -3.69, 3.88);                        // 方砖铺满整间
    // 背墙檐下：5 柱 4 间
    const back = new T.Group(); back.position.set(0, 0, -3.42); p.add(back);
    const bx = [-7.42, -4.85, -2.25, 0.35, 2.92];
    frieze(back, bx);
    // 左墙檐下：4 柱 3 间（+z 朝室内 → 绕 y 转 90°，局部 x 沿墙指向 -z）
    // 转角柱与转角铺作归背墙；左墙整体抬 3 mm，两向枋子在转角相交处顶面不共面
    const left = new T.Group(); left.position.set(-7.42, 0.003, 0); left.rotation.y = Math.PI / 2; p.add(left);
    frieze(left, [-3.75, -1.5, 0.95, 3.42], 3);
    // 四轴图样（挂在开间正中，阑额以下）
    const draws = [[DRAW.section, '殿堂草架側樣'], [DRAW.dougong, '鋪作轉角正樣'], [DRAW.plan, '金箱斗底槽'], [DRAW.cai, '材分之制']];
    draws.forEach(([d, t], i) => scroll(p, (bx[i] + bx[i + 1]) / 2, 1.42, -3.6, 0.92, 1.72, d, t));
    // 左墙匾：以材为祖
    box(p, -7.6, 1.98, 2.625, 0.05, 0.42, 1.3, COL.dark);
    const pt = text(p, '以 材 為 祖', -7.57, 1.98, 2.625, 1.18, 0.32, '#d9c48f', null, 72); pt.rotation.y = Math.PI / 2;
    // 左墙下：材分八等木料架（柱 -0.95 与 1.5 之间的一间）
    const rack = caiRack(p, -6.95, -0.72, 1.27);
    // 画案 + 圈椅 + 纸 + 界尺 + 笔架 + 灯笼
    anTable(p, -5.25, -2.3, 2.5, 0.92, 0.8);
    const sheet = panel(p, -5.88, 0.802, -2.3, 1.24, 0.7, scrollTex(DRAW.section, '草樣'));
    sheet.rotation.x = -Math.PI / 2; sheet.material.transparent = false;
    box(p, -5.02, 0.81, -2.06, 0.04, 0.012, 0.6, '#c9b07c');       // 界尺（宋式，靠左）
    box(p, -4.72, 0.85, -2.62, 0.22, 0.08, 0.06, COL.dark);        // 笔架
    for (const dx of [-0.07, 0, 0.07]) cylinder(p, -4.72 + dx, 0.92, -2.62, 0.006, 0.22, '#c9b07c', 6);
    box(p, -4.44, 0.815, -2.62, 0.15, 0.03, 0.22, '#2a2a2a');      // 砚
    // 案右端：现代制图工具（丁字尺 / 三角板 / 比例尺 / 马克笔筒），宋式物件整体让到左边
    draftingTools(p, -4.62, -2.1, 0.803);
    quanyi(p, -5.25, -1.35, Math.PI);
    lantern(p, -3.55, -2.75);
    // 中：殿堂小模的低案（模型案本身静态，殿堂小模参与落木）
    anTable(p, -5.0, 0.35, 1.9, 1.2, 0.56, '#4a382b');
    const model = hall(p, -5.0, 0.56, 0.35, -0.1);
    // 斗拱大样（1:10，每分 1.05 cm），坐在石台 + 柱头 + 普拍枋上；站在两半间交界的前沿，两边都看得见
    const sx = -3.35, sz = 1.45, ry = -0.35;
    const base = new T.Group(); base.position.set(sx, 0, sz); base.rotation.y = ry; p.add(base);
    box(base, 0, 0.15, 0, 1.0, 0.3, 1.0, COL.stone);
    cylinder(base, 0, 0.3 + 0.24, 0, 0.17, 0.48, COL.zhu, 24, 0.155);
    box(base, 0, 0.78 + 0.0, 0, 0.5, 0.12, 0.13, COL.zhu);           // 阑额断面
    box(base, 0, 0.87, 0, 0.62, 0.06, 0.26, COL.fang);               // 普拍枋
    const dg = new T.Group(); dg.position.set(0, 0.9, 0); base.add(dg);
    dougong(dg, 0.0105, { inner: true, ang: true, beam: 130 });
    // 标签：铺作名
    text(base, '五鋪作 單抄單昂', 0, 0.15, 0.505, 0.9, 0.12, '#3b3129', null, 56);
    // 前沿尺寸注记：保留建筑师的"标注"语言
    text(p, '面闊 一丈二尺', -5.0, 0.012, 1.25, 1.4, 0.2, '#c2e1ee', null, 48).rotation.x = -Math.PI / 2;

    // —— 右半间：方砖上一张地毯，现代家具都放在地毯上（静态，进门就在；不参与落木）——
    rug(p);
    // 后区：大工作台 + 两把悬臂椅 + 建筑师台灯 + 平面图
    workTable(p, 0.3, -2.0, 2.6, 0.95, 0.75);
    cantilever(p, -0.35, -1.18, Math.PI + 0.08);
    cantilever(p, 0.95, -1.15, Math.PI - 0.1);
    archLamp(p, 1.35, 0.75, -2.35, -0.5);
    const plan = panel(p, 0.0, 0.752, -2.0, 1.19, 0.84, planTex());     // A0 平面图摊在台面上
    plan.rotation.x = -Math.PI / 2; plan.rotation.z = 0.04; plan.material.transparent = false;
    rolledDrawings(p, 2.56, -3.24, 0.12);
    sampleBoard(p, 2.8, -1.75, -Math.PI / 2);                          // 靠右墙，正面朝室内
    // 中区：白色模型台 + 密斯馆小模（与左边的宋式殿堂小模对看）
    plinth(p, -0.95, 0.35, 1.2, 0.95, 0.86);
    pavilion(p, -0.95, 0.86, 0.35, 0.2);
    // 右前：巴塞罗那椅 + 脚凳，朝向窗
    barcelona(p, 1.95, 0.55, -0.64);
    ottoman(p, 1.45, 1.25, -0.64);

    // —— 落木编排（秒）——
    const anim = new T.Group(); anim.userData.noBatch = true; p.add(anim);
    dropEnd = 0; seq = 0;
    // 檐下一圈：路径 0…1 = 左墙由前往后（0–0.42）→ 背墙由左往右（0.42–1）
    const path = (q) => (q.x < -6.9 && q.z > -3.1 ? ((3.6 - q.z) / 7.0) * 0.42 : 0.42 + ((q.x + 7.6) / 10.7) * 0.58);
    const lift = (y) => (y < 2.3 ? 0 : 0.9 + ((y - 2.3) / 0.85) * 2.1);   // 柱子先立；2.3 m 以上按高度逐层往上搭
    bakeDrop(p, anim, [back, left], (b, q) => lift(b.min.y) + 0.75 * T.MathUtils.clamp(path(q), 0, 1));
    // 斗拱大样：柱 → 阑额 → 普拍枋 → 一层层斗拱，和檐下同时开始
    bakeDrop(p, anim, [base], (b) => 0.5 + ((b.min.y - 0.3) / 1.45) * 2.6);
    // 材分八等：一等到八等依次插上架
    bakeDrop(p, anim, [rack], (b, q) => 0.3 + ((q.z + 0.72) / 1.99) * 1.0);
    // 殿堂小模最后合拢：柱 → 殿身 → 铺作 → 屋面 → 正脊鸱吻（落得低，像放上去）
    bakeDrop(p, anim, [model], (b) => 2.9 + ((b.min.y - 0.56) / 0.55) * 1.3, [0.9, 1.3]);
    this.end = dropEnd;
  },
  // —— 播放控制（main.js 调用）。t：动画时钟（秒），null = 落定 ——
  t: null, frozen: false, end: 5,
  // 镀铬吃环境反射（main.js 把外立面那张 RoomEnvironment 传进来）
  setEnv(env) { CHROME_M.envMap = env; CHROME_M.envMapIntensity = 0.9; LEATHER_M.envMap = env; LEATHER_M.envMapIntensity = 0.35; CHROME_M.needsUpdate = LEATHER_M.needsUpdate = true; },
  get playing() { return this.t != null && !this.frozen; },
  play(delay = 0) { this.t = -delay; this.frozen = false; DROP.uT.value = this.t; },
  freeze(t) { this.t = t; this.frozen = true; DROP.uT.value = t; },
  finish() { this.t = null; this.frozen = false; DROP.uT.value = 1e3; },
  update(dt) {
    if (!this.playing) return;
    this.t += dt; DROP.uT.value = this.t;
    if (this.t > this.end + 0.1) this.finish();
  },
};
