import * as THREE from 'three';
import { OrbitControls } from '../vendor/addons/OrbitControls.js';
import { RoomEnvironment } from '../vendor/addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js';

/* ------------------------------------------------------------------ *
 * URL hash 参数：#view=elephant|swing|top|overview &freeze &dusk &gray &auto
 * ------------------------------------------------------------------ */
const HASH = new URLSearchParams(location.hash.replace(/^#/, ''));
const GRAY = HASH.has('gray');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ------------------------------------------------------------------ *
 * 色板（小清新）
 * ------------------------------------------------------------------ */
const C = {
  grass: '#a9dcb0', grassDark: '#8fcf9c', soil: '#c9a27e', wood: '#e9c99a', woodDark: '#d4ad7a',
  cream: '#fff6e6', sand: '#f6e2b8', pink: '#f7b2c4', pinkDeep: '#ef93ab', peach: '#ffc3a0',
  butter: '#ffe28a', mint: '#8ed6bb', mintDeep: '#6cc4a4', sage: '#9ccc9b', sky: '#a9d4f5',
  lavender: '#c7b6f0', elephant: '#a9c4ea', elephantDark: '#93b2de', white: '#ffffff',
  ink: '#3c3a4a', coral: '#ff9f8e', leaf: '#86cf9a', leaf2: '#a6dc9f', blossom: '#f9c6d6',
  stone: '#efe7da', mat1: '#bfe3f0', mat2: '#f9d6df', mat3: '#e2dbf7', mat4: '#fbe7b0',
};

/* 材质工厂：灰模模式统一返回灰色 */
const matCache = new Map();
function M(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const o = { roughness: 0.62, metalness: 0, ...opts };
  if (GRAY) {
    delete o.emissive; delete o.emissiveIntensity; delete o.map;
    o.color = '#c8c8c8';
  } else {
    o.color = color;
  }
  const m = new THREE.MeshStandardMaterial(o);
  matCache.set(key, m);
  return m;
}

/* ------------------------------------------------------------------ *
 * 几何小工具
 * ------------------------------------------------------------------ */
const UP = new THREE.Vector3(0, 1, 0);
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}
const box = (w, h, d, mat, p, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, p, x, y, z);
const rbox = (w, h, d, r, mat, p, x, y, z) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), mat, p, x, y, z);
const cyl = (rt, rb, h, mat, p, x, y, z, seg = 28) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, p, x, y, z);
const sph = (r, mat, p, x, y, z, ws = 28, hs = 20) => mesh(new THREE.SphereGeometry(r, ws, hs), mat, p, x, y, z);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** 两点之间的圆柱杆 */
function rod(a, b, r, mat, parent, seg = 12) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  if (parent) parent.add(m);
  return m;
}
/** 沿点列的管子 */
function tube(points, r, mat, parent, seg = 48, rseg = 10) {
  const curve = new THREE.CatmullRomCurve3(points);
  return mesh(new THREE.TubeGeometry(curve, seg, r, rseg, false), mat, parent);
}
/** 渐细管（鼻子、尾巴） */
function taperTube(points, r0, r1, mat, parent, seg = 48) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, seg, 1, 18, false);
  const pos = geo.attributes.position;
  const P = new THREE.Vector3(), V = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, P);
    const r = THREE.MathUtils.lerp(r0, r1, i / seg);
    for (let j = 0; j <= 18; j++) {
      const k = i * 19 + j;
      V.fromBufferAttribute(pos, k).sub(P).multiplyScalar(r).add(P);
      pos.setXYZ(k, V.x, V.y, V.z);
    }
  }
  geo.computeVertexNormals();
  return mesh(geo, mat, parent);
}

/**
 * U 形滑道扫掠几何：内表面一个材质组(0)，外壳/唇边另一组(1)
 * curve 任意 3D 曲线；框架用 世界UP 求侧向
 */
function slideGeometry(curve, { w = 0.36, h = 0.28, rb = 0.13, t = 0.05, samples = 140 } = {}) {
  // 2D 剖面条带，每条带有自己的点与法线（转角处不平滑）
  const arc = (cx, cy, r, a0, a1, n) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return out;
  };
  const inner = [[-w, h], ...arc(-w + rb, rb, rb, Math.PI, 1.5 * Math.PI, 8), ...arc(w - rb, rb, rb, 1.5 * Math.PI, 2 * Math.PI, 8), [w, h]];
  const W = w + t, R = rb + t;
  const outer = [[W, h], ...arc(W - R, rb, R, 0, -0.5 * Math.PI, 8), ...arc(-W + R, rb, R, -0.5 * Math.PI, -Math.PI, 8), [-W, h]];
  const lipL = [[-W, h], [-w, h]];
  const lipR = [[w, h], [W, h]];
  const strips = [
    { pts: inner, group: 0 },
    { pts: outer, group: 1 },
    { pts: lipL, group: 1, flatN: [0, 1] },
    { pts: lipR, group: 1, flatN: [0, 1] },
  ];
  // 每条带的 2D 法线：切线逆时针旋转 90°
  for (const s of strips) {
    s.nrm = s.pts.map((p, i) => {
      if (s.flatN) return s.flatN;
      const a = s.pts[Math.max(0, i - 1)], b = s.pts[Math.min(s.pts.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      return [-ty, tx];
    });
  }
  const positions = [], normals = [], indices = [];
  const groups = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), L = new THREE.Vector3(), N = new THREE.Vector3();
  const frames = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    L.crossVectors(T, UP).normalize();
    N.crossVectors(L, T).normalize();
    frames.push({ P: P.clone(), L: L.clone(), N: N.clone(), T: T.clone() });
  }
  // 按 group 排序写入，便于 addGroup
  for (const g of [0, 1]) {
    const start = indices.length;
    for (const s of strips.filter((s) => s.group === g)) {
      const base = positions.length / 3;
      const n = s.pts.length;
      for (const f of frames) {
        for (let j = 0; j < n; j++) {
          const [pu, pv] = s.pts[j];
          const [nu, nv] = s.nrm[j];
          positions.push(
            f.P.x + f.L.x * pu + f.N.x * pv,
            f.P.y + f.L.y * pu + f.N.y * pv,
            f.P.z + f.L.z * pu + f.N.z * pv,
          );
          const nx = f.L.x * nu + f.N.x * nv, ny = f.L.y * nu + f.N.y * nv, nz = f.L.z * nu + f.N.z * nv;
          normals.push(nx, ny, nz);
        }
      }
      for (let i = 0; i < samples; i++) {
        for (let j = 0; j < n - 1; j++) {
          const a = base + i * n + j, b = a + 1, c = a + n, d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }
    groups.push([start, indices.length - start, g]);
  }
  // 两端封口：按 2D 剖面轮廓（外壳 → 唇边 → 内腔反向）做扇形三角化
  const capOutline = [
    ...outer,                                   // [W,h] → 底部圆弧 → [-W,h]
    [-w, h],                                    // 左唇边内侧
    ...inner.slice().reverse(),                 // [w,h] → 底部圆弧 → [-w,h]
    [w, h],                                     // 右唇边内侧
  ];
  for (const [fi, sign] of [[0, -1], [samples, 1]]) {
    const f = frames[fi];
    const base = positions.length / 3;
    let cx = 0, cy = 0, cz = 0;
    for (const [pu, pv] of capOutline) {
      const x = f.P.x + f.L.x * pu + f.N.x * pv;
      const y = f.P.y + f.L.y * pu + f.N.y * pv;
      const z = f.P.z + f.L.z * pu + f.N.z * pv;
      positions.push(x, y, z);
      normals.push(f.T.x * sign, f.T.y * sign, f.T.z * sign);
      cx += x; cy += y; cz += z;
    }
    const cIdx = positions.length / 3;
    positions.push(cx / capOutline.length, cy / capOutline.length, cz / capOutline.length);
    normals.push(f.T.x * sign, f.T.y * sign, f.T.z * sign);
    const start = indices.length;
    for (let i = 0; i < capOutline.length; i++) {
      const a = base + i, b = base + ((i + 1) % capOutline.length);
      if (sign > 0) indices.push(cIdx, b, a); else indices.push(cIdx, a, b);
    }
    groups.push([start, indices.length - start, 1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  for (const [s, c, m] of groups) geo.addGroup(s, c, m);
  return { geo, frames };
}

/* ------------------------------------------------------------------ *
 * 渲染器 / 场景 / 相机
 * ------------------------------------------------------------------ */
const app = document.getElementById('app');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
} catch (e) {
  document.getElementById('loading').innerHTML = '<p>你的浏览器不支持 WebGL，无法显示 3D 场景。</p>';
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 300);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 5;
controls.maxDistance = 60;
controls.maxPolarAngle = 1.42; // 不低于地平线
controls.autoRotateSpeed = 0.6;
controls.target.set(0, 1, 0);

/* 灯光 */
const hemi = new THREE.HemisphereLight('#eaf6ff', '#cfe8c8', 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1dc', 2.6);
sun.position.set(9, 16, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 50;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 4;
scene.add(sun);
const fill = new THREE.DirectionalLight('#dbe8ff', 0.7);
fill.position.set(-10, 7, -6);
scene.add(fill);

/* 可交互设备注册 */
const interactives = [];
function tag(obj, name, desc, view) {
  obj.userData.info = { name, desc, view };
  interactives.push(obj);
  return obj;
}
/* 隐形拾取体：镂空设备（秋千架、拱门）中间是空气，射线会穿过去；
   加一个不渲染、不投影、但可被 Raycaster 命中的盒子 */
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
function hitProxy(parent, w, h, d, x = 0, y = h / 2, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), proxyMat);
  m.position.set(x, y, z);
  m.userData.noCast = true;
  parent.add(m);
  return m;
}

const world = new THREE.Group();
scene.add(world);
const anim = []; // (t, dt) => void

/* ------------------------------------------------------------------ *
 * 底座
 * ------------------------------------------------------------------ */
function makeGrassTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = C.grass;
  g.fillRect(0, 0, 1024, 1024);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * 1024, y = rnd() * 1024;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(80,150,100,0.10)';
    g.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function makePlateTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#fff3df';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#e8b9a0';
  g.lineWidth = 6;
  g.setLineDash([18, 14]);
  g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.setLineDash([]);
  g.fillStyle = '#e98aa3';
  g.font = 'bold 76px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('阳光小象乐园 · SUNNY PLAYGROUND', c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const R = 11;
{
  const base = new THREE.Group();
  world.add(base);
  const grassMat = GRAY ? M('#c8c8c8') : new THREE.MeshStandardMaterial({ color: '#ffffff', map: makeGrassTexture(), roughness: 0.95 });
  const top = cyl(R, R, 0.2, grassMat, base, 0, -0.1, 0, 128);
  top.receiveShadow = true;
  top.userData.noCast = true;
  cyl(R + 0.02, R + 0.06, 0.45, M(C.soil, { roughness: 0.9 }), base, 0, -0.42, 0, 128);
  cyl(R + 0.35, R + 0.45, 0.75, M(C.wood, { roughness: 0.55 }), base, 0, -1.0, 0, 128);
  const trim = mesh(new THREE.TorusGeometry(R + 0.4, 0.06, 10, 160), M(C.pink), base, 0, -0.62, 0);
  trim.rotation.x = Math.PI / 2;
  const trim2 = mesh(new THREE.TorusGeometry(R + 0.46, 0.05, 10, 160), M(C.mint), base, 0, -1.36, 0);
  trim2.rotation.x = Math.PI / 2;
  // 弧形铭牌
  const plateMat = GRAY ? M('#dddddd') : new THREE.MeshStandardMaterial({ map: makePlateTexture(), roughness: 0.5, side: THREE.DoubleSide });
  const plate = mesh(new THREE.CylinderGeometry(R + 0.47, R + 0.47, 0.42, 64, 1, true, -0.42, 0.84), plateMat, base, 0, -1.0, 0);
  plate.userData.noCast = true;
}

/* 安全垫 */
let matLayer = 0;
function safetyMat(x, z, rx, rz, color, rot = 0) {
  const m = mesh(new THREE.CylinderGeometry(1, 1, 0.04, 64), M(color, { roughness: 0.9 }), world, x, 0.012 + matLayer++ * 0.004, z);
  m.scale.set(rx, 1, rz);
  m.rotation.y = rot;
  m.userData.noCast = true;
  return m;
}

/* ------------------------------------------------------------------ *
 * 小孩（peg doll）
 * ------------------------------------------------------------------ */
const KID_COLORS = [
  { shirt: C.coral, hair: '#6b4a3a' }, { shirt: C.mint, hair: '#2f2a33' },
  { shirt: C.butter, hair: '#9a6a44' }, { shirt: C.lavender, hair: '#4a3328' },
  { shirt: C.sky, hair: '#7a5236' },
];
const SKIN = '#ffd9bf';
function kid(i, seated = false, s = 1) {
  const k = new THREE.Group();
  const col = KID_COLORS[i % KID_COLORS.length];
  const shirt = M(col.shirt), skin = M(SKIN, { roughness: 0.7 }), hair = M(col.hair, { roughness: 0.8 });
  const pants = M('#7d93c9');
  if (seated) {
    cyl(0.13, 0.15, 0.32, shirt, k, 0, 0.2, 0);
    // 腿向前
    const leg = rod(v3(0, 0.08, -0.07), v3(0.28, 0.06, -0.07), 0.055, pants, k);
    rod(v3(0, 0.08, 0.07), v3(0.28, 0.06, 0.07), 0.055, pants, k);
    sph(0.05, M('#ffffff'), k, 0.31, 0.06, -0.07);
    sph(0.05, M('#ffffff'), k, 0.31, 0.06, 0.07);
    void leg;
    sph(0.13, skin, k, 0, 0.5, 0);
    const h = sph(0.137, hair, k, -0.015, 0.53, 0, 24, 12);
    h.scale.set(1, 0.85, 1);
    // 手臂向前握
    rod(v3(0.02, 0.3, -0.14), v3(0.16, 0.26, -0.15), 0.04, shirt, k);
    rod(v3(0.02, 0.3, 0.14), v3(0.16, 0.26, 0.15), 0.04, shirt, k);
  } else {
    cyl(0.06, 0.06, 0.28, pants, k, 0, 0.14, -0.065, 10);
    cyl(0.06, 0.06, 0.28, pants, k, 0, 0.14, 0.065, 10);
    cyl(0.12, 0.16, 0.36, shirt, k, 0, 0.45, 0);
    sph(0.14, skin, k, 0, 0.78, 0);
    const h = sph(0.147, hair, k, -0.015, 0.81, 0, 24, 12);
    h.scale.set(1, 0.85, 1);
    rod(v3(0, 0.6, -0.15), v3(0.02, 0.36, -0.2), 0.04, shirt, k);
    rod(v3(0, 0.6, 0.15), v3(0.02, 0.36, 0.2), 0.04, shirt, k);
  }
  // 脸：两只小眼睛 + 腮红（朝 +x）
  const fy = seated ? 0.51 : 0.79, fr = seated ? 0.13 : 0.14;
  for (const zz of [-0.045, 0.045]) {
    sph(0.018, M(C.ink), k, fr * 0.95, fy, zz, 8, 6);
    sph(0.025, M(C.pink), k, fr * 0.85, fy - 0.045, zz * 1.7, 8, 6).scale.set(0.5, 0.6, 1);
  }
  k.scale.setScalar(s);
  return k;
}

/* ------------------------------------------------------------------ *
 * 大象滑梯（主角）
 * ------------------------------------------------------------------ */
const elephant = new THREE.Group();
elephant.position.set(-1.0, 0, -1.8);
elephant.rotation.y = -0.6;
world.add(elephant);
let slideKid, slideFrames;
{
  const E = elephant;
  const skin = M(C.elephant, { roughness: 0.55 });
  const skinD = M(C.elephantDark, { roughness: 0.6 });
  const nail = M(C.cream, { roughness: 0.4 });
  const pink = M(C.pink, { roughness: 0.55 });

  // 身体
  const body = sph(1, skin, E, -1.0, 1.9, 0, 48, 32);
  body.scale.set(1.6, 1.3, 1.2);
  // 腿
  for (const [x, z] of [[-1.9, -0.6], [-1.9, 0.6], [-0.1, -0.6], [-0.1, 0.6]]) {
    cyl(0.36, 0.4, 1.3, skin, E, x, 0.65, z, 32);
    // 趾甲：前方三颗
    for (const a of [-0.45, 0, 0.45]) {
      const n = sph(0.085, nail, E, x + Math.cos(a) * 0.37, 0.09, z + Math.sin(a) * 0.37, 12, 8);
      n.scale.set(0.7, 0.9, 1);
    }
  }
  // 头
  sph(0.95, skin, E, 1.3, 2.3, 0, 48, 32);
  // 腮红
  for (const s of [-1, 1]) {
    const d = v3(0.62, -0.18, 0.76 * s).normalize();
    const b = sph(0.13, M(C.pinkDeep, { roughness: 0.8 }), E, 1.3 + d.x * 0.93, 2.3 + d.y * 0.93, d.z * 0.93, 16, 10);
    b.scale.set(1, 0.6, 1);
    b.lookAt(E.localToWorld(v3(1.3 + d.x * 3, 2.3 + d.y * 3, d.z * 3)));
  }
  // 眼睛（头侧面，避开滑道）
  for (const s of [-1, 1]) {
    const d = v3(0.52, 0.26, 0.81 * s).normalize();
    const p = v3(1.3, 2.3, 0).addScaledVector(d, 0.9);
    sph(0.155, M('#ffffff', { roughness: 0.3 }), E, p.x, p.y, p.z, 24, 18);
    const q = v3(1.3, 2.3, 0).addScaledVector(d, 1.0);
    sph(0.1, M(C.ink, { roughness: 0.25 }), E, q.x + 0.02, q.y, q.z, 18, 14);
    sph(0.03, M('#ffffff', { roughness: 0.2 }), E, q.x + 0.075, q.y + 0.045, q.z + 0.035 * s, 8, 6);
    // 眉毛小弧
    const brow = mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 16, Math.PI * 0.7), M(C.elephantDark), E, p.x - 0.02, p.y + 0.2, p.z + 0.02 * s);
    brow.lookAt(E.localToWorld(p.clone().addScaledVector(d, 3)));
    brow.rotateZ(Math.PI * 0.15);
  }
  // 耳朵（会扇动）
  const ears = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0.95, 2.55, 0.72 * s);
    pivot.userData.base = -0.6 * s;
    pivot.rotation.y = pivot.userData.base;
    E.add(pivot);
    const ear = sph(1, skinD, pivot, 0, 0, 0.55 * s, 40, 28);
    ear.scale.set(0.1, 0.82, 0.7);
    const inner = sph(1, pink, pivot, 0.06, -0.02, 0.6 * s, 32, 20);
    inner.scale.set(0.05, 0.62, 0.5);
    ears.push(pivot);
  }
  // 象牙
  for (const s of [-1, 1]) {
    tube([v3(1.95, 1.95, 0.3 * s), v3(2.15, 1.8, 0.34 * s), v3(2.3, 1.85, 0.32 * s)], 0.055, nail, E, 12, 10);
  }
  // 尾巴
  const tail = new THREE.Group();
  tail.position.set(-2.55, 2.05, 0);
  E.add(tail);
  tube([v3(0, 0, 0), v3(-0.2, -0.15, 0), v3(-0.28, -0.5, 0), v3(-0.25, -0.75, 0)], 0.05, skin, tail, 16, 8);
  const tuft = sph(0.1, M(C.elephantDark), tail, -0.25, -0.82, 0, 12, 8);
  tuft.scale.set(1, 1.4, 1);

  // 鞍毯 + 甲板
  rbox(1.6, 0.6, 1.9, 0.1, pink, E, -0.05, 2.86, 0);
  for (let i = 0; i < 7; i++) {
    // 鞍毯下摆小绒球
    for (const s of [-1, 1]) sph(0.055, M(C.butter), E, -0.75 + i * 0.23, 2.56, 0.95 * s, 10, 8);
  }
  const deckMat = M(C.cream, { roughness: 0.5 });
  rbox(1.3, 0.14, 1.55, 0.05, deckMat, E, -0.03, 3.23, 0);
  const railMat = M(C.mint, { roughness: 0.45 });
  const capMat = M(C.butter, { roughness: 0.4 });
  const post = (x, z, h = 0.62) => {
    cyl(0.04, 0.04, h, railMat, E, x, 3.3 + h / 2, z, 10);
    sph(0.07, capMat, E, x, 3.3 + h, z, 12, 8);
  };
  const railY = 3.88, rail2 = 3.6;
  // 后栏 x=-0.65
  for (const z of [-0.72, -0.24, 0.24, 0.72]) post(-0.64, z);
  rod(v3(-0.64, railY, -0.72), v3(-0.64, railY, 0.72), 0.035, railMat, E);
  rod(v3(-0.64, rail2, -0.72), v3(-0.64, rail2, 0.72), 0.025, railMat, E);
  // -z 侧栏
  for (const x of [-0.2, 0.25, 0.58]) post(x, -0.72);
  rod(v3(-0.64, railY, -0.72), v3(0.58, railY, -0.72), 0.035, railMat, E);
  rod(v3(-0.64, rail2, -0.72), v3(0.58, rail2, -0.72), 0.025, railMat, E);
  // +z 侧短栏（登台口在 x<0）
  post(0.58, 0.72); post(0.05, 0.72);
  rod(v3(0.05, railY, 0.72), v3(0.58, railY, 0.72), 0.035, railMat, E);
  rod(v3(0.05, rail2, 0.72), v3(0.58, rail2, 0.72), 0.025, railMat, E);
  // 小旗
  cyl(0.02, 0.02, 1.0, M(C.white), E, -0.64, 4.38, -0.72, 8);
  const flag = new THREE.Group();
  flag.position.set(-0.64, 4.72, -0.72);
  E.add(flag);
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0.13); flagShape.lineTo(-0.5, 0); flagShape.lineTo(0, -0.13); flagShape.closePath();
  mesh(new THREE.ShapeGeometry(flagShape), M(C.pinkDeep, { side: THREE.DoubleSide }), flag, 0, 0, 0);

  // 侧面平台 landing
  // 顶面比主甲板低 5mm，避免两块板重叠处共面闪烁
  rbox(0.85, 0.12, 1.25, 0.04, deckMat, E, -0.4, 3.235, 1.32);
  // 支柱避开象身（原 z=0.85 那根会穿过身体和前腿）
  for (const [x, z] of [[-0.78, 1.88], [-0.05, 1.88], [-0.05, 1.3]]) cyl(0.05, 0.05, 3.2, railMat, E, x, 1.6, z, 10);
  // landing 外栏
  for (const [x, z] of [[-0.05, 1.9], [-0.05, 1.3], [-0.42, 1.9]]) post(x, z);
  rod(v3(-0.05, railY, 0.72), v3(-0.05, railY, 1.9), 0.035, railMat, E);
  rod(v3(-0.05, rail2, 0.72), v3(-0.05, rail2, 1.9), 0.025, railMat, E);
  rod(v3(-0.05, railY, 1.9), v3(-0.8, railY, 1.9), 0.035, railMat, E);

  // 楼梯（沿 -x 下行）
  const stepMat = M(C.peach, { roughness: 0.55 });
  const N = 12, rise = 3.3 / N, run = 0.26;
  const x0 = -0.82;
  for (let i = 1; i < N; i++) {
    const x = x0 - (N - i) * run + run / 2;
    rbox(run + 0.04, 0.07, 0.68, 0.02, stepMat, E, x, i * rise - 0.035, 1.6);
  }
  const xb = x0 - N * run;
  const stringer = M(C.mintDeep, { roughness: 0.5 });
  for (const z of [1.24, 1.96]) {
    rod(v3(xb, 0.02, z), v3(x0, 3.2, z), 0.045, stringer, E);
    // 扶手
    rod(v3(xb + 0.05, 0.75, z), v3(x0, 3.88, z), 0.035, railMat, E);
    cyl(0.04, 0.04, 0.78, railMat, E, xb + 0.05, 0.39, z, 10);
    sph(0.07, capMat, E, xb + 0.05, 0.78, z, 12, 8);
    const mid = Math.floor(N / 2);
    const xm = x0 - (N - mid) * run;
    // 中间立柱：底端落在梯梁上、顶端刚到扶手（原来顶端高出扶手约 0.1）
    const yS = 0.02 + (3.2 - 0.02) * (xm - xb) / (x0 - xb);
    const yH = 0.75 + (3.88 - 0.75) * (xm - xb - 0.05) / (x0 - xb - 0.05);
    cyl(0.03, 0.03, yH - yS, railMat, E, xm, (yH + yS) / 2, z, 8);
    // 扶手顶端立柱：从梯梁顶端立到扶手高度，扶手不再悬空收尾
    cyl(0.04, 0.04, 0.72, railMat, E, x0, 3.56, z, 10);
    sph(0.07, capMat, E, x0, 3.92, z, 12, 8);
  }

  // 滑道：从甲板越过头顶，沿鼻子落地
  const path = new THREE.CatmullRomCurve3([
    v3(0.32, 3.36, 0), v3(1.0, 3.37, 0), v3(1.55, 3.27, 0), v3(2.1, 2.97, 0), v3(2.6, 2.37, 0),
    v3(3.1, 1.57, 0), v3(3.55, 0.92, 0), v3(4.0, 0.52, 0), v3(4.5, 0.36, 0), v3(5.15, 0.33, 0),
  ], false, 'catmullrom', 0.5);
  const { geo, frames } = slideGeometry(path, { w: 0.36, h: 0.28 });
  slideFrames = frames;
  const slideMesh = new THREE.Mesh(geo, [
    M(C.butter, { roughness: 0.35, side: THREE.DoubleSide }),
    M(C.lavender, { roughness: 0.45, side: THREE.DoubleSide }),
  ]);
  E.add(slideMesh);

  // 鼻子：中心线由滑道路径向下（-N）偏移"底壳厚 + 鼻子半径 + 间隙"得到，
  // 保证整条鼻子都贴在滑道底壳下面，不会顶进滑槽
  {
    const SHELL = 0.05, GAP = 0.03;
    const X0 = 2.05, X1 = 3.95;
    const trunkR = (x) => THREE.MathUtils.lerp(0.4, 0.2, THREE.MathUtils.clamp((x - X0) / (X1 - X0), 0, 1));
    const frameAtX = (x) => {
      // 二分找到 path 上 x 坐标为 x 的参数
      let lo = 0, hi = 1;
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (path.getPointAt(m).x < x ? (lo = m) : (hi = m)); }
      const P = path.getPointAt(lo), T = path.getTangentAt(lo);
      const L = new THREE.Vector3().crossVectors(T, UP).normalize();
      const N = new THREE.Vector3().crossVectors(L, T).normalize();
      return { P, T, N };
    };
    const pts = [v3(1.65, 2.5, 0)]; // 起点埋在头里
    const K = 10;
    for (let k = 0; k <= K; k++) {
      const x = THREE.MathUtils.lerp(X0, X1, k / K);
      const { P, N } = frameAtX(x);
      pts.push(P.clone().addScaledVector(N, -(SHELL + trunkR(x) + GAP)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const seg = 80, rs = 18;
    const geo = new THREE.TubeGeometry(curve, seg, 1, rs, false);
    const pos = geo.attributes.position;
    const C0 = new THREE.Vector3(), V = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, C0);
      const r = trunkR(C0.x);
      for (let j = 0; j <= rs; j++) {
        const k = i * (rs + 1) + j;
        V.fromBufferAttribute(pos, k).sub(C0).multiplyScalar(r).add(C0);
        pos.setXYZ(k, V.x, V.y, V.z);
      }
    }
    geo.computeVertexNormals();
    mesh(geo, skin, E);
    // 鼻尖：圆头封口 + 粉色鼻孔
    const tipP = curve.getPointAt(1), tipT = curve.getTangentAt(1);
    sph(trunkR(X1), skin, E, tipP.x, tipP.y, tipP.z, 20, 14);
    const nos = sph(0.11, M(C.pinkDeep, { roughness: 0.8 }), E, 0, 0, 0, 14, 10);
    nos.position.copy(tipP).addScaledVector(tipT, trunkR(X1) * 0.86);
    nos.scale.set(1, 1, 0.35);
    nos.lookAt(E.localToWorld(tipP.clone().addScaledVector(tipT, 3)));
    // 纹路：只在鼻子下半圈（背向滑道的一侧）的半环，环面贴合鼻子表面
    for (const x of [2.6, 3.0, 3.4]) {
      let u = 0, best = 1e9;
      for (let i = 0; i <= 200; i++) { const d = Math.abs(curve.getPointAt(i / 200).x - x); if (d < best) { best = d; u = i / 200; } }
      const c = curve.getPointAt(u), t = curve.getTangentAt(u);
      const n = new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(t, UP).normalize(), t).normalize();
      const r = trunkR(c.x);
      const ring = mesh(new THREE.TorusGeometry(r + 0.004, 0.022, 6, 24, Math.PI), skinD, E, c.x, c.y, c.z);
      const Y = n.clone().negate(), Z = t.clone(), X = new THREE.Vector3().crossVectors(Y, Z);
      ring.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    }
  }

  // 末端支腿（高度按滑道底壳实际高度算，顶端刚好托住底壳）+ 小垫
  for (const lx of [4.25, 4.95]) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (path.getPointAt(m).x < lx ? (lo = m) : (hi = m)); }
    const top = path.getPointAt(lo).y - 0.042; // z=±0.3 处底壳圆角面高度约 -0.036
    for (const s of [-1, 1]) cyl(0.04, 0.04, top, railMat, E, lx, top / 2, 0.3 * s, 10);
  }
  const pad = mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 40), M(C.pink, { roughness: 0.9 }), E, 5.55, 0.03, 0);
  pad.scale.set(0.8, 1, 1);
  pad.userData.noCast = true;

  // 甲板上等候的小孩
  const waiting = kid(3, false, 0.95);
  waiting.position.set(-0.35, 3.3, -0.35);
  E.add(waiting);

  // 滑下的小孩
  slideKid = kid(0, true, 0.95);
  E.add(slideKid);

  anim.push((t) => {
    ears.forEach((p, i) => (p.rotation.y = p.userData.base + Math.sin(t * 2.2 + i * 0.6) * 0.14 * (i ? -1 : 1)));
    tail.rotation.x = Math.sin(t * 3) * 0.25;
    flag.rotation.y = Math.sin(t * 2.5) * 0.25;
    waiting.rotation.y = Math.sin(t * 0.8) * 0.4;
    // 滑行循环：等待 → 加速下滑 → 底部停留 → 消失
    const cycle = 6.0, c = t % cycle;
    const S = slideFrames.length - 1;
    let u, vis = true;
    if (c < 0.9) u = 0;
    else if (c < 3.6) { const s = (c - 0.9) / 2.7; u = s * s * (1.6 - 0.6 * s); }
    else if (c < 5.0) u = 1;
    else { u = 1; vis = false; }
    const f = slideFrames[Math.min(S, Math.round(u * S))];
    const f2 = slideFrames[Math.min(S, Math.round(u * S) + 1)] || f;
    slideKid.visible = vis;
    slideKid.position.copy(f.P).addScaledVector(f.N, 0.02);
    const dir = f2.P.clone().sub(f.P); dir.y = 0;
    const yaw = dir.lengthSq() > 1e-8 ? Math.atan2(-dir.z, dir.x) : 0;
    slideKid.rotation.set(0, yaw, 0);
  });
  tag(E, '大象滑滑梯', '踩着桃色楼梯爬上小象的背，从头顶顺着长鼻子一路滑下来！', 'elephant');
}

/* ------------------------------------------------------------------ *
 * 秋千
 * ------------------------------------------------------------------ */
{
  const S = new THREE.Group();
  S.position.set(-5.2, 0, 3.3);
  S.rotation.y = 0.35;
  world.add(S);
  const frame = M(C.mint, { roughness: 0.45 });
  const beamMat = M(C.peach, { roughness: 0.5 });
  const H = 2.45;
  rod(v3(-2.3, H, 0), v3(2.3, H, 0), 0.08, beamMat, S, 20);
  for (const x of [-2.3, 2.3]) {
    sph(0.12, M(C.butter), S, x * 1.02, H, 0, 14, 10);
    for (const z of [-1.05, 1.05]) rod(v3(x, H, 0), v3(x * 1.06, 0, z), 0.07, frame, S, 16);
    rod(v3(x * 1.03, 0.9, -0.66), v3(x * 1.03, 0.9, 0.66), 0.045, frame, S);
  }
  const chainMat = M('#d9dde6', { metalness: 0.6, roughness: 0.35 });
  const linkGeo = new THREE.TorusGeometry(0.035, 0.011, 6, 10);
  const seats = [];
  const seatColors = [C.pink, C.butter, C.lavender];
  [-1.3, 0, 1.3].forEach((x, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, H - 0.05, 0);
    S.add(pivot);
    const L = 1.95;
    // 桶座：链条挂在桶沿上（x=±0.25 贴沿、末环正好扣在沿口 y=-1.83），
    // 原来链条 x=±0.22 落在桶口里面、悬空垂进桶内
    const bucketSeat = i === 1;
    for (const dx of bucketSeat ? [-0.25, 0.25] : [-0.22, 0.22]) {
      const n = bucketSeat ? 31 : Math.floor(L / 0.06);
      for (let k = 0; k < n; k++) {
        const l = mesh(linkGeo, chainMat, pivot, dx, -0.03 - k * 0.06, 0);
        l.rotation.set(0, k % 2 ? Math.PI / 2 : 0, Math.PI / 2);
      }
      sph(0.04, chainMat, pivot, dx, 0, 0, 8, 6);
    }
    if (i === 1) {
      // 婴儿桶座
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const a = k / 10;
        pts.push(new THREE.Vector2(0.14 + 0.12 * Math.sin(a * Math.PI * 0.5), -0.18 + a * 0.32));
      }
      const bucket = mesh(new THREE.LatheGeometry(pts, 28), M(seatColors[i], { side: THREE.DoubleSide, roughness: 0.5 }), pivot, 0, -L - 0.02, 0);
      bucket.scale.set(1, 1, 0.9);
      cyl(0.15, 0.15, 0.04, M(seatColors[i]), pivot, 0, -L - 0.2, 0);
    } else {
      rbox(0.55, 0.06, 0.24, 0.025, M(seatColors[i], { roughness: 0.5 }), pivot, 0, -L, 0);
    }
    seats.push(pivot);
  });
  // 秋千上的小孩（面向 +z 方向荡）
  const k1 = kid(1, true, 0.95);
  k1.position.set(0, -1.92, 0);
  k1.rotation.y = -Math.PI / 2;
  seats[2].add(k1);
  const k2 = kid(4, true, 0.95);
  k2.position.set(0, -1.92, 0);
  k2.rotation.y = -Math.PI / 2;
  seats[0].add(k2);
  anim.push((t) => {
    seats[0].rotation.x = Math.sin(t * 2.1) * 0.5;
    seats[1].rotation.x = Math.sin(t * 2.1 + 2.0) * 0.12;
    seats[2].rotation.x = Math.sin(t * 2.1 + 1.0) * 0.38;
  });
  safetyMat(-5.2, 3.3, 2.9, 1.9, C.mat1, -0.35);
  hitProxy(S, 4.6, 1.7, 0.9);
  tag(S, '秋千', '三个座位：两个平板秋千，中间是给小宝宝的桶形安全座。', 'swing');
}

/* ------------------------------------------------------------------ *
 * 塔式滑梯
 * ------------------------------------------------------------------ */
{
  const T = new THREE.Group();
  T.position.set(6.2, 0, -4.0);
  T.rotation.y = -0.5;
  world.add(T);
  const postM = M(C.mint, { roughness: 0.45 });
  const PH = 1.5;
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
    cyl(0.07, 0.07, 2.75, postM, T, x, 1.375, z, 14);
  }
  rbox(1.6, 0.12, 1.6, 0.04, M(C.cream), T, 0, PH, 0);
  // 半墙（左右两侧，带圆窗）
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.7, 0); shape.lineTo(0.7, 0); shape.lineTo(0.7, 0.6); shape.lineTo(-0.7, 0.6); shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0.3, 0.17, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const wall = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }), M(C.butter, { side: THREE.DoubleSide }), T, s * 0.7, PH + 0.06, 0);
    wall.rotation.y = Math.PI / 2;
    wall.position.x = s * 0.7 - 0.025;
  }
  // 后栏
  rod(v3(-0.7, PH + 0.6, -0.7), v3(0.7, PH + 0.6, -0.7), 0.04, postM, T);
  // 屋顶
  const roof = cyl(0.001, 1.25, 0.9, M(C.peach, { roughness: 0.5 }), T, 0, 3.2, 0, 4);
  roof.rotation.y = Math.PI / 4;
  sph(0.1, M(C.butter), T, 0, 3.7, 0, 12, 8);
  rbox(1.62, 0.06, 1.62, 0.02, M(C.cream), T, 0, 2.75, 0);
  // 梯子（背面 -z）
  const lm = M(C.lavender, { roughness: 0.5 });
  for (const x of [-0.35, 0.35]) rod(v3(x, 0, -1.55), v3(x, PH + 0.6, -0.7), 0.045, lm, T);
  for (let i = 1; i <= 6; i++) {
    const a = i / 7;
    const y = a * (PH + 0.6), z = -1.55 + a * 0.85;
    if (y < PH + 0.05) rod(v3(-0.35, y, z), v3(0.35, y, z), 0.035, M(C.butter), T);
  }
  // S 形滑道（朝 +z）
  // 起点是一段搭在平台上的平直唇口（高出台面 7mm 防共面），越过平台圆角边缘 z=0.8 后才开始下滑，
  // 否则滑槽面会低于圆角台沿、台沿从槽底穿出（数值校验：全程离台面 ≥ 7mm）
  const path = new THREE.CatmullRomCurve3([
    v3(0, PH + 0.067, 0.56), v3(0, PH + 0.066, 0.8), v3(0.25, 1.15, 1.6), v3(-0.25, 0.65, 2.5), v3(0, 0.3, 3.3), v3(0, 0.27, 3.85),
  ]);
  const { geo } = slideGeometry(path, { w: 0.3, h: 0.22, samples: 100 });
  mesh(geo, [M(C.cream, { roughness: 0.35, side: THREE.DoubleSide }), M(C.sky, { side: THREE.DoubleSide })], T);
  cyl(0.035, 0.035, 0.3, postM, T, 0.25, 0.12, 3.75, 8);
  cyl(0.035, 0.035, 0.3, postM, T, -0.25, 0.12, 3.75, 8);
  const k = kid(2, false, 0.95);
  k.position.set(0.25, PH + 0.06, 0.2);
  k.rotation.y = -Math.PI / 2;
  T.add(k);
  safetyMat(6.0, -2.9, 1.6, 2.6, C.mat3, 0.5);
  tag(T, '塔式滑梯', '带尖顶小屋的瞭望塔，爬上紫色梯子，从 S 形弯道滑下。', 'tower');
}

/* ------------------------------------------------------------------ *
 * 跷跷板
 * ------------------------------------------------------------------ */
{
  const G = new THREE.Group();
  G.position.set(5.6, 0, 3.4);
  G.rotation.y = 0.3;
  world.add(G);
  // 支座
  const base = new THREE.Shape();
  base.moveTo(-0.3, 0); base.lineTo(0.3, 0); base.lineTo(0.1, 0.5); base.lineTo(-0.1, 0.5); base.closePath();
  const sup = mesh(new THREE.ExtrudeGeometry(base, { depth: 0.36, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), M(C.peach), G, 0, 0, -0.18);
  void sup;
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.55, 0);
  G.add(pivot);
  cyl(0.07, 0.07, 0.5, M(C.butter), pivot, 0, 0, 0, 14).rotation.x = Math.PI / 2;
  rbox(3.6, 0.09, 0.3, 0.03, M(C.butter, { roughness: 0.5 }), pivot, 0, 0.07, 0);
  for (const s of [-1, 1]) {
    rbox(0.42, 0.08, 0.4, 0.035, M(C.pink), pivot, 1.55 * s, 0.14, 0);
    // U 把手
    // U 把手：脚落在板面上（原来整个把手悬空 0.15），并前移避开小孩伸出的脚
    const h = mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 16, Math.PI), M(C.mint), pivot, 1.15 * s, 0.11, 0);
    h.rotation.y = Math.PI / 2;
    // 底部缓冲
    cyl(0.1, 0.12, 0.08, M('#cfd6e0'), G, 1.65 * s, 0.04, 0, 16);
  }
  const kA = kid(0, true, 0.9);
  kA.position.set(-1.55, 0.18, 0);
  pivot.add(kA);
  const kB = kid(2, true, 0.9);
  kB.position.set(1.55, 0.18, 0);
  kB.rotation.y = Math.PI;
  pivot.add(kB);
  anim.push((t) => (pivot.rotation.z = Math.sin(t * 1.6) * 0.2));
  safetyMat(5.6, 3.4, 2.3, 0.9, C.mat4, -0.3);
  hitProxy(G, 3.6, 1.0, 0.6);
  tag(G, '跷跷板', '奶油黄的长板一高一低，两个小朋友正玩得开心。', 'seesaw');
}

/* ------------------------------------------------------------------ *
 * 旋转木马（转盘）
 * ------------------------------------------------------------------ */
{
  const G = new THREE.Group();
  G.position.set(2.7, 0, 5.5);
  world.add(G);
  cyl(0.5, 0.6, 0.12, M('#d6dbe3'), G, 0, 0.06, 0, 24);
  const spin = new THREE.Group();
  spin.position.y = 0.12;
  G.add(spin);
  const cols = [C.pink, C.butter, C.mint, C.lavender, C.peach, C.sky];
  cols.forEach((c, i) => {
    mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 12, 1, false, (i / 6) * Math.PI * 2, Math.PI / 3), M(c, { roughness: 0.5 }), spin, 0, 0.05, 0);
  });
  const rim = mesh(new THREE.TorusGeometry(1.25, 0.04, 8, 64), M(C.cream), spin, 0, 0.1, 0);
  rim.rotation.x = Math.PI / 2;
  cyl(0.08, 0.08, 1.0, M(C.cream), spin, 0, 0.6, 0, 14);
  sph(0.16, M(C.pinkDeep), spin, 0, 1.12, 0, 16, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const p = v3(Math.sin(a) * 1.05, 0.1, Math.cos(a) * 1.05);
    // 扶手顶端收进中柱（中柱半径 0.08；原来停在 0.15，离柱子还有 4cm 空隙）
    const top = v3(Math.sin(a) * 0.06, 0.75, Math.cos(a) * 0.06);
    rod(p, v3(p.x, 0.62, p.z), 0.03, M(C.mint), spin);
    rod(v3(p.x, 0.62, p.z), top, 0.03, M(C.mint), spin);
  }
  const k = kid(3, true, 0.85);
  k.position.set(0.7, 0.1, 0.2);
  k.rotation.y = 2.4;
  spin.add(k);
  anim.push((t, dt) => (spin.rotation.y += dt * 0.7));
  safetyMat(2.7, 5.5, 1.75, 1.75, C.mat2);
  tag(G, '旋转转盘', '六色花瓣转盘，抓紧扶手，转呀转～', 'merry');
}

/* ------------------------------------------------------------------ *
 * 弹簧鸭
 * ------------------------------------------------------------------ */
function springRider(x, z, rot, color) {
  const G = new THREE.Group();
  G.position.set(x, 0, z);
  G.rotation.y = rot;
  world.add(G);
  cyl(0.28, 0.32, 0.06, M('#cfd6e0'), G, 0, 0.03, 0, 24);
  const pts = [];
  for (let i = 0; i <= 200; i++) {
    const a = i / 200;
    pts.push(v3(Math.cos(a * Math.PI * 12) * 0.13, 0.06 + a * 0.45, Math.sin(a * Math.PI * 12) * 0.13));
  }
  const spring = tube(pts, 0.022, M('#9aa5b5', { metalness: 0.5, roughness: 0.35 }), G, 220, 6);
  const rider = new THREE.Group();
  rider.position.y = 0.5;
  G.add(rider);
  const body = sph(0.32, M(color, { roughness: 0.45 }), rider, 0, 0.2, 0, 28, 18);
  body.scale.set(1.35, 0.85, 0.9);
  const tailP = mesh(new THREE.ConeGeometry(0.12, 0.25, 12), M(color), rider, -0.45, 0.32, 0);
  tailP.rotation.z = 1.0;
  sph(0.2, M(color), rider, 0.35, 0.55, 0, 22, 16);
  const beak = mesh(new THREE.ConeGeometry(0.07, 0.18, 12), M(C.coral), rider, 0.58, 0.53, 0);
  beak.rotation.z = -Math.PI / 2;
  beak.scale.set(1, 1, 0.6);
  for (const s of [-1, 1]) {
    sph(0.035, M(C.ink), rider, 0.48, 0.62, 0.11 * s, 10, 8);
    const wing = sph(0.15, M(color), rider, -0.05, 0.25, 0.27 * s, 16, 12);
    wing.scale.set(1.3, 0.6, 0.35);
    // 把手两侧短杆从头里伸出（原来起点在头外 1.6cm，悬空）
    rod(v3(0.25, 0.68, 0.1 * s), v3(0.25, 0.68, 0.24 * s), 0.025, M(C.mint), rider);
  }
  rbox(0.32, 0.05, 0.3, 0.02, M(C.cream), rider, -0.05, 0.47, 0);
  const ph = x * 0.7;
  anim.push((t) => {
    const s = Math.sin(t * 3 + ph);
    rider.rotation.z = s * 0.12;
    rider.position.y = 0.5 + Math.abs(s) * 0.03;
    spring.rotation.z = s * 0.04;
  });
  return G;
}
{
  const g = new THREE.Group();
  world.add(g);
  const d1 = springRider(-7.5, -0.4, 0.6, C.butter);
  const d2 = springRider(-6.3, 0.9, 0.2, C.peach);
  g.add(d1, d2);
  safetyMat(-6.9, 0.25, 1.5, 1.2, C.mat2, 0.6);
  tag(g, '弹簧小鸭', '坐上去前后摇一摇，黄色和蜜桃色两只小鸭。', 'ducks');
}

/* ------------------------------------------------------------------ *
 * 沙坑
 * ------------------------------------------------------------------ */
{
  const G = new THREE.Group();
  G.position.set(-3.6, 0, -7.0);
  G.rotation.y = 0.25;
  world.add(G);
  const S = 2.8;
  const wood = M(C.wood, { roughness: 0.6 });
  for (const s of [-1, 1]) {
    rbox(S, 0.24, 0.18, 0.05, wood, G, 0, 0.12, (s * S) / 2);
    rbox(0.18, 0.24, S, 0.05, wood, G, (s * S) / 2, 0.12, 0);
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rbox(0.3, 0.06, 0.3, 0.03, M(C.butter), G, (x * S) / 2, 0.26, (z * S) / 2);
  const sand = box(S - 0.1, 0.12, S - 0.1, M(C.sand, { roughness: 1 }), G, 0, 0.08, 0);
  sand.userData.noCast = true;
  // 沙堡
  const sm = M('#f1d39b', { roughness: 0.95 });
  cyl(0.38, 0.42, 0.3, sm, G, 0.3, 0.29, -0.2, 20);
  for (const [x, z] of [[0, -0.5], [0.6, -0.5], [0, 0.1], [0.6, 0.1]]) {
    cyl(0.1, 0.11, 0.42, sm, G, x, 0.35, z, 12);
    mesh(new THREE.ConeGeometry(0.13, 0.2, 12), M(C.pink), G, x, 0.66, z);
  }
  // 小桶 + 铲子
  const bucket = cyl(0.14, 0.11, 0.24, M(C.pinkDeep), G, -0.8, 0.26, 0.6, 18);
  void bucket;
  const handle = mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 16, Math.PI), M(C.white), G, -0.8, 0.38, 0.6);
  void handle;
  const shovel = new THREE.Group();
  // 铲子斜插在沙里：铲头埋进沙面，柄斜向上（原来整把铲子悬在沙面上方）
  shovel.position.set(-0.3, 0.22, 0.8);
  shovel.rotation.set(0, 0.6, -0.22);
  G.add(shovel);
  rod(v3(0, 0, 0), v3(0.45, 0.02, 0), 0.02, M(C.mint), shovel);
  box(0.16, 0.02, 0.13, M(C.mint), shovel, 0.52, 0.02, 0);
  const k = kid(4, true, 0.85);
  k.position.set(-0.45, 0.14, -0.3);
  k.rotation.y = 0.3;
  G.add(k);
  tag(G, '沙坑', '木框沙坑里有小沙堡、粉色小桶和铲子。', 'sand');
}

/* ------------------------------------------------------------------ *
 * 景观：树、花丛、长椅、灯柱、篱笆、小路、彩虹门、云
 * ------------------------------------------------------------------ */
const polar = (r, a) => [r * Math.sin(a), r * Math.cos(a)];
function roundTree(x, z, s = 1, leaf = C.leaf) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  world.add(g);
  cyl(0.12, 0.17, 1.3, M(C.woodDark, { roughness: 0.8 }), g, 0, 0.65, 0, 12);
  const lm = M(leaf, { roughness: 0.75 });
  sph(0.85, lm, g, 0, 1.85, 0, 28, 20);
  sph(0.6, lm, g, 0.45, 1.55, 0.25, 24, 16);
  sph(0.55, lm, g, -0.4, 1.6, -0.25, 24, 16);
  sph(0.5, lm, g, 0.05, 2.45, -0.1, 24, 16);
  return g;
}
function pineTree(x, z, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  world.add(g);
  cyl(0.1, 0.14, 0.8, M(C.woodDark), g, 0, 0.4, 0, 10);
  const lm = M(C.sage, { roughness: 0.75 });
  [[0.95, 1.1, 1.0], [0.75, 1.0, 1.6], [0.52, 0.9, 2.15]].forEach(([r, h, y]) => mesh(new THREE.ConeGeometry(r, h, 24), lm, g, 0, y, 0));
  return g;
}
function bush(x, z, s = 1, flower = C.pink) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  world.add(g);
  const lm = M(C.leaf2, { roughness: 0.8 });
  sph(0.4, lm, g, 0, 0.28, 0, 20, 14);
  sph(0.32, lm, g, 0.35, 0.22, 0.1, 18, 12);
  sph(0.3, lm, g, -0.32, 0.2, -0.05, 18, 12);
  const fm = M(flower, { roughness: 0.6 });
  for (const [a, b, c] of [[0.1, 0.62, 0.2], [-0.25, 0.45, 0.25], [0.4, 0.45, -0.1], [-0.05, 0.55, -0.3], [0.5, 0.35, 0.3]]) sph(0.07, fm, g, a, b, c, 10, 8);
  return g;
}
function bench(r, a) {
  const g = new THREE.Group();
  const [x, z] = polar(r, a);
  g.position.set(x, 0, z);
  g.rotation.y = a + Math.PI; // 面朝中心
  world.add(g);
  const wood = M(C.peach, { roughness: 0.55 });
  for (let i = 0; i < 3; i++) rbox(1.5, 0.05, 0.12, 0.02, wood, g, 0, 0.45, -0.15 + i * 0.15);
  for (let i = 0; i < 2; i++) rbox(1.5, 0.12, 0.05, 0.02, wood, g, 0, 0.68 + i * 0.17, -0.3);
  const leg = M(C.mintDeep);
  for (const s of [-1, 1]) {
    box(0.06, 0.45, 0.4, leg, g, 0.62 * s, 0.22, -0.05);
    // 靠背立柱一直落地（原来下端悬在 0.45 高度，下面什么都没有）
    box(0.06, 0.95, 0.06, leg, g, 0.62 * s, 0.475, -0.3);
  }
  return g;
}
const lampLights = [];
const lampBulbMat = GRAY ? M('#dddddd') : new THREE.MeshStandardMaterial({ color: '#fff8e1', emissive: '#ffd27a', emissiveIntensity: 0.0, roughness: 0.3 });
function lamp(r, a) {
  const g = new THREE.Group();
  const [x, z] = polar(r, a);
  g.position.set(x, 0, z);
  world.add(g);
  cyl(0.14, 0.18, 0.12, M(C.mintDeep), g, 0, 0.06, 0, 16);
  cyl(0.045, 0.05, 2.0, M(C.mintDeep, { roughness: 0.4 }), g, 0, 1.05, 0, 12);
  sph(0.2, lampBulbMat, g, 0, 2.2, 0, 20, 14).userData.noCast = true;
  const cap = mesh(new THREE.ConeGeometry(0.26, 0.18, 16), M(C.pinkDeep), g, 0, 2.45, 0);
  void cap;
  const pl = new THREE.PointLight('#ffcf80', 0, 7, 1.6);
  pl.position.set(0, 2.15, 0);
  g.add(pl);
  lampLights.push(pl);
}

// 树：沿外环均匀铺开（0.75 → 6.28，避开正前方入口区）
[
  [9.15, 0.62, 'round', 1.05, C.leaf], [9.25, 1.18, 'pine', 1.0], [9.1, 1.72, 'blossom', 0.95],
  [9.2, 2.25, 'round', 1.0, C.leaf2], [9.05, 2.78, 'pine', 1.05], [9.2, 3.3, 'round', 1.1, C.leaf],
  [9.1, 3.85, 'blossom', 1.0], [9.25, 4.4, 'pine', 0.95], [9.05, 4.95, 'round', 1.05, C.leaf2],
  // 原 5.98 的松树与入口灯柱几乎同角度（灯杆穿过树裙），移到 5.72
  [9.2, 5.5, 'blossom', 0.92], [9.3, 5.72, 'pine', 0.85], [8.6, 0.15, 'round', 0.8, C.leaf],
].forEach(([r, a, type, s, col]) => {
  const [x, z] = polar(r, a);
  if (type === 'pine') pineTree(x, z, s);
  else if (type === 'blossom') roundTree(x, z, s, C.blossom);
  else roundTree(x, z, s, col);
});
// 花丛（位置逐个避开树干/松树裙、塔梯脚、长椅、秋千腿、沙坑框、篱笆横栏）
[[9.6, 0.42, C.pink], [9.6, -0.42, C.butter], [8.3, 1.0, C.lavender], [8.7, 2.0, C.pink], [8.6, 3.18, C.butter],
 [8.4, 3.97, C.peach], [8.3, 4.28, C.lavender], [8.6, 5.25, C.pink], [8.5, 5.62, C.butter], [9.45, 1.65, C.peach]].forEach(([r, a, c]) => {
  const [x, z] = polar(r, a);
  // 入口左侧那丛镜像摆放（与右侧对称），否则侧球会蹭到入口灯柱底座
  bush(x, z, 1, c).rotation.y = a < 0 ? Math.PI : 0;
});
bench(8.3, 1.65);
bench(8.2, 4.95);
lamp(9.75, 0.34);
lamp(9.75, -0.34);
lamp(8.7, 2.9);
lamp(8.6, 4.6);

// 篱笆（InstancedMesh 尖桩 + 弧形横栏），正前方留入口
{
  const RF = 10.3, gap = 0.2;
  const picketGeo = new THREE.BoxGeometry(0.1, 0.55, 0.04);
  picketGeo.translate(0, 0.275, 0);
  const tipGeo = new THREE.ConeGeometry(0.075, 0.12, 4);
  const pm = M(C.white, { roughness: 0.5 });
  const step = 0.032;
  const count = Math.floor((Math.PI * 2 - gap * 2) / step);
  const pickets = new THREE.InstancedMesh(picketGeo, pm, count);
  const tips = new THREE.InstancedMesh(tipGeo, pm, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const a = gap + i * step + step / 2;
    const [x, z] = polar(RF, a);
    q.setFromAxisAngle(UP, a);
    m4.compose(v3(x, 0, z), q, sc);
    pickets.setMatrixAt(i, m4);
    const q2 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 4));
    m4.compose(v3(x, 0.61, z), q2, sc);
    tips.setMatrixAt(i, m4);
  }
  pickets.castShadow = tips.castShadow = true;
  world.add(pickets, tips);
  for (const y of [0.18, 0.42]) {
    const g = new THREE.TorusGeometry(RF - 0.04, 0.025, 6, 200, Math.PI * 2 - gap * 2);
    g.rotateZ(gap - Math.PI / 2);
    g.rotateX(-Math.PI / 2);
    // 修正：rotateX(-90°) 后 φ→a 的对应见注释推导
    mesh(g, M(C.cream), world, 0, y, 0);
  }
}

// 彩虹拱门（入口）
{
  const G = new THREE.Group();
  G.position.set(0, 0, 10.45);
  world.add(G);
  const cols = [C.pink, C.peach, C.butter, C.mint, C.sky, C.lavender];
  cols.forEach((c, i) => {
    const r = 1.9 - i * 0.13;
    const t = mesh(new THREE.TorusGeometry(r, 0.07, 12, 64, Math.PI), M(c, { roughness: 0.45 }), G, 0, 0.35, 0);
    t.scale.set(1, 1, 1.6);
  });
  for (const s of [-1, 1]) {
    // 云朵底座
    const cm = M(C.white, { roughness: 0.6 });
    sph(0.32, cm, G, s * 1.58, 0.3, 0, 18, 12);
    sph(0.24, cm, G, s * 1.88, 0.22, 0.05, 16, 10);
    sph(0.24, cm, G, s * 1.3, 0.22, -0.05, 16, 10);
  }
  hitProxy(G, 4.0, 2.3, 0.5);
  tag(G, '彩虹拱门', '乐园入口，穿过彩虹就到啦。', 'gate');
}

// 踏步石小路 + 广场
{
  const stoneM = M(C.stone, { roughness: 0.85 });
  const curve = new THREE.CatmullRomCurve3([v3(0, 0, 11), v3(0.15, 0, 8.6), v3(0.6, 0, 6.6), v3(0.5, 0, 4.6)]);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt(i / (n - 1));
    const s = mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.06, 20), stoneM, world, p.x + (i % 2 ? 0.12 : -0.12), 0.03, p.z);
    s.scale.set(1.2, 1, 0.9);
    s.rotation.y = i * 0.7;
    s.userData.noCast = true;
  }
  const plaza = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.05, 48), M('#f8eedd', { roughness: 0.9 }), world, 0.6, 0.025, 3.3);
  plaza.userData.noCast = true;
  // 广场中心小花坛
  cyl(0.5, 0.54, 0.22, M(C.wood), world, 0.6, 0.11, 3.3, 24);
  bush(0.6, 3.3, 0.7, C.pink).position.y = 0.12;
}

// 云
let cloudFade = () => {};
const clouds = new THREE.Group();
scene.add(clouds);
if (!GRAY) {
  // 云在底座外圈高处绕行；转到相机一侧（会挡视线）时自动淡出
  const W = new THREE.Vector3();
  [[0.6, 17.5, 11.5, 1.3], [2.2, 19, 13, 1.5], [3.5, 18, 10.5, 1.1], [5.0, 18.5, 12.5, 1.25]].forEach(([a, r, y, s]) => {
    const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92, depthWrite: false });
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    g.userData.mat = cm;
    for (const [a, b, c, r] of [[0, 0, 0, 0.9], [0.9, -0.15, 0.1, 0.7], [-0.9, -0.2, 0, 0.65], [0.35, 0.45, 0, 0.6]]) {
      const m = sph(r, cm, g, a, b, c, 20, 14);
      m.userData.noCast = true;
    }
    clouds.add(g);
  });
  anim.push((t, dt) => (clouds.rotation.y += dt * 0.02));
  // 每帧（含暂停时）按与相机方位的夹角决定透明度
  cloudFade = () => {
    const ca = Math.atan2(camera.position.x, camera.position.z);
    for (const g of clouds.children) {
      g.getWorldPosition(W);
      let d = Math.abs(Math.atan2(W.x, W.z) - ca);
      if (d > Math.PI) d = Math.PI * 2 - d;
      const k = THREE.MathUtils.smoothstep(d, 0.9, 1.6); // <52° 全隐，>92° 全显
      g.userData.mat.opacity = 0.92 * k;
      g.visible = k > 0.01;
    }
  };
}

/* 阴影设置 */
scene.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = !o.userData.noCast;
    o.receiveShadow = true;
  }
});

/* ------------------------------------------------------------------ *
 * 视角预设 / 飞行
 * ------------------------------------------------------------------ */
const elephantWorld = () => elephant.localToWorld(v3(1.2, 1.8, 0));

/* 自动取景：二分求能把底座圆盘 + 最高树冠刚好装进画面的距离 */
const FIT_PTS = (() => {
  const pts = [];
  for (const [r, y] of [[11.55, 0], [11.55, 0.2], [11.05, -1.4], [9.9, 4.6]]) {
    const n = r > 10 ? 48 : 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(v3(Math.sin(a) * r, y, Math.cos(a) * r));
    }
  }
  pts.push(v3(0, 3.9, 0), v3(0, -1.4, 0));
  return pts;
})();
const fitCam = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
function fitDistance(dir, target, margin = 0.94) {
  fitCam.aspect = camera.aspect;
  fitCam.fov = camera.fov;
  fitCam.updateProjectionMatrix();
  const P = new THREE.Vector3();
  let lo = 10, hi = 140;
  for (let it = 0; it < 30; it++) {
    const d = (lo + hi) / 2;
    fitCam.position.copy(target).addScaledVector(dir, d);
    fitCam.lookAt(target);
    fitCam.updateMatrixWorld();
    fitCam.updateProjectionMatrix();
    let ok = true;
    for (const c of FIT_PTS) {
      P.copy(c).project(fitCam);
      if (Math.abs(P.x) > margin || Math.abs(P.y) > margin) { ok = false; break; }
    }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}

const VIEWS = {
  overview: () => {
    const dir = v3(0.42, 0.5, 0.76).normalize();
    const target = v3(0, 1.0, 0);
    return { pos: target.clone().addScaledVector(dir, fitDistance(dir, target, 0.86)), target };
  },
  elephant: () => {
    const t = elephantWorld();
    return { pos: t.clone().add(v3(8.2, 7.2, 12.4)), target: t.add(v3(0.75, 0.55, 0)) };
  },
  swing: () => ({ pos: v3(-0.5, 4.2, 11.5), target: v3(-5.2, 1.1, 3.3) }),
  top: () => {
    const dir = v3(0, 1, 0.0003);
    const target = v3(0, 0, 0);
    return { pos: target.clone().addScaledVector(dir, fitDistance(dir, target, 0.82)), target };
  },
  tower: () => ({ pos: v3(11.5, 5.5, 3.5), target: v3(6.0, 1.4, -3.4) }),
  seesaw: () => ({ pos: v3(9.5, 4, 9.5), target: v3(5.6, 0.6, 3.4) }),
  merry: () => ({ pos: v3(6.5, 4.2, 11), target: v3(2.7, 0.5, 5.5) }),
  ducks: () => ({ pos: v3(-3.6, 3.8, -3.2), target: v3(-6.9, 0.6, 0.25) }),
  sand: () => ({ pos: v3(-8.2, 6.2, -1.6), target: v3(-3.6, 0.3, -7.0) }),
  gate: () => ({ pos: v3(3.5, 3.5, 17.5), target: v3(0, 1.2, 10.4) }),
};
let fly = null;
let presetFraming = true;
function setView(name, instant = false) {
  const v = VIEWS[name] && VIEWS[name]();
  if (!v) return false;
  // Portrait overview needs a longer distance than the original fixed limit.
  controls.maxDistance = Math.max(60, v.pos.distanceTo(v.target) * 1.15);
  presetFraming = true;
  if (instant || motionPreference.matches) {
    camera.position.copy(v.pos);
    controls.target.copy(v.target);
    controls.update();
    fly = null;
  } else {
    fly = { t: 0, dur: 1.4, p0: camera.position.clone(), t0: controls.target.clone(), p1: v.pos, t1: v.target };
  }
  currentView = name;
  updateButtons();
  return true;
}
let currentView = 'overview';
controls.addEventListener('start', () => {
  fly = null;
  presetFraming = false;
});

/* ------------------------------------------------------------------ *
 * 白天 / 黄昏
 * ------------------------------------------------------------------ */
let dusk = false;
function setDusk(on) {
  dusk = on;
  document.body.classList.toggle('dusk', on);
  if (on) {
    hemi.color.set('#c9b8f0'); hemi.groundColor.set('#a7b8c8'); hemi.intensity = 0.75;
    sun.color.set('#ffb48a'); sun.intensity = 1.3; sun.position.set(-12, 6, 8);
    fill.color.set('#9fa8ff'); fill.intensity = 0.45;
    scene.environmentIntensity = 0.2;
    lampLights.forEach((l) => (l.intensity = 10));
    if (!GRAY) lampBulbMat.emissiveIntensity = 2.2;
  } else {
    hemi.color.set('#eaf6ff'); hemi.groundColor.set('#cfe8c8'); hemi.intensity = 1.25;
    sun.color.set('#fff1dc'); sun.intensity = 2.6; sun.position.set(9, 16, 7);
    fill.color.set('#dbe8ff'); fill.intensity = 0.7;
    scene.environmentIntensity = 0.35;
    lampLights.forEach((l) => (l.intensity = 0));
    if (!GRAY) lampBulbMat.emissiveIntensity = 0;
  }
  updateButtons();
}

/* ------------------------------------------------------------------ *
 * UI
 * ------------------------------------------------------------------ */
let playing = !HASH.has('freeze') && !motionPreference.matches;
const btns = document.querySelectorAll('[data-action]');
function updateButtons() {
  btns.forEach((b) => {
    const a = b.dataset.action, v = b.dataset.value;
    // 播放/黄昏按钮的文字本身就描述"点了会发生什么"，不再叠加高亮/pressed，避免语义打架
    if (a === 'play') { b.querySelector('span').textContent = playing ? '暂停动画' : '播放动画'; return; }
    if (a === 'dusk') { b.querySelector('span').textContent = dusk ? '切换白天' : '切换黄昏'; return; }
    let on = false;
    if (a === 'view') on = currentView === v;
    if (a === 'auto') on = controls.autoRotate;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
btns.forEach((b) =>
  b.addEventListener('click', () => {
    const a = b.dataset.action;
    if (a === 'view') setView(b.dataset.value);
    if (a === 'auto') { controls.autoRotate = !controls.autoRotate; updateButtons(); }
    if (a === 'play') { playing = !playing; updateButtons(); }
    if (a === 'dusk') setDusk(!dusk);
  }),
);

/* hover 提示 + 点击聚焦 */
const tip = document.getElementById('tip');
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointer = null, hovered = null, downAt = null;
function pick(clientX, clientY) {
  ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(interactives, true);
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.info) o = o.parent;
    if (o) return o;
  }
  return null;
}
renderer.domElement.addEventListener('pointermove', (e) => (pointer = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener('pointerleave', () => { pointer = null; });
renderer.domElement.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 5) return;
  const o = pick(e.clientX, e.clientY);
  if (o) setView(o.userData.info.view);
});
function updateHover() {
  const o = pointer ? pick(pointer.x, pointer.y) : null;
  if (o !== hovered) {
    hovered = o;
    renderer.domElement.style.cursor = o ? 'pointer' : '';
    if (o) {
      tip.querySelector('b').textContent = o.userData.info.name;
      tip.querySelector('p').textContent = o.userData.info.desc;
    }
    tip.classList.toggle('show', !!o);
  }
  if (o && pointer) {
    const x = Math.max(8, Math.min(pointer.x + 16, window.innerWidth - tip.offsetWidth - 8));
    const y = Math.max(8, Math.min(pointer.y + 18, window.innerHeight - tip.offsetHeight - 8));
    tip.style.transform = `translate(${x}px, ${y}px)`;
  }
}

/* ------------------------------------------------------------------ *
 * 主循环
 * ------------------------------------------------------------------ */
const clock = new THREE.Clock();
let simT = 2.0, frame = 0;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (document.hidden) { requestAnimationFrame(tick); return; }
  if (playing) simT += dt;
  anim.forEach((f) => f(simT, playing ? dt : 0));
  if (fly) {
    fly.t += dt / fly.dur;
    const k = ease(Math.min(1, fly.t));
    camera.position.lerpVectors(fly.p0, fly.p1, k);
    controls.target.lerpVectors(fly.t0, fly.t1, k);
    if (fly.t >= 1) fly = null;
  }
  controls.update();
  cloudFade();
  if (frame % 2 === 0) updateHover();
  renderer.render(scene, camera);
  if (frame++ === 1) document.getElementById('loading').classList.add('hide');
  requestAnimationFrame(tick);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (presetFraming && (currentView === 'overview' || currentView === 'top')) setView(currentView, true);
});

/* 初始状态（hash） */
setView(HASH.get('view') && VIEWS[HASH.get('view')] ? HASH.get('view') : 'overview', true);
setDusk(HASH.has('dusk'));
if (HASH.has('auto') && !motionPreference.matches) controls.autoRotate = true;
if (GRAY) document.body.classList.add('gray');
updateButtons();
motionPreference.addEventListener('change', (event) => {
  if (!event.matches) return;
  playing = false;
  controls.autoRotate = false;
  if (fly) setView(currentView, true);
  updateButtons();
});
tick();

/* 测试钩子 */
window.__pg = {
  setView, setDusk,
  setPlaying: (v) => { playing = v; updateButtons(); },
  setAuto: (v) => { controls.autoRotate = v; updateButtons(); },
  setSimTime: (t) => { simT = t; },
  orbit: (azimuthDeg, polarDeg, dist, target) => {
    const tg = target ? v3(...target) : controls.target.clone();
    const az = THREE.MathUtils.degToRad(azimuthDeg), po = THREE.MathUtils.degToRad(polarDeg);
    camera.position.set(tg.x + dist * Math.sin(po) * Math.sin(az), tg.y + dist * Math.cos(po), tg.z + dist * Math.sin(po) * Math.cos(az));
    controls.target.copy(tg);
    fly = null;
    controls.update();
  },
  /* 以某设备的局部坐标为焦点、局部方位角取近景（走查穿模用） */
  look: (name, local, azDeg, polarDeg, dist) => {
    const o = interactives.find((i) => i.userData.info.name === name);
    o.updateWorldMatrix(true, false);
    const tg = o.localToWorld(v3(...local));
    const yaw = THREE.MathUtils.radToDeg(new THREE.Euler().setFromQuaternion(o.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y);
    window.__pg.orbit(azDeg + yaw, polarDeg, dist, tg.toArray());
    camera.near = 0.02; camera.updateProjectionMatrix();
  },
  scene,
  /* 穿模检查：大象所有网格顶点落在滑道截面实体/槽内的数量（滑道自身与滑行小孩除外） */
  slideClip: () => {
    const out = {};
    const W = 0.41, H = 0.28, SH = 0.05;
    elephant.updateWorldMatrix(true, true);
    const inv = elephant.matrixWorld.clone().invert();
    const V = new THREE.Vector3(), D = new THREE.Vector3();
    elephant.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      let p = o; while (p && p !== slideKid) p = p.parent; if (p) return;
      const pos = o.geometry.attributes.position;
      const m = inv.clone().multiply(o.matrixWorld);
      let n = 0, mx = -1, at = null;
      for (let i = 0; i < pos.count; i++) {
        V.fromBufferAttribute(pos, i).applyMatrix4(m);
        let best = null, bd = 1e9;
        for (const f of slideFrames) { const d = f.P.distanceToSquared(V); if (d < bd) { bd = d; best = f; } }
        D.subVectors(V, best.P);
        if (Math.abs(D.dot(best.T)) > 0.06) continue; // 超出滑道两端
        const l = D.dot(best.L), nn = D.dot(best.N);
        if (Math.abs(l) < W && nn > -SH && nn < H) { n++; if (nn > mx) { mx = nn; at = V.toArray().map((v) => +v.toFixed(2)); } }
      }
      if (n) { const key = (o.geometry.type || 'geo') + '@' + o.position.toArray().map((v) => v.toFixed(2)).join(','); out[key] = { n, maxN: +mx.toFixed(3), at }; }
    });
    return out;
  },
  project: (name) => {
    const o = interactives.find((i) => i.userData.info.name === name);
    if (!o) return null;
    const b = new THREE.Box3().setFromObject(o);
    const c = b.getCenter(v3(0, 0, 0)).project(camera);
    return { x: ((c.x + 1) / 2) * window.innerWidth, y: ((1 - c.y) / 2) * window.innerHeight };
  },
  state: () => ({
    view: currentView, playing, dusk, auto: controls.autoRotate, gray: GRAY, simT: +simT.toFixed(2),
    cam: camera.position.toArray().map((n) => +n.toFixed(2)),
    target: controls.target.toArray().map((n) => +n.toFixed(2)),
    tip: tip.classList.contains('show') ? tip.querySelector('b').textContent : null,
    meshes: (() => { let n = 0; scene.traverse((o) => o.isMesh && n++); return n; })(),
    calls: renderer.info.render.calls,
  }),
};
