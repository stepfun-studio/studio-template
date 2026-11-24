// 601 导演 · 工具层：裁切材质、几何助手、缓动、画布贴图
// 升降布景要穿过天花（y 3.2）与地板（y 0），用两张裁切面把"台上"之外的部分切掉，楼上楼下看不到布景。
import * as T from 'three';

// 房间内皮（局部坐标）：x -7.69…3.19 · z -3.69…3.9（前沿开口）· 墙高 3.2 · 右隔墙门洞 z 1.4…3.6
export const R = { x0: -7.69, x1: 3.19, zb: -3.69, zf: 3.9, h: 3.2, cx: -2.25 };

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const sm = (a, b, t) => clamp01((t - a) / (b - a));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const eOut = (t) => 1 - Math.pow(1 - t, 3);
export const eIn = (t) => t * t * t;
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const lerp = (a, b, k) => a + (b - a) * k;
// 确定性伪随机（冻结任意一刻都一致）
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// 裁切面：顶（法线朝下）与底（法线朝上），常量每帧按房间世界高度刷新
export const CLIP = [new T.Plane(V(0, -1, 0), R.h), new T.Plane(V(0, 1, 0), 0)];
export function syncClip(room) {
  room.updateWorldMatrix(true, false);
  const y = room.matrixWorld.elements[13];
  CLIP[0].constant = y + R.h; CLIP[1].constant = -y;
}

// 本模块自己的材质缓存（不用 primitives 的共享 material()：那批材质没有裁切面）
const cache = new Map();
export function mat(color, o = {}) {
  const key = 's' + color + JSON.stringify(o);
  if (!cache.has(key)) cache.set(key, new T.MeshStandardMaterial({ color, roughness: 0.82, clippingPlanes: CLIP, clipShadows: true, ...o }));
  return cache.get(key);
}
export function flat(color, o = {}) {
  const key = 'f' + color + JSON.stringify(o);
  if (!cache.has(key)) cache.set(key, new T.MeshBasicMaterial({ color, toneMapped: false, clippingPlanes: CLIP, ...o }));
  return cache.get(key);
}
// 每次都新建（颜色/透明度会被逐帧改写的材质）
export const ownStd = (o) => new T.MeshStandardMaterial({ roughness: 0.82, clippingPlanes: CLIP, clipShadows: true, ...o });
export const ownFlat = (o) => new T.MeshBasicMaterial({ toneMapped: false, clippingPlanes: CLIP, ...o });
const M = (m) => (typeof m === 'string' ? mat(m) : m);

export function mesh(p, geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new T.Mesh(geo, M(m)); o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = shadow && !o.material.transparent && !o.material.isMeshBasicMaterial;
  p.add(o); return o;
}
export const bx = (p, x, y, z, w, h, d, m) => mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z);
// 底边/顶边给定的盒子：y0…y1
export const bxY = (p, x, y0, y1, z, w, d, m) => bx(p, x, (y0 + y1) / 2, z, w, y1 - y0, d, m);
export const cy = (p, x, y, z, r, h, m, seg = 16, top = r) => mesh(p, new T.CylinderGeometry(top, r, h, seg), m, x, y, z);
export function rd(p, a, b, r, m, seg = 8) {
  const va = V(...a), vb = V(...b), d = vb.clone().sub(va);
  const o = mesh(p, new T.CylinderGeometry(r, r, d.length(), seg), m);
  o.position.copy(va.add(vb).multiplyScalar(0.5)); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o;
}
export const plane = (p, w, h, m, x, y, z) => mesh(p, new T.PlaneGeometry(w, h), m, x, y, z, false);
// 平面剪影 → 薄挤出（局部 xy 是轮廓，z 方向厚 depth，正面朝 +z，背面在 z0）
export function shapeOf(pts) { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }
export function sil(p, pts, depth, m, x = 0, y = 0, z = 0) {
  const g = new T.ExtrudeGeometry(pts instanceof T.Shape ? pts : shapeOf(pts), { depth, bevelEnabled: false, curveSegments: 12 });
  return mesh(p, g, m, x, y, z);
}
// 正弦顶边的浪/丘：x 从 x0 到 x1，底 y0，顶 = base + amp·f(x)
export function ridge(x0, x1, y0, f, n = 64) {
  const pts = [[x0, y0]];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; pts.push([x, f(x)]); }
  pts.push([x1, y0]); return pts;
}

// ——— 布景件 ———
// fly：吊杆件，枢轴在吊点（顶边），从 3.2 以上降下、落位后阻尼摆动；trap：台板下升起，枢轴在底面中心
// 件内几何一律按房间局部坐标搭：outer 放在枢轴，inner 反向平移回去，旋转都绕枢轴
export function piece(lv, list, kind, scene, pivot, o = {}) {
  const outer = new T.Group(); outer.position.copy(pivot); outer.visible = false; lv.add(outer);
  const inner = new T.Group(); inner.position.set(-pivot.x, -pivot.y, -pivot.z); outer.add(inner);
  const pc = { o: outer, inner, kind, scene, pivot: pivot.clone(), swing: 1, spin: 0, ...o };
  list.push(pc); return pc;
}
// 搭完后量包围盒（相对 lv）：fly 要升多高才完全藏进天花、trap 要沉多深才完全藏进地板
const _b = new T.Box3(), _m = new T.Matrix4();
export function seal(lv, list) {
  lv.updateWorldMatrix(true, true);
  const inv = _m.copy(lv.matrixWorld).invert();
  for (const pc of list) {
    _b.makeEmpty();
    pc.o.traverse((c) => { if (c.isMesh && !c.userData.skipBounds) { c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld).applyMatrix4(inv); _b.union(bb); } });
    pc.box = _b.clone();
    pc.off = R.h + 0.1 - Math.max(-0.2, pc.box.min.y);   // fly：下沿升到 3.3 以上
    pc.down = pc.box.max.y + 0.08;                         // trap：顶沉到地面以下
  }
  // 入场后件先进（按 z 从后到前）、退场前件先走
  const byScene = new Map();
  for (const pc of list) { if (!byScene.has(pc.scene)) byScene.set(pc.scene, []); byScene.get(pc.scene).push(pc); }
  for (const arr of byScene.values()) {
    [...arr].sort((a, b) => a.pivot.z - b.pivot.z).forEach((pc, i) => (pc.inRank = i));
    [...arr].sort((a, b) => b.pivot.z - a.pivot.z).forEach((pc, i) => { pc.outRank = i; pc.nScene = arr.length; });
  }
}

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function ctex(c, repeat = false) {
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export function paint(w, h, draw, repeat = false) { const c = canvas(w, h); draw(c.getContext('2d'), w, h); return ctex(c, repeat); }
