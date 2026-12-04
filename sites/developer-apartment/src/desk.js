// 办公桌世界：揭晓之后，楼原来立在一张工位桌上。
// 只做用户点名的三样：书桌（桌板 + 升降桌架）、鼠标垫、鼠标；纸杯与中性笔是之前就有的。
// 不放电脑、键盘、显示器——整栋楼就是那台"电脑"，鼠标放在它右手边。
// 尺度：纸杯 7.6 单位 ≈ 9.5 cm → 1 cm ≈ 0.8 单位。桌面顶面 = GROUND_Y（底座直接坐在桌面上）。
import * as T from 'three';
import { GROUND_Y } from './layout.js';
import { box, material } from './primitives.js';
import { deskTextures } from './textures.js';

const CM = 0.8;
// 桌板 150 × 75 cm，厚 2.5 cm；楼放在桌子中间略靠后，前面留出手肘的位置
export const DESK = { x0: -60, x1: 60, z0: -30, z1: 30, t: 2.5 * CM, r: 2 * CM, legs: 75 * CM };
// 鼠标垫 25 × 21 cm，厚 3 mm；鼠标 11.5 × 6.2 × 3.8 cm
const PAD = { cx: 20, cz: 13.5, w: 25 * CM, d: 21 * CM, t: 0.3 * CM, r: 1.4 * CM };
const MOUSE = { L: 11.5 * CM, W: 6.2 * CM, H: 3.8 * CM };

// 圆角矩形（xz 平面里的轮廓，shape 的 y = -z）
function rounded(w, d, r) {
  const s = new T.Shape(), x = w / 2, y = d / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
// 平躺的圆角板：顶面在 y=0，向下厚 t；边缘一圈小倒角，高光沿边连续
function slab(w, d, t, r, bevel) {
  const g = new T.ExtrudeGeometry(rounded(w, d, r), { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, -t + bevel, 0);
  return g;
}
// 顶视平面投影 UV：u 沿 x、v 沿 -z，归一到 [0,1]（贴图按顶视图画）
function planarUV(g, w, d) {
  const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / w + .5; uv[i * 2 + 1] = .5 - p.getZ(i) / d; }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}

function desk(p, M) {
  const D = DESK, w = D.x1 - D.x0, d = D.z1 - D.z0, cx = (D.x0 + D.x1) / 2, cz = (D.z0 + D.z1) / 2;
  const top = new T.Mesh(planarUV(slab(w, d, D.t, D.r, .14), w, d), M.top);
  top.position.set(cx, GROUND_Y, cz); top.receiveShadow = true; p.add(top);
  // 升降桌架：两根方立柱 + 横梁 + 落地横脚，退进桌板边缘之内
  const yb = GROUND_Y - D.t, legH = D.legs - D.t;
  for (const x of [D.x0 + 9, D.x1 - 9]) {
    box(p, x, yb - 1.2, cz, 4.8, 2.4, d - 10, M.frame);                         // 桌板下的托臂
    box(p, x, yb - legH / 2, cz - 4, 5.6, legH - 2.4, 4.4, M.frame);              // 立柱
    box(p, x, yb - legH + 1.2, cz - 4, 5.6, 2.4, d - 6, M.frame);                 // 落地横脚
  }
  box(p, cx, yb - 2.4, cz - 4, w - 18, 3.2, 3.2, M.frame);                        // 横梁
}

function pad(p, M) {
  const g = planarUV(slab(PAD.w, PAD.d, PAD.t, PAD.r, .06), PAD.w, PAD.d);
  const m = new T.Mesh(g, M.pad); m.position.set(PAD.cx, GROUND_Y + PAD.t, PAD.cz); m.rotation.y = -.04; p.add(m);
}

// 鼠标外壳：参数曲面。沿长度方向 s（-1 前端 → +1 后端）取截面：
//   顶视轮廓是超椭圆（两端钝圆、前窄后宽），侧视高度前低后高、最高点在中后部（掌心位置），
//   截面也是超椭圆（侧壁近乎竖直、顶面饱满）。底面敞开，由深色底板盖住。
const SUPER = (t, p) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), p)), 1 / p);
const halfW = (s) => MOUSE.W / 2 * SUPER(s, 2.4) * (.8 + .2 * (s + 1) / 2);
const topH = (s) => MOUSE.H * (.4 + .6 * Math.exp(-(((s - .32) / .66) ** 2))) * SUPER(s, 3.2);
function shellGeometry() {
  const { L } = MOUSE, N = 96, K = 48, q = 3, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const s = -1 + 2 * i / N, w = halfW(s), h = topH(s);
    for (let j = 0; j <= K; j++) {
      const f = Math.PI * j / K, c = Math.cos(f), sn = Math.sin(f);
      pos.push(Math.sign(c) * Math.abs(c) ** (2 / q) * w, sn ** (2 / q) * h, s * L / 2);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) {
    const a = i * (K + 1) + j, b = a + K + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return planarUV(g, MOUSE.W, L);
}
const shellTop = topH;

function mouse(p, M) {
  const { L, W } = MOUSE, g = new T.Group();
  g.position.set(PAD.cx + .5, GROUND_Y + PAD.t, PAD.cz + 1.5); g.rotation.y = .14; p.add(g);
  const shell = new T.Mesh(shellGeometry(), M.shell); shell.castShadow = shell.receiveShadow = true; g.add(shell);
  // 底板：略收进外壳的深色椭圆
  const sole = new T.Mesh(new T.CylinderGeometry(1, 1, .16, 48), M.sole);
  sole.scale.set(W / 2 * .84, 1, L / 2 * .93); sole.position.y = .07; g.add(sole);
  // 滚轮：在左右键分缝的前段，露出外壳约 1.5 mm
  const sw = -.45, zw = sw * L / 2, wheel = new T.Mesh(new T.CylinderGeometry(.72, .72, .5, 32), M.wheel);
  wheel.rotation.z = Math.PI / 2; wheel.position.set(0, shellTop(sw) - .6, zw); wheel.castShadow = true; g.add(wheel);
}

export function buildDesk(p, gray) {
  const X = gray ? null : deskTextures();
  const std = (o) => new T.MeshStandardMaterial(o);
  const M = {
    top: gray ? material('#d4cfc4', { roughness: .6 }) : std({ color: '#ddcdae', map: X.top.map, normalMap: X.top.normalMap, normalScale: new T.Vector2(.25, .25), roughness: .5 }),
    frame: material(gray ? '#bdbab2' : '#d9d9d6', { roughness: .45, metalness: .3 }),
    pad: gray ? material('#55575a', { roughness: .95 }) : std({ map: X.pad.map, normalMap: X.pad.normalMap, normalScale: new T.Vector2(.5, .5), roughness: .92 }),
    shell: gray ? material('#e8e6e0', { roughness: .42 }) : std({ color: '#efeeea', map: X.mouse, roughness: .38 }),
    sole: material('#3a3c3f', { roughness: .8 }),
    wheel: material('#2a2b2d', { roughness: .7 }),
  };
  // 桌子本身不投影：只接住楼、杯、鼠标的影子（否则桌板会在桌外的纸面上投出一大块）
  M.top.userData.noShadow = true; M.frame.userData.noShadow = true;
  desk(p, M); pad(p, M); mouse(p, M);
}
