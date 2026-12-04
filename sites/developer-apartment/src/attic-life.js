import * as T from 'three';
import { M, mat, bx, cy, ball, tor, rod, pl, canvasTex, printMat, legs, tableLamp, books, pottedLeaves, FONT } from './attic-kit.js';

// ——— 顶楼家具库 · 生活（职业倾向弱，哪个住户都用得上）———
// 每个构建函数在 g（局部坐标，原点地面中心，正面 +z）里搭家具；有灯泡的把位置写进 g.userData.bulb。

export const LIFE = {
  rug(g) { bx(g, 0, 0.012, 0, 2.8, 0.024, 1.8, M.rug); bx(g, 0, 0.026, 0, 2.5, 0.006, 1.5, M.rugIn); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) bx(g, -1.2 + i * 0.3, 0.012, s * 0.93, 0.02, 0.01, 0.08, M.rug); },
  roundRug(g) {
    const C = [M.sage, M.cream, M.sage, M.cream];
    C.forEach((m, i) => cy(g, 0, 0.01 + i * 0.002, 0, 0.78 - i * 0.17, 0.78 - i * 0.17, 0.02, m, 48).castShadow = false);
  },
  desk(g) {
    bx(g, 0, 0.74, 0, 1.7, 0.06, 0.72, M.oak);
    for (const [x, z] of [[-0.8, -0.31], [0.8, -0.31], [-0.8, 0.31], [0.8, 0.31]]) bx(g, x, 0.36, z, 0.05, 0.72, 0.05, M.oakDark);
    bx(g, 0.55, 0.62, 0.02, 0.5, 0.18, 0.62, M.white);
    bx(g, -0.35, 0.785, 0.05, 0.5, 0.03, 0.36, M.linen); bx(g, -0.35, 0.802, 0.05, 0.005, 0.004, 0.34, M.ink);
    cy(g, 0.45, 0.83, -0.1, 0.05, 0.045, 0.12, M.white);
    bx(g, 0.1, 0.79, -0.18, 0.28, 0.04, 0.2, M.bookB); bx(g, 0.1, 0.83, -0.18, 0.25, 0.04, 0.18, M.bookC);
  },
  chair(g) {
    bx(g, 0, 0.45, 0, 0.5, 0.05, 0.48, M.white);
    for (const [x, z] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) bx(g, x, 0.22, z, 0.04, 0.44, 0.04, M.oakDark);
    bx(g, 0, 0.78, 0.22, 0.5, 0.42, 0.04, M.white); bx(g, 0, 0.47, 0, 0.42, 0.03, 0.4, M.linen);
  },
  lamp(g) {
    cy(g, 0, 0.02, 0, 0.2, 0.22, 0.04, M.brass, 32); cy(g, 0, 0.82, 0, 0.018, 0.018, 1.6, M.brass, 10);
    cy(g, 0, 1.66, 0, 0.13, 0.27, 0.3, M.linen, 32);
    ball(g, 0, 1.58, 0, 0.07, M.bulb).castShadow = false; g.userData.bulb = new T.Vector3(0, 1.58, 0);
  },
  shelf(g) {
    const W = 1.1, H = 1.75, D = 0.34;
    for (const s of [-1, 1]) bx(g, s * (W / 2 - 0.02), H / 2, 0, 0.04, H, D, M.white);
    for (let k = 0; k < 5; k++) bx(g, 0, 0.04 + k * (H - 0.08) / 4, 0, W, 0.035, D, M.white);
    bx(g, 0, H / 2, -D / 2 + 0.01, W, H, 0.02, M.linen);
    const C = [M.bookA, M.bookB, M.bookC, M.bookD, M.ink];
    for (let k = 0; k < 3; k++) books(g, -W / 2 + 0.06, W / 2 - (k === 1 ? 0.06 : 0.2), 0.06 + k * (H - 0.08) / 4 + 0.02, 0.02, 0.24, C, k, 0.32);
    ball(g, 0.36, 1.46, 0.02, 0.09, M.pot); ball(g, 0.36, 1.57, 0.02, 0.09, M.leaf, [1.1, 0.8, 1.1]);
    cy(g, 0.36, 1.07, 0.03, 0.08, 0.08, 0.2, M.white, 20);
  },
  plant(g) {
    cy(g, 0, 0.19, 0, 0.24, 0.18, 0.38, M.pot, 28); cy(g, 0, 0.37, 0, 0.21, 0.21, 0.02, M.oakDark, 28);
    const L = [[0, 0.85, 0, 0.26, M.leaf, [1, 1.6, 1]], [-0.2, 0.68, 0.06, 0.2, M.leaf2, [1.1, 1.3, 0.8]], [0.19, 0.72, -0.05, 0.21, M.leaf2, [0.9, 1.5, 1]], [0.05, 1.12, 0.08, 0.17, M.leaf, [0.9, 1.4, 0.9]], [-0.1, 1.0, -0.12, 0.16, M.leaf2, [1, 1.3, 1]]];
    for (const [x, y, z, r, m, s] of L) ball(g, x, y, z, r, m, s);
    cy(g, 0, 0.55, 0, 0.02, 0.02, 0.4, M.oakDark, 8);
  },
  sofa(g) {
    const m = M.sage;
    bx(g, 0, 0.2, 0, 1.6, 0.2, 0.78, m);                                         // 底座
    for (const s of [-1, 1]) bx(g, s * 0.38, 0.36, 0.05, 0.74, 0.13, 0.62, m);    // 两块坐垫
    bx(g, 0, 0.56, -0.3, 1.6, 0.52, 0.18, m);                                    // 靠背
    for (const s of [-1, 1]) bx(g, s * 0.73, 0.4, 0, 0.14, 0.42, 0.78, m);        // 扶手
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(g, sx * 0.7, 0.05, sz * 0.32, 0.025, 0.018, 0.1, M.oakDark, 8);
    const a = bx(g, -0.45, 0.55, -0.14, 0.34, 0.32, 0.1, M.cream); a.rotation.set(-0.25, 0.2, 0.12);
    const b = bx(g, 0.5, 0.53, -0.14, 0.3, 0.28, 0.1, M.terracotta); b.rotation.set(-0.25, -0.25, -0.1);
    bx(g, 0.35, 0.44, 0.12, 0.6, 0.015, 0.4, M.linen).rotation.y = 0.12;        // 搭着的毯子
  },
  armchair(g) {
    const m = M.caramel;
    bx(g, 0, 0.3, 0.02, 0.62, 0.14, 0.62, m); bx(g, 0, 0.41, 0.05, 0.56, 0.1, 0.56, M.cream);
    const back = bx(g, 0, 0.64, -0.29, 0.7, 0.56, 0.12, m); back.rotation.x = -0.14;
    for (const s of [-1, 1]) bx(g, s * 0.33, 0.47, 0.02, 0.1, 0.22, 0.66, m);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = cy(g, sx * 0.28, 0.12, sz * 0.26, 0.022, 0.015, 0.24, M.oakDark, 8); l.rotation.set(sz * 0.12, 0, -sx * 0.12); }
  },
  coffee(g) {
    const top = cy(g, 0, 0.4, 0, 0.45, 0.45, 0.035, M.oak, 40); top.scale.z = 0.62;
    const sh = cy(g, 0, 0.14, 0, 0.4, 0.4, 0.02, M.oakDark, 40); sh.scale.z = 0.55;
    for (const [x, z] of [[-0.3, -0.15], [0.3, -0.15], [-0.3, 0.15], [0.3, 0.15]]) cy(g, x, 0.2, z, 0.018, 0.014, 0.39, M.oakDark, 8);
    cy(g, 0.15, 0.46, 0.06, 0.04, 0.035, 0.09, M.terracotta); bx(g, -0.12, 0.43, -0.02, 0.26, 0.025, 0.18, M.bookA).rotation.y = 0.3;
    bx(g, -0.1, 0.18, 0, 0.24, 0.05, 0.16, M.bookC);
  },
  beanbag(g) {
    ball(g, 0, 0.24, 0, 0.42, M.terracotta, [1, 0.6, 1]);
    ball(g, 0, 0.36, -0.12, 0.32, M.terracotta, [1, 0.75, 0.8]);
    ball(g, 0.02, 0.4, 0.12, 0.22, mat('#cf8c6c'), [1, 0.35, 1]);                 // 坐出来的凹窝
  },
  sidetable(g) {
    cy(g, 0, 0.56, 0, 0.22, 0.22, 0.03, M.oak, 32); cy(g, 0, 0.29, 0, 0.03, 0.03, 0.52, M.oakDark, 10); cy(g, 0, 0.015, 0, 0.16, 0.18, 0.03, M.oakDark, 28);
    g.userData.bulb = tableLamp(g, -0.05, 0.575, -0.04);
    bx(g, 0.1, 0.59, 0.09, 0.14, 0.03, 0.1, M.bookB).rotation.y = -0.4;
  },
  monstera(g) {
    cy(g, 0, 0.22, 0, 0.2, 0.17, 0.44, M.white, 28); cy(g, 0, 0.43, 0, 0.18, 0.18, 0.02, M.oakDark, 24);
    // 一片片张开的大叶子：茎 + 压扁的椭球
    const N = 9;
    for (let i = 0; i < N; i++) {
      const a = i * 2.39, h = 0.75 + (i % 4) * 0.22, r = 0.14 + (i % 3) * 0.05;
      const tip = [Math.cos(a) * r, h, Math.sin(a) * r];
      rod(g, [0, 0.42, 0], tip, 0.008, M.leaf2, 5);
      const lf = ball(g, tip[0] * 1.15, h + 0.02, tip[2] * 1.15, 0.17 + (i % 2) * 0.04, i % 2 ? M.leaf : M.leaf2, [1, 0.12, 0.72]);
      lf.rotation.set(0.35 * Math.sin(a), -a, -0.45);
    }
  },
  cactus(g) {
    cy(g, 0, 0.11, 0, 0.13, 0.1, 0.22, M.terracotta, 22); cy(g, 0, 0.21, 0, 0.115, 0.115, 0.015, M.kraft, 22);
    const k = mat('#6f9a6a');
    cy(g, 0, 0.42, 0, 0.065, 0.075, 0.42, k, 14); ball(g, 0, 0.63, 0, 0.065, k);
    for (const s of [-1, 1]) { cy(g, s * 0.1, 0.42 + (s > 0 ? 0.05 : -0.03), 0, 0.035, 0.035, 0.16, k, 10); rod(g, [s * 0.04, 0.36 + (s > 0 ? 0.05 : -0.03), 0], [s * 0.1, 0.36 + (s > 0 ? 0.05 : -0.03), 0], 0.035, k); ball(g, s * 0.1, 0.5 + (s > 0 ? 0.05 : -0.03), 0, 0.035, k); }
    ball(g, 0.02, 0.7, 0.02, 0.025, M.pink);
  },
  coffeeCart(g) {
    for (const x of [-0.32, 0.32]) for (const z of [-0.19, 0.19]) rod(g, [x, 0.06, z], [x, 0.86, z], 0.012, M.brass);
    for (const y of [0.16, 0.5, 0.86]) bx(g, 0, y, 0, 0.66, 0.02, 0.42, M.oak);
    for (const x of [-0.32, 0.32]) for (const z of [-0.19, 0.19]) ball(g, x, 0.035, z, 0.035, M.black);
    // 意式咖啡机
    bx(g, -0.08, 1.0, -0.04, 0.32, 0.26, 0.26, M.steel); bx(g, -0.08, 1.14, -0.04, 0.33, 0.02, 0.27, M.black);
    cy(g, -0.08, 0.93, 0.13, 0.03, 0.03, 0.04, M.black).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) cy(g, 0.17 + i * 0.07, 0.9, 0.08, 0.03, 0.025, 0.07, M.white);
    cy(g, 0.2, 0.58, 0, 0.09, 0.09, 0.14, M.kraft);                              // 豆子罐
    cy(g, -0.15, 0.56, 0.03, 0.05, 0.05, 0.1, M.white);
  },
  catBed(g) {
    cy(g, 0, 0.05, 0, 0.3, 0.3, 0.06, M.cream, 32); tor(g, 0, 0.09, 0, 0.27, 0.07, M.linen).rotation.x = Math.PI / 2;
    // 蜷着睡的猫
    ball(g, 0, 0.16, 0, 0.17, M.fur, [1, 0.62, 0.82]);
    ball(g, 0.15, 0.2, 0.08, 0.08, M.fur);
    for (const s of [-1, 1]) { const e = new T.Mesh(new T.ConeGeometry(0.028, 0.06, 4), M.furDark); e.position.set(0.15 + s * 0.04, 0.28, 0.08); e.rotation.z = -s * 0.25; g.add(e); }
    tor(g, -0.02, 0.12, 0.1, 0.16, 0.025, M.furDark, Math.PI * 0.9).rotation.set(Math.PI / 2, 0, 0.6);
  },
  record(g) {
    bx(g, 0, 0.44, 0, 1.0, 0.5, 0.42, M.walnut); legs(g, 0.92, 0.36, 0.2, 0.018, M.walnutDark);
    for (const s of [-1, 1]) bx(g, s * 0.25, 0.44, 0.212, 0.46, 0.44, 0.01, M.walnutDark);
    bx(g, 0, 0.44, 0.22, 0.008, 0.44, 0.01, M.oak);
    // 唱机
    bx(g, -0.18, 0.72, 0, 0.44, 0.06, 0.34, M.oak);
    cy(g, -0.22, 0.765, 0, 0.14, 0.14, 0.012, M.black, 36); cy(g, -0.22, 0.773, 0, 0.045, 0.045, 0.005, M.red, 20);
    rod(g, [-0.02, 0.77, -0.11], [-0.14, 0.77, 0.06], 0.006, M.steel);
    // 黑胶封套一摞
    for (let i = 0; i < 4; i++) { const r = bx(g, 0.28, 0.85 - i * 0.002, 0, 0.32, 0.008, 0.32, [M.blue, M.yellow, M.terracotta, M.cream][i]); r.rotation.y = i * 0.12 - 0.1; r.position.y = 0.698 + i * 0.008; }
  },
  clock(g) {
    bx(g, 0, 0.55, 0, 0.4, 1.1, 0.26, M.walnut); bx(g, 0, 1.4, 0, 0.44, 0.6, 0.28, M.walnut);
    bx(g, 0, 1.74, 0, 0.48, 0.06, 0.3, M.walnutDark); bx(g, 0, 0.03, 0, 0.46, 0.06, 0.3, M.walnutDark);
    const face = cy(g, 0, 1.42, 0.141, 0.16, 0.16, 0.01, M.cream, 36); face.rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; bx(g, Math.sin(a) * 0.13, 1.42 + Math.cos(a) * 0.13, 0.148, 0.012, 0.03, 0.004, M.ink).rotation.z = -a; }
    const h1 = bx(g, 0.03, 1.45, 0.15, 0.012, 0.08, 0.004, M.ink); h1.rotation.z = -0.9;
    const h2 = bx(g, -0.02, 1.38, 0.152, 0.008, 0.12, 0.004, M.ink); h2.rotation.z = 0.35; h2.position.set(-0.02, 1.37, 0.152);
    pl(g, 0, 0.62, 0.131, 0.26, 0.7, M.glass);
    rod(g, [0, 1.05, 0.08], [0, 0.5, 0.08], 0.006, M.brass); const pend = cy(g, 0, 0.46, 0.08, 0.07, 0.07, 0.015, M.brass, 28); pend.rotation.x = Math.PI / 2;
  },
  basket(g) {
    const m = mat('#cbb184', { roughness: 0.95 });
    cy(g, 0, 0.18, 0, 0.24, 0.2, 0.36, m, 28);
    for (let i = 0; i < 5; i++) tor(g, 0, 0.05 + i * 0.075, 0, 0.205 + i * 0.008, 0.008, M.kraft, Math.PI * 2, 32).rotation.x = Math.PI / 2;
    const bl = bx(g, 0.02, 0.38, 0.04, 0.38, 0.06, 0.3, M.cream); bl.rotation.set(0.2, 0.3, -0.15);
    const b2 = bx(g, 0.14, 0.27, 0.2, 0.1, 0.28, 0.06, M.cream); b2.rotation.set(0.25, 0, -0.1);
  },
  stool(g) {
    cy(g, 0, 0.44, 0, 0.18, 0.18, 0.04, M.oak, 32);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; rod(g, [Math.cos(a) * 0.12, 0.43, Math.sin(a) * 0.12], [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17], 0.015, M.oakDark); }
    tor(g, 0, 0.18, 0, 0.14, 0.008, M.oakDark).rotation.x = Math.PI / 2;
  },
  easel(g) {
    rod(g, [-0.28, 0, 0.18], [0, 1.6, 0], 0.016, M.oak); rod(g, [0.28, 0, 0.18], [0, 1.6, 0], 0.016, M.oak); rod(g, [0, 0, -0.38], [0, 1.5, 0], 0.016, M.oak);
    bx(g, 0, 0.66, 0.13, 0.6, 0.03, 0.06, M.oak);
    const t = canvasTex(240, 300, (c, W, H) => {
      c.fillStyle = '#f3ecdc'; c.fillRect(0, 0, W, H);
      const sky = c.createLinearGradient(0, 0, 0, H * 0.6); sky.addColorStop(0, '#c9dbe0'); sky.addColorStop(1, '#f1dcc0'); c.fillStyle = sky; c.fillRect(14, 14, W - 28, H * 0.6);
      c.fillStyle = '#e8b67a'; c.beginPath(); c.arc(W * 0.66, H * 0.36, 26, 0, 7); c.fill();
      c.fillStyle = '#8ea38a'; c.beginPath(); c.moveTo(14, H * 0.6); c.quadraticCurveTo(W * 0.3, H * 0.38, W * 0.55, H * 0.56); c.quadraticCurveTo(W * 0.8, H * 0.46, W - 14, H * 0.58); c.lineTo(W - 14, H - 14); c.lineTo(14, H - 14); c.fill();
      c.fillStyle = '#6f8a72'; c.fillRect(14, H * 0.74, W - 28, H * 0.26 - 14);
    });
    const cv = bx(g, 0, 1.03, 0.12, 0.5, 0.64, 0.025, M.cream); cv.rotation.x = -0.11;
    const face = pl(g, 0, 1.03, 0.134, 0.48, 0.62, printMat(t)); face.rotation.x = -0.11; face.position.z = 0.135;
  },
  guitar(g) {
    rod(g, [-0.12, 0, 0.12], [0, 0.42, -0.02], 0.01, M.black); rod(g, [0.12, 0, 0.12], [0, 0.42, -0.02], 0.01, M.black); rod(g, [0, 0, -0.14], [0, 0.65, -0.08], 0.01, M.black);
    const gg = new T.Group(); gg.position.set(0, 0.1, 0.02); gg.rotation.x = -0.18; g.add(gg);
    ball(gg, 0, 0.2, 0, 0.18, M.caramel, [1, 1, 0.3]); ball(gg, 0, 0.45, 0, 0.14, M.caramel, [1, 1, 0.3]);
    const hole = cy(gg, 0, 0.36, 0.055, 0.045, 0.045, 0.004, M.black, 24); hole.rotation.x = Math.PI / 2;
    bx(gg, 0, 0.8, 0.01, 0.05, 0.56, 0.03, M.walnutDark); bx(gg, 0, 1.11, 0.0, 0.07, 0.12, 0.025, M.walnutDark);
    bx(gg, 0, 0.14, 0.05, 0.1, 0.02, 0.01, M.walnutDark);
  },
  dresser(g) {
    bx(g, 0, 0.47, 0, 1.0, 0.74, 0.45, M.white); legs(g, 0.94, 0.4, 0.1, 0.02, M.oakDark);
    for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { bx(g, s * 0.245, 0.23 + r * 0.24, 0.227, 0.47, 0.21, 0.01, M.oak); ball(g, s * 0.245, 0.23 + r * 0.24, 0.24, 0.016, M.brass); }
    bx(g, 0, 0.85, 0, 1.03, 0.025, 0.47, M.oak);
    cy(g, 0.3, 0.97, 0, 0.06, 0.04, 0.22, M.terracotta); rod(g, [0.3, 1.05, 0], [0.22, 1.42, 0.02], 0.006, M.walnutDark); rod(g, [0.3, 1.05, 0], [0.42, 1.36, -0.03], 0.006, M.walnutDark);
    for (const [x, y] of [[0.22, 1.42], [0.42, 1.36], [0.27, 1.27]]) ball(g, x, y, 0, 0.035, M.leaf2);
    const fr = bx(g, -0.22, 1.02, -0.08, 0.3, 0.3, 0.02, M.oak); fr.rotation.x = -0.1; pl(g, -0.22, 1.02, -0.068, 0.24, 0.24, M.sage).rotation.x = -0.1;
  },
  aquarium(g) {
    bx(g, 0, 0.33, 0, 0.9, 0.66, 0.4, M.walnut); bx(g, 0, 0.33, 0.202, 0.84, 0.6, 0.01, M.walnutDark);
    bx(g, 0, 0.68, 0, 0.9, 0.04, 0.4, M.black);
    bx(g, 0, 0.94, 0, 0.86, 0.48, 0.36, M.water).castShadow = false;
    bx(g, 0, 0.94, 0, 0.88, 0.5, 0.38, M.glass).castShadow = false;
    bx(g, 0, 1.2, 0, 0.9, 0.03, 0.4, M.black);
    bx(g, 0, 0.73, 0, 0.84, 0.05, 0.34, M.bookC);                                // 沙
    for (const [x, h] of [[-0.3, 0.3], [-0.24, 0.22], [0.28, 0.34], [0.33, 0.2]]) ball(g, x, 0.74 + h / 2, -0.08, 0.04, M.leaf, [0.6, h / 0.08, 0.6]);
    ball(g, 0.1, 0.77, 0, 0.06, M.ink, [1.3, 0.6, 1]);
    for (const [x, y, z, m] of [[-0.05, 0.98, 0.04, M.terracotta], [0.15, 1.05, -0.05, M.yellow], [-0.18, 0.9, 0.08, M.terracotta]]) { ball(g, x, y, z, 0.035, m, [1.5, 0.9, 0.6]); const tl = new T.Mesh(new T.ConeGeometry(0.025, 0.04, 3), m); tl.position.set(x - 0.06, y, z); tl.rotation.z = Math.PI / 2; g.add(tl); }
  },
};
