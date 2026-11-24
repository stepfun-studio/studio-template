// 第一人称：在单个房间里 WASD 移动、拖动环顾、碰撞家具与墙体。
// 碰撞体在合批之前从家具网格里提取（合批后单件家具的包围盒就丢了）。
import * as T from 'three';
import { ROOM, BAYS, WIN, DOOR } from './layout.js';
import { C, box, material } from './primitives.js';
import { railing } from './railing.js';

export const EYE = 1.55;          // 视线高度（房间净高 3.2）
const RADIUS = 0.28;              // 人体半径
const SKIP_GEOMETRY = new Set(['PlaneGeometry', 'CircleGeometry', 'EdgesGeometry']);

// 房间局部坐标下的家具占地矩形 [x0, z0, x1, z1]
export function extractColliders(room) {
  room.updateWorldMatrix(true, true);
  const inv = room.matrixWorld.clone().invert(), m = new T.Matrix4(), b = new T.Box3(), out = [];
  room.traverse((o) => {
    if (!o.isMesh || SKIP_GEOMETRY.has(o.geometry.type) || o.geometry.isLineSegmentsGeometry) return;
    for (let q = o; q && q !== room; q = q.parent) if (q.userData.noCollide || q.userData.noPick) return;   // 301 的连线、灯臂、标注
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    b.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    if (b.max.y < 0.12 || b.min.y > 1.7) return;                      // 地毯、网格线、头顶以上
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
    if (w > 6 || d > 6) return;                                       // 墙体由边界处理
    if (w < 0.02 && d < 0.02) return;
    out.push([b.min.x, b.min.z, b.max.x, b.max.z, b.min.y, b.max.y]);   // 后两项：高度范围（401 跳跃用）
  });
  return out;
}

// 走进房间后才出现的"内壳"：正立面内侧（带窗洞）+ 天花。不投影，不影响剖面光照。
export function buildInteriorShell(color, arch = false) {
  const g = new T.Group(), z = ROOM.z1 - 0.06, h = ROOM.wallH, wall = material(C.trim);
  // 底层是拱窗（与外立面同一轮廓），其余楼层是矩形落地窗
  const winW = arch ? WIN.archW : WIN.w, sill = arch ? 0.4 : WIN.sill, head = arch ? WIN.archTop : WIN.head;
  const spring = arch ? head - winW / 2 : head;
  const xs = BAYS.front.filter((x) => x + winW / 2 < ROOM.partitionX);
  // 玻璃几乎全透：窗外是 vista.js 的街景；留一点点冷色反光，读得出"隔着一层玻璃"
  const glassM = new T.MeshBasicMaterial({ color: new T.Color(color).lerp(new T.Color('#eef4f4'), 0.8), transparent: true, opacity: 0.07, depthWrite: false });
  let last = ROOM.x0;
  for (const x of xs) {
    const l = x - winW / 2;
    box(g, (last + l) / 2, h / 2, z, l - last, h, 0.12, wall);
    box(g, x, sill / 2, z, winW, sill, 0.12, wall);
    if (arch) {
      // 拱肩：矩形减半圆
      const s = new T.Shape(); s.moveTo(-winW / 2, 0); s.absarc(0, 0, winW / 2, Math.PI, 0, true); s.lineTo(winW / 2, h - spring); s.lineTo(-winW / 2, h - spring); s.lineTo(-winW / 2, 0);
      const sp = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 18 }), wall);
      sp.position.set(x, spring, z - 0.06); g.add(sp);
    } else box(g, x, (head + h) / 2, z, winW, h - head, 0.12, wall);
    // 窗外是一层带房间色调的柔光，窗框沿用立面语言
    const gs = new T.Shape(); gs.moveTo(-winW / 2, sill); gs.lineTo(winW / 2, sill); gs.lineTo(winW / 2, spring);
    if (arch) gs.absarc(0, spring, winW / 2, 0, Math.PI, false); else gs.lineTo(-winW / 2, head);
    gs.lineTo(-winW / 2, sill);
    const glass = new T.Mesh(new T.ShapeGeometry(gs, 18), glassM);
    glass.position.set(x, 0, z + 0.05); glass.rotation.y = Math.PI; g.add(glass);
    box(g, x, (sill + spring) / 2, z - 0.07, 0.06, spring - sill, 0.05, C.iron);
    for (const dy of arch ? [-1, 0, 1, 2] : [-1, 0, 1]) box(g, x, (sill + spring) / 2 + dy * (spring - sill) / 4, z - 0.07, winW, 0.04, 0.05, C.iron);
    // 楼上的落地窗外有一道铁艺栏杆（garde-corps），底层拱窗没有
    if (!arch) { const r = railing(winW + 0.1, 0.8); r.position.set(x, sill - 0.02, z + 0.16); g.add(r); }
    last = x + winW / 2;
  }
  box(g, (last + ROOM.x1) / 2, h / 2, z, ROOM.x1 - last, h, 0.12, wall);
  // 隔墙门洞后面是楼梯间（漫游时整栋楼外壳隐藏）：门洞背后补一块略暗的墙，像一条走廊的阴影，不会透出天空
  const hall = material('#cfc6b6', { emissive: '#8a8070', emissiveIntensity: 0.25 });
  box(g, ROOM.partitionX + 0.14, h / 2, (DOOR.z - DOOR.w / 2 + ROOM.z1) / 2, 0.04, h, ROOM.z1 - (DOOR.z - DOOR.w / 2) + 0.1, hall);
  g.userData.win = { xs, z, winW, sill, head: arch ? head : WIN.head, arch };
  // 天花朝下，只吃到半球光偏绿的地面色；补一层暖色自发光，读作被地面反光照亮的石膏
  const ceil = box(g, ROOM.cx, h + 0.06, 0, ROOM.w, 0.12, ROOM.d, material(C.trim, { emissive: '#e9dcc4', emissiveIntensity: 0.42 }));
  // 石膏线
  box(g, ROOM.cx, h - 0.05, ROOM.z0 + 0.25, ROOM.w - 0.4, 0.1, 0.1, C.white);
  box(g, ROOM.x0 + 0.25, h - 0.05, 0, 0.1, 0.1, ROOM.d - 0.4, C.white);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  ceil.receiveShadow = false;
  return g;
}

export function createWalker(camera, dom) {
  const foot = new T.Vector3(), keys = new Set(), euler = new T.Euler(0, 0, 0, 'YXZ');
  let yaw = 0, pitch = 0, enabled = false, drag = null, colliders = [];
  // 可走范围（房间局部坐标，人体中心）：默认是普通楼层；顶楼进入时由 main 换成阁楼的范围
  const ROOM_AREA = { x0: ROOM.x0 + 0.22 + RADIUS, x1: ROOM.partitionX - 0.11 - RADIUS, z0: ROOM.z0 + 0.21 + RADIUS, z1: ROOM.z1 - 0.12 - RADIUS };
  const bounds = { ...ROOM_AREA };
  // 触屏摇杆：x 右、y 前，模长 0–1（推得越远走得越快）
  const stick = { x: 0, y: 0 };
  const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
  // 401：重力与跳跃。phys = { solids() → [[x0,y0,z0,x1,y1,z1,ref]], onHead(ref) }；家具碰撞体也按高度参与（可以跳上桌面）
  let phys = null, vy = 0, grounded = true, jumpQ = false;
  const HEIGHT = 1.75, STEP = 0.2, JUMP = 5.4, GRAV = 15, CEIL = ROOM.wallH - 0.05;
  addEventListener('keydown', (e) => {
    if (enabled && phys && e.code === 'Space') { jumpQ = true; e.preventDefault(); return; }
    if (enabled && MOVE.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  dom.addEventListener('pointerdown', (e) => { if (enabled) { drag = [e.clientX, e.clientY]; dom.setPointerCapture(e.pointerId); } });
  dom.addEventListener('pointermove', (e) => {
    if (!enabled || !drag) return;
    const k = e.pointerType === 'touch' ? 0.006 : 0.0034;
    yaw += (e.clientX - drag[0]) * k; pitch = T.MathUtils.clamp(pitch + (e.clientY - drag[1]) * k, -1.2, 1.2);
    drag = [e.clientX, e.clientY];
  });
  dom.addEventListener('pointerup', () => (drag = null));
  dom.addEventListener('pointercancel', () => (drag = null));

  const near = (x, z, a, b, c, d, r = RADIUS) => x > a - r && x < c + r && z > b - r && z < d + r;
  // 有物理时：只挡住与身体高度重叠的体块（脚下 STEP 以内的自动迈上去）
  const solids = () => phys ? [...colliders.map((c) => [c[0], c[4] ?? 0, c[1], c[2], c[5] ?? 9, c[3], null]), ...phys.solids()] : null;
  const hit = (x, z) => {
    if (!phys) return colliders.some(([a, b, c, d]) => near(x, z, a, b, c, d));
    return solids().some(([a, y0, b, c, y1, d]) => y1 > foot.y + STEP && y0 < foot.y + HEIGHT && near(x, z, a, b, c, d));
  };
  function vertical(dt) {
    if (jumpQ && grounded) { vy = JUMP; grounded = false; }
    jumpQ = false;
    vy -= GRAV * dt;
    let ny = foot.y + vy * dt;
    const S = solids(), r = RADIUS * 0.75;
    if (vy <= 0) {
      let top = 0;
      for (const [a, , b, c, y1, d] of S) if (y1 <= foot.y + STEP + 1e-4 && y1 > top && near(foot.x, foot.z, a, b, c, d, r)) top = y1;
      if (ny <= top) { ny = top; vy = 0; grounded = true; } else grounded = false;
    } else {
      grounded = false;
      for (const [a, y0, b, c, , d, ref] of S) {
        if (y0 >= foot.y + HEIGHT - 1e-3 && y0 <= ny + HEIGHT && near(foot.x, foot.z, a, b, c, d, r)) { ny = y0 - HEIGHT; vy = 0; phys.onHead?.(ref); break; }
      }
      if (ny + HEIGHT > CEIL) { ny = CEIL - HEIGHT; vy = 0; }
    }
    foot.y = ny;
  }
  function collide(nx, nz) {
    nx = T.MathUtils.clamp(nx, bounds.x0, bounds.x1); nz = T.MathUtils.clamp(nz, bounds.z0, bounds.z1);
    // 逐轴尝试：贴着家具滑动，而不是卡住
    if (!hit(nx, nz)) return [nx, nz];
    if (!hit(nx, foot.z)) return [nx, foot.z];
    if (!hit(foot.x, nz)) return [foot.x, nz];
    return [foot.x, foot.z];
  }
  // 离首选点最近的空地
  function freeSpot(x, z) {
    for (let r = 0; r < 4; r += 0.2) for (let a = 0; a < 6.28; a += 0.4) {
      const px = T.MathUtils.clamp(x + Math.cos(a) * r, bounds.x0, bounds.x1), pz = T.MathUtils.clamp(z + Math.sin(a) * r, bounds.z0, bounds.z1);
      if (!hit(px, pz)) return [px, pz];
    }
    return [x, z];
  }
  const apply = () => { camera.position.set(foot.x, foot.y + EYE, foot.z); euler.set(-pitch, -yaw, 0); camera.quaternion.setFromEuler(euler); };
  return {
    get enabled() { return enabled; },
    setEnabled(v) { enabled = v; keys.clear(); drag = null; jumpQ = false; stick.x = stick.y = 0; },
    setArea(b) { Object.assign(bounds, b || ROOM_AREA); },
    setStick(x, y) { stick.x = x; stick.y = y; },
    freeSpot, hit, RADIUS,
    setPhysics(p) { phys = p; foot.y = 0; vy = 0; grounded = true; jumpQ = false; },
    jump() { if (phys) jumpQ = true; },
    bounce(v) { vy = v; grounded = false; },
    nudge(dx, dz) { [foot.x, foot.z] = collide(foot.x + dx, foot.z + dz); },
    setColliders(c) { colliders = c; },
    // 进入时的站位：窗边一侧、面朝房间深处。
    // 在窗边带上采样，挑"正前方视野最开阔"的空地，避免一进门就贴着桌椅/三脚架。
    entryPose(prefer = [ROOM.cx, ROOM.z1 - 1.7]) {
      const inside = (x, z) => colliders.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
      const clearance = (x, z) => {
        let m = Infinity;
        for (const a of [-0.3, 0, 0.3]) {
          let s = 0;
          while (s < 5 && !inside(x + Math.sin(a) * s, z - Math.cos(a) * s)) s += 0.1;
          m = Math.min(m, s);
        }
        return m;
      };
      let best = null;
      for (let z = bounds.z1 - 0.9; z >= ROOM.z1 - 2.3; z -= 0.3)
        for (let x = bounds.x0 + 0.6; x <= bounds.x1 - 0.6; x += 0.3) {
          if (hit(x, z)) continue;
          const score = clearance(x, z) - 0.35 * Math.abs(x - prefer[0]) - 0.4 * Math.abs(z - prefer[1]);
          if (!best || score > best.score) best = { x, z, score };
        }
      const [x, z] = best ? [best.x, best.z] : freeSpot(...prefer);
      // 视线略微偏向房间中轴，让房间主体落在画面中
      return { eye: new T.Vector3(x, EYE, z), look: new T.Vector3(T.MathUtils.lerp(x, ROOM.cx, 0.35), EYE - 0.25, ROOM.z0) };
    },
    place(eye, look) {
      foot.set(eye.x, 0, eye.z);
      const d = look.clone().sub(eye);
      yaw = Math.atan2(d.x, -d.z); pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z));
      apply();
    },
    get pose() { return { x: foot.x, y: foot.y, z: foot.z, vy, grounded, yaw, pitch }; },
    setLook(y, p) { yaw = y; pitch = p; apply(); },
    update(dt) {
      if (!enabled) return;
      const f = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)), r = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), mv = new T.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp')) mv.add(f);
      if (keys.has('KeyS') || keys.has('ArrowDown')) mv.sub(f);
      if (keys.has('KeyD') || keys.has('ArrowRight')) mv.add(r);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mv.sub(r);
      let k = 1;
      if (!mv.lengthSq() && (stick.x || stick.y)) { mv.addScaledVector(f, stick.y).addScaledVector(r, stick.x); k = Math.min(1, Math.hypot(stick.x, stick.y)); k = Math.min(1, k * k * 1.25); }
      if (mv.lengthSq()) {
        const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.4 : 1.8) * k * Math.min(dt, 0.05);
        mv.normalize().multiplyScalar(sp);
        [foot.x, foot.z] = collide(foot.x + mv.x, foot.z + mv.z);
      }
      if (phys) vertical(Math.min(dt, 0.05));
      apply();
    },
    // 供自动化测试：模拟按住某键 ms 毫秒
    press(code, ms) { keys.add(code); setTimeout(() => keys.delete(code), ms); },
  };
}
