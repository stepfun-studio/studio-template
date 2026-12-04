import * as T from 'three';

// ——— 顶楼家具库 · 公共件：材质、几何小工具、画布贴图 ———
// 所有家具都在局部坐标里搭：原点 = 落位点地面中心，正面朝 +z，单位米（真实尺寸）。

export const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.78, ...o });
export const M = {
  white: mat('#f6f3ea'), oak: mat('#cdb08a'), oakDark: mat('#a3845e'), brass: mat('#b49a62', { metalness: 0.45, roughness: 0.42 }),
  linen: mat('#efe6d3'), rug: mat('#d9c7a5'), rugIn: mat('#ece1c9'), pot: mat('#c99878'), leaf: mat('#7b9670'), leaf2: mat('#98b088'),
  ink: mat('#3b4541'), bookA: mat('#8fa3a8'), bookB: mat('#c98f78'), bookC: mat('#e0cf9f'), bookD: mat('#7d8a6c'),
  // 所有"灯泡"共用这一份：房间布置完成时一起亮
  bulb: new T.MeshStandardMaterial({ color: '#fff4d8', emissive: '#ffd99a', emissiveIntensity: 0, roughness: 0.4 }),
  walnut: mat('#7d5c40'), walnutDark: mat('#5b4230'), leather: mat('#8c5a3d', { roughness: 0.6 }), leatherG: mat('#3f5b4a', { roughness: 0.6 }),
  steel: mat('#a7adab', { metalness: 0.55, roughness: 0.38 }), black: mat('#2e3331', { roughness: 0.55 }), gold: mat('#d2aa52', { metalness: 0.75, roughness: 0.28 }),
  caramel: mat('#c79a6b'), sage: mat('#a9b89c'), terracotta: mat('#c47e5e'), cream: mat('#f3ead7'), kraft: mat('#c9a77a'), tape: mat('#e3cfa0'),
  red: mat('#bd5d4e'), blue: mat('#6c8aa6'), pink: mat('#e9a99c'), mint: mat('#9cc8b2'), yellow: mat('#ecc860'), bone: mat('#eee6d2', { roughness: 0.62 }),
  felt: mat('#3d5a4b', { roughness: 0.92 }), paper: mat('#fbf7ec'), fur: mat('#dda06a'), furDark: mat('#b97b48'),
  glass: new T.MeshStandardMaterial({ color: '#d7ecee', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false }),
  water: new T.MeshStandardMaterial({ color: '#9ccfd3', roughness: 0.15, transparent: true, opacity: 0.45, depthWrite: false }),
};

export function bx(p, x, y, z, w, h, d, m) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export function cy(p, x, y, z, rt, rb, h, m, seg = 24) { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }
export function ball(p, x, y, z, r, m, s = [1, 1, 1]) { const o = new T.Mesh(new T.SphereGeometry(r, 18, 12), m); o.position.set(x, y, z); o.scale.set(...s); o.castShadow = true; p.add(o); return o; }
export function tor(p, x, y, z, R, r, m, arc = Math.PI * 2, seg = 32) { const o = new T.Mesh(new T.TorusGeometry(R, r, 8, seg, arc), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }
// 竖直细杆：两点之间（任意方向）
const _up = new T.Vector3(0, 1, 0);
export function rod(p, a, b, r, m, seg = 8) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const o = new T.Mesh(new T.CylinderGeometry(r, r, L, seg), m); o.position.copy(A).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(_up, d.normalize()); o.castShadow = true; p.add(o); return o;
}
// 贴图平面（正面 +z）
export function pl(p, x, y, z, w, h, m) { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.receiveShadow = true; p.add(o); return o; }

// 画布贴图：W×H 逻辑像素，按 S 倍超采样
export function canvasTex(W, H, draw, S = 2) {
  const c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
  const g = c.getContext('2d'); g.scale(S, S); draw(g, W, H);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
// 印刷面（哑光）与屏幕（自发光）
export const printMat = (t) => new T.MeshStandardMaterial({ map: t, roughness: 0.85 });
export const screenMat = (t, k = 0.55) => new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: k, roughness: 0.4 });

// ——— 常用组件 ———
// 四条腿（桌、柜）
export function legs(p, w, d, h, r, m, inset = 0.05) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(p, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), r, r * 0.8, h, m, 10); }
// 显示器：底座 + 立柱 + 黑边框 + 屏幕
export function monitor(p, x, y, z, w, h, sm, ry = 0) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  bx(g, 0, 0.008, 0.02, 0.2, 0.016, 0.14, M.black); bx(g, 0, h * 0.35, -0.02, 0.04, h * 0.7, 0.025, M.black);
  bx(g, 0, h * 0.55 + 0.06, 0, w + 0.025, h + 0.025, 0.025, M.black);
  pl(g, 0, h * 0.55 + 0.06, 0.0135, w, h, sm);
  return g;
}
// 带轮移动支架：两根立柱 + 横脚 + 小轮
export function rollingStand(p, w, top, m = M.steel) {
  for (const s of [-1, 1]) {
    rod(p, [s * w / 2, 0.08, 0], [s * w / 2, top, 0], 0.018, m);
    bx(p, s * w / 2, 0.06, 0, 0.04, 0.03, 0.46, m);
    for (const z of [-0.2, 0.2]) ball(p, s * w / 2, 0.03, z, 0.03, M.black);
  }
}
// 小台灯（灯泡走 M.bulb，完成时亮）
export function tableLamp(p, x, y, z, shade = M.linen) {
  cy(p, x, y + 0.012, z, 0.07, 0.08, 0.024, M.brass, 20); cy(p, x, y + 0.17, z, 0.01, 0.01, 0.3, M.brass, 8);
  const s = cy(p, x, y + 0.36, z, 0.08, 0.14, 0.15, shade, 24); s.material = shade;
  ball(p, x, y + 0.32, z, 0.04, M.bulb).castShadow = false;
  return new T.Vector3(x, y + 0.32, z);
}
// 一排书：在 [x0,x1] 宽度里摆，y0 为底，z 为书脊所在深度
export function books(p, x0, x1, y0, z, d, colors, seed = 1, hMax = 0.3) {
  let x = x0, i = 0;
  while (true) {
    const w = 0.035 + ((i * 37 + seed * 11) % 5) * 0.01, h = hMax * (0.72 + ((i * 13 + seed * 7) % 4) * 0.08);
    if (x + w > x1) break;
    bx(p, x + w / 2, y0 + h / 2, z, w, h, d, colors[(i + seed) % colors.length]); x += w + 0.006; i++;
  }
}
// 盆栽（叶团）：pot 半径 r，高 h
export function pottedLeaves(p, x, z, r, h, leafH = 0.5, potM = M.pot) {
  cy(p, x, h / 2, z, r, r * 0.78, h, potM, 22);
  cy(p, x, h, z, r * 0.9, r * 0.9, 0.015, M.oakDark, 22);
  const L = [[0, 0.55, 0, 0.55], [-0.4, 0.4, 0.15, 0.42], [0.4, 0.45, -0.1, 0.44], [0.1, 0.8, 0.15, 0.36]];
  for (const [dx, dy, dz, k] of L) ball(p, x + dx * r * 1.6, h + dy * leafH, z + dz * r * 1.6, r * 1.6 * k, k > 0.5 ? M.leaf : M.leaf2, [1, 1.35, 1]);
}
