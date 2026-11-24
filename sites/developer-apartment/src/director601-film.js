// 601 导演 · 第一幕：片场（分镜板、绿幕、剪辑台、三脚架摄影机、两盏灯、导演椅 + 场记板）
import * as T from 'three';
import { box } from './primitives.js';
import { R, V, bx, bxY, cy, rd, plane, mesh, ownStd, ownFlat, paint, canvas, ctex, piece } from './director601-kit.js';

const IRON = '#2b2f31', WIRE = '#1d1f20';
// 各件位置（房间局部）：绿幕在右后、剪辑台在左后，摄影机居中朝绿幕，两盏灯从前侧打向绿幕，导演椅在左前
export const FILM = {
  board: { x: -4.4, z: -3.35, y: 2.45 },
  screen: { x: 0.6, z: -2.75, w: 3.4, top: 2.72 },
  desk: { x: -4.4, z: -2.85, w: 1.9, d: 0.8, top: 0.76 },
  cam: { x: -2.0, z: 0.3, y: 1.25 },
  lamps: [{ x: -0.4, z: 0.7 }, { x: 2.3, z: 0.4 }],
  chair: { x: -5.6, z: 1.0 },
};
const aimAt = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// 吊索：从件的顶边一直拉到 6.6（降下时看起来是从天花里放下来的；3.2 以上被裁掉）
export const wires = (g, xs, y, z) => { for (const x of xs) rd(g, [x, y, z], [x, 6.6, z], 0.007, WIRE, 4).userData.skipBounds = true; };
// 三脚架腿：顶点到地面点，再往地下延长 0.15（升起过冲时不露缝）
function legs(g, x, z, top, r, rot = 0.5) {
  for (let i = 0; i < 3; i++) {
    const a = rot + i * 2.094, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r, k = (top + 0.15) / top;
    rd(g, [x, top, z], [x + (fx - x) * k, -0.15, z + (fz - z) * k], 0.02, IRON);
  }
}

export function buildFilm(lv, list, P) {
  // —— 分镜板 batten（fly）：三帧草图预告后面三幕：海、山、城 ——
  const B = FILM.board;
  let pc = piece(lv, list, 'fly', 0, V(B.x, 2.9, B.z)); let g = pc.inner;
  rd(g, [B.x - 1.45, 2.88, B.z], [B.x + 1.45, 2.88, B.z], 0.022, IRON);
  wires(g, [B.x - 1.2, B.x + 1.2], 2.88, B.z);
  ['sea', 'peak', 'city'].forEach((kind, i) => {
    const x = B.x - 0.87 + i * 0.87;
    bx(g, x, B.y, B.z, 0.8, 0.6, 0.03, '#2a2826');
    const f = mesh(g, new T.PlaneGeometry(0.74, 0.54), ownStd({ map: sketch(kind), roughness: 0.9 }), x, B.y, B.z + 0.016, false); f.receiveShadow = true;
    rd(g, [x, B.y + 0.3, B.z], [x, 2.88, B.z], 0.008, WIRE, 4);
  });
  // —— 绿幕（fly）——
  const S = FILM.screen;
  pc = piece(lv, list, 'fly', 0, V(S.x, S.top + 0.04, S.z), { swing: 0.6 }); g = pc.inner;
  P.green = ownStd({ color: '#4f9a58', roughness: 0.92, emissive: '#2f7a3a', emissiveIntensity: 0.12 });
  bxY(g, S.x, 0.02, S.top, S.z, S.w, 0.04, P.green);
  rd(g, [S.x - S.w / 2 - 0.05, S.top + 0.04, S.z], [S.x + S.w / 2 + 0.05, S.top + 0.04, S.z], 0.025, IRON);
  wires(g, [S.x - S.w / 2 + 0.2, S.x + S.w / 2 - 0.2], S.top + 0.04, S.z);
  const markM = ownFlat({ color: '#d9f0d2' });
  for (const [mx, my] of [[-1.1, 2.1], [0, 2.2], [1.1, 2.1], [-1.1, 0.9], [0, 0.8], [1.1, 0.9]]) {
    for (const r of [0.785, -0.785]) { const m = plane(g, 0.12, 0.018, markM, S.x + mx, my, S.z + 0.022); m.rotation.z = r; }
  }
  // 两盏灯打在绿幕上的光斑
  P.spill = FILM.lamps.map((L, i) => {
    const m = mesh(g, new T.CircleGeometry(0.9, 40), ownFlat({ color: '#fff2cf', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }), S.x + (i ? 0.75 : -0.75), 1.35, S.z + 0.024, false);
    m.scale.set(1, 0.75, 1); m.raycast = () => {}; return m;
  });
  // —— 剪辑台 + 显示器（trap）——
  const D = FILM.desk;
  pc = piece(lv, list, 'trap', 0, V(D.x, 0, D.z)); g = pc.inner;
  bxY(g, D.x, D.top - 0.05, D.top, D.z, D.w, D.d, '#4b4f4c');
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) bxY(g, D.x + dx * (D.w / 2 - 0.08), -0.15, D.top - 0.05, D.z + dz * (D.d / 2 - 0.08), 0.06, 0.06, IRON);
  bx(g, D.x, D.top + 0.015, D.z - 0.15, 0.36, 0.03, 0.22, IRON);
  bxY(g, D.x, D.top, 1.0, D.z - 0.17, 0.06, 0.05, IRON);
  bx(g, D.x, 1.24, D.z - 0.15, 1.16, 0.68, 0.05, IRON);
  P.monC = canvas(384, 216); P.monT = ctex(P.monC);
  plane(g, 1.08, 0.6, ownFlat({ map: P.monT }), D.x, 1.24, D.z - 0.122);
  // —— 三脚架摄影机（trap，升起时带转身）——
  const C = FILM.cam;
  pc = piece(lv, list, 'trap', 0, V(C.x, 0, C.z), { spin: 2.6 }); g = pc.inner;
  legs(g, C.x, C.z, 1.08, 0.45);
  rd(g, [C.x, 1.0, C.z], [C.x, C.y, C.z], 0.03, IRON);
  const head = new T.Group(); head.position.set(C.x, C.y, C.z); head.rotation.y = aimAt(C.x, C.z, S.x, S.z); g.add(head);
  bx(head, 0, 0.17, 0, 0.3, 0.3, 0.52, '#262a2c');
  const lens = cy(head, 0, 0.17, 0.36, 0.1, 0.24, '#151718', 20); lens.rotation.x = Math.PI / 2;
  bx(head, 0, 0.17, 0.5, 0.28, 0.22, 0.04, '#151718');
  bx(head, 0.1, 0.36, -0.05, 0.06, 0.06, 0.34, IRON);
  bx(head, -0.18, 0.26, -0.18, 0.04, 0.16, 0.2, '#151718');
  rd(head, [0, 0.02, -0.2], [0, -0.05, -0.65], 0.014, IRON);   // 摇杆
  P.rear = plane(head, 0.22, 0.13, ownFlat({ map: P.monT }), 0, 0.2, -0.262); P.rear.rotation.y = Math.PI;
  P.tallyM = ownStd({ color: '#3a1414', emissive: '#ff2a2a', emissiveIntensity: 0 });
  bx(head, 0, 0.34, -0.2, 0.06, 0.035, 0.06, P.tallyM);
  // —— 两盏灯（trap，灯罩朝绿幕，带一道光锥）——
  P.lampFace = ownFlat({ color: '#5a5040' });
  P.cones = [];
  FILM.lamps.forEach((L) => {
    pc = piece(lv, list, 'trap', 0, V(L.x, 0, L.z)); g = pc.inner;
    legs(g, L.x, L.z, 0.9, 0.4, 1.1);
    rd(g, [L.x, 0.85, L.z], [L.x, 2.15, L.z], 0.024, IRON);
    const h = new T.Group(); h.position.set(L.x, 2.2, L.z); g.add(h);
    const tx = S.x + (L.x < 1 ? -0.75 : 0.75), dist = Math.hypot(tx - L.x, S.z - L.z), drop = 2.2 - 1.35;
    h.rotation.order = 'YXZ'; h.rotation.y = aimAt(L.x, L.z, tx, S.z); h.rotation.x = Math.atan2(drop, dist);
    rd(h, [-0.32, -0.05, 0], [0.32, -0.05, 0], 0.016, IRON);
    bx(h, 0, 0, 0, 0.55, 0.42, 0.22, '#33302c');
    plane(h, 0.48, 0.35, P.lampFace, 0, 0, 0.112);
    for (const [px, py, w, hh, rx, ry] of [[0, 0.24, 0.55, 0.012, -0.5, 0], [0, -0.24, 0.55, 0.012, 0.5, 0], [0.3, 0, 0.012, 0.42, 0, 0.5], [-0.3, 0, 0.012, 0.42, 0, -0.5]]) {
      const d = bx(h, px, py, 0.17, w, hh, 0.14, '#33302c'); d.rotation.set(rx, ry, 0);
    }
    const len = Math.hypot(dist, drop) - 0.15;
    const cg = new T.CylinderGeometry(0.85, 0.24, len, 28, 1, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, len / 2 + 0.12);
    const cone = mesh(h, cg, ownFlat({ color: '#fff0cc', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, 0, 0, false);
    cone.userData.skipBounds = true; cone.raycast = () => {}; P.cones.push(cone);
  });
  // —— 导演椅 + 场记板（trap；场记板靠在椅背上，臂会合上）——
  const H = FILM.chair, wood = '#a07a4a', cloth = '#262626';
  pc = piece(lv, list, 'trap', 0, V(H.x, 0, H.z)); g = pc.inner;
  for (const sx of [-1, 1]) {
    const x = H.x + sx * 0.27;
    rd(g, [x, -0.15, H.z - 0.3], [x, 0.5, H.z + 0.22], 0.02, wood); rd(g, [x, -0.15, H.z + 0.3], [x, 0.5, H.z - 0.22], 0.02, wood);
    rd(g, [x, 0.5, H.z - 0.22], [x, 1.08, H.z - 0.24], 0.02, wood);
    rd(g, [x, 0.72, H.z - 0.22], [x, 0.72, H.z + 0.2], 0.018, wood);
  }
  bxY(g, H.x, 0.48, 0.51, H.z, 0.56, 0.44, cloth);
  bxY(g, H.x, 0.82, 1.04, H.z - 0.235, 0.56, 0.02, cloth);
  plane(g, 0.44, 0.12, ownFlat({ map: paint(256, 64, (c, w, h) => { c.fillStyle = '#262626'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8d7a8'; c.font = '600 34px ui-monospace,monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DIRECTOR', w / 2, h / 2 + 2); }) }), H.x, 0.93, H.z - 0.223);
  const clap = new T.Group(); clap.position.set(H.x + 0.02, 0.52, H.z - 0.08); clap.rotation.x = -0.28; g.add(clap);
  bxY(clap, 0, 0, 0.32, 0, 0.46, 0.024, '#1c1c1c');
  plane(clap, 0.44, 0.3, ownStd({ map: slateTex(), roughness: 0.8 }), 0, 0.16, 0.0125);
  const stripe = stripeTex();
  bxY(clap, 0, 0.32, 0.37, 0, 0.46, 0.026, ownStd({ map: stripe }));
  const arm = new T.Group(); arm.position.set(-0.23, 0.37, 0); clap.add(arm);
  bxY(arm, 0.23, 0.002, 0.052, 0, 0.46, 0.026, ownStd({ map: stripe }));
  P.clapArm = arm;
  // 片场静态碰撞体（不可见，合批时会被删掉）：进房间漫游时台上是片场
  return pc;
}

// 片场碰撞盒（加在合批静态组里，不可见）
export function filmColliders(p) {
  const hid = (x0, z0, x1, z1, h) => { const m = box(p, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, '#000'); m.visible = false; };
  const D = FILM.desk, S = FILM.screen, C = FILM.cam, H = FILM.chair;
  hid(D.x - D.w / 2, D.z - D.d / 2, D.x + D.w / 2, D.z + D.d / 2, 1.5);
  hid(S.x - S.w / 2, S.z - 0.05, S.x + S.w / 2, S.z + 0.05, 2.7);
  hid(C.x - 0.45, C.z - 0.45, C.x + 0.45, C.z + 0.45, 1.6);
  for (const L of FILM.lamps) hid(L.x - 0.35, L.z - 0.35, L.x + 0.35, L.z + 0.35, 1.6);
  hid(H.x - 0.32, H.z - 0.3, H.x + 0.32, H.z + 0.3, 1.05);
}

// ——— 贴图 ———
function sketch(kind) {
  return paint(256, 186, (c, w, h) => {
    c.fillStyle = '#efe6d2'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#5b5a52'; c.lineWidth = 3; c.strokeRect(14, 14, w - 28, h - 28);
    c.lineWidth = 2.5; c.beginPath();
    if (kind === 'sea') { c.arc(w * 0.38, h * 0.52, 26, Math.PI, 0); for (let i = 0; i < 3; i++) { const y = h * 0.6 + i * 18; c.moveTo(24, y); for (let x = 24; x < w - 24; x += 8) c.lineTo(x, y + Math.sin(x * 0.12 + i) * 4); } }
    if (kind === 'peak') { c.moveTo(24, h - 40); c.lineTo(80, 60); c.lineTo(118, 100); c.lineTo(160, 44); c.lineTo(w - 24, h - 40); c.moveTo(66, 80); c.lineTo(80, 60); c.lineTo(94, 80); c.moveTo(146, 64); c.lineTo(160, 44); c.lineTo(174, 64); }
    if (kind === 'city') { let x = 26; for (const [bw, bh] of [[26, 70], [34, 104], [22, 60], [40, 122], [28, 84], [32, 66]]) { c.rect(x, h - 30 - bh, bw, bh); x += bw + 4; } c.moveTo(w - 60, 46); c.arc(w - 52, 46, 14, 2, 4.6); }
    c.stroke();
    c.fillStyle = '#5b5a52'; c.font = '600 15px ui-monospace,monospace'; c.fillText({ sea: 'SC.1', peak: 'SC.2', city: 'SC.3' }[kind], 22, h - 20);
  });
}
function slateTex() {
  return paint(352, 240, (c, w, h) => {
    c.fillStyle = '#1c1c1c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e9e4d6'; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h - 20);
    c.beginPath(); c.moveTo(10, 92); c.lineTo(w - 10, 92); c.moveTo(10, 164); c.lineTo(w - 10, 164); c.moveTo(w / 2, 92); c.lineTo(w / 2, 164); c.stroke();
    c.fillStyle = '#e9e4d6'; c.textBaseline = 'middle';
    c.font = '600 38px "PingFang SC",sans-serif'; c.textAlign = 'center'; c.fillText('生活正在拍摄', w / 2, 52);
    c.font = '600 15px ui-monospace,monospace'; c.textAlign = 'left';
    c.fillText('SCENE', 22, 112); c.fillText('TAKE', w / 2 + 12, 112);
    c.font = '700 34px ui-monospace,monospace'; c.fillText('06', 22, 142); c.fillText('01', w / 2 + 12, 142);
    c.font = '600 15px ui-monospace,monospace'; c.fillText('DIR.  601', 22, 200);
  });
}
function stripeTex() {
  return paint(256, 32, (c, w, h) => {
    c.fillStyle = '#f2eee4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c1c1c';
    for (let x = -h; x < w; x += 44) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 22, h); c.lineTo(x + 22 + h, 0); c.lineTo(x + h, 0); c.fill(); }
  });
}
