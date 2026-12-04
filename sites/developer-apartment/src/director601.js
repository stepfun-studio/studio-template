// 601 导演：生活正在拍摄（方案 C · 舞台剧换景 · 灰模阶段 · 无声）
// 大幕拉开是一个片场：场记板"啪"一声 → 片场整体沉进台板、吊上天花 → 海边（落日、灯塔、三层浪）
// → 雪山（远峰、松树、纸雪）→ 城市夜景（天际线一格格亮起、路灯、一辆红车穿过）→ 大幕落下，幕后换回片场。
// 布景走法：fly 从天花降下、落位后摆两下；trap 从台板下升起、带一下过冲；侧翼片铰在侧墙上翻出来。
import * as T from 'three';
import { line } from './primitives.js';
import { R, V, clamp01, sm, ease, eOut, eIn, lerp, hash, syncClip, seal } from './director601-kit.js';
import { buildPros, footGlow, buildCurtain, curtainPose } from './director601-stage.js';
import { buildFilm, filmColliders } from './director601-film.js';
import { buildBeach, buildSnow, buildCity, buildWings, WING } from './director601-scenes.js';

// ——— 时间线（秒）———
const TL = { open: 1.0, clapOpen: 1.15, clapUp: 1.42, clapHit: 1.55, fall: 13.8, fallEnd: 14.5, camBack: 14.9, end: 16.0 };
// 每幕：进场 / 退场时刻（片场 15.2 在大幕后面升回来）
// 城市在大幕落完（14.5）时就开始撤、0.4 s 内撤完；片场 14.6 起升回，镜头 14.9 才开始后退（ease 起步慢），换景基本藏在幕后
const SCN = [{ in: -99, out: 3.4, back: 14.6 }, { in: 3.75, out: 7.0 }, { in: 7.35, out: 10.3 }, { in: 10.65, out: 14.45, fast: true }];
const IN = { st: 0.13, dur: 0.6 }, OUT = { st: 0.08, dur: 0.45 }, BACK = { st: 0.04, dur: 0.4 }, FAST = { span: 0.12, dur: 0.3 };
const CAR = { t0: 11.9, t1: 13.6, x0: 2.4, x1: -6.9, z: 0.5 };
// 聚光颜色：片场暖白 → 海边桃色 → 雪山淡蓝 → 城市夜蓝；换景时先暗一下
const SPOT_COL = ['#fff1dc', '#ffc9a3', '#d8e6ff', '#8fa3ff'].map((c) => new T.Color(c));
const SWAP = [[3.55, 3.85, 0, 1], [7.15, 7.45, 1, 2], [10.45, 10.75, 2, 3], [14.55, 14.85, 3, 0]];
const SPOT = { pos: V(R.cx, 3.05, 2.6), aim: V(R.cx, 0.6, -1.2), idle: 20, play: 45 };

const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
const backOut = (u) => { const c = 1.6, k = u - 1; return 1 + (c + 1) * k * k * k + c * k * k; };
const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)));

export const director = {
  done: store.get('apt-601') === '1', t: null, frozen: false, room: null, built: false, parts: null, now: 0, walk: false,
  build(p) {
    const P = (this.parts = {});
    buildPros(p);
    filmColliders(p);
    for (let z = -3.55; z < 3.0; z += 0.22) line(p, [[R.x0 + 0.05, 0.004, z], [R.x1 - 0.05, 0.004, z]], '#5e4838', 0.5);   // 台板缝
    const lv = new T.Group(); lv.userData.noBatch = lv.userData.noCollide = true; p.add(lv); P.lv = lv;
    const list = (P.list = []);
    buildFilm(lv, list, P); buildBeach(lv, list, P); buildSnow(lv, list, P); buildCity(lv, list, P);
    P.wings = buildWings(lv, P);
    P.foot = footGlow(lv);
    P.curtain = buildCurtain(lv);
    seal(lv, list);
    P.spot = new T.SpotLight('#fff1dc', 0, 0, 0.95, 0.6, 2); P.spot.castShadow = false;
    P.col = new T.Color(); P.tmp = new T.Color(); P.v = V(0, 0, 0);
    this.built = true;
  },
  // 聚光挂在场景根上、常驻（光源数量变化会让所有材质重编译），每帧按 601 的世界位置摆
  attach(room, scene) {
    if (!this.built) return;
    this.room = room;
    scene.add(this.parts.spot, this.parts.spot.target);
    this.pose(null);
  },
  play(delay = 0) { this.t = -delay; this.frozen = false; },
  freeze(t) { this.t = t; this.frozen = true; },
  reset(done) { this.t = null; this.frozen = false; this.done = done; if (done) store.set('apt-601', '1'); },
  finish() { if (this.t != null) this.reset(true); },
  get playing() { return this.t != null && !this.frozen; },
  update(dt, now, { active, solo, walk }) {
    if (!this.room) return;
    this.now = now;
    if (this.playing) {
      this.t += dt;
      if (this.t >= TL.fall && !this.done) { this.done = true; store.set('apt-601', '1'); }
      if (this.t >= TL.end) this.t = null;
    }
    this.walk = walk; this.solo = solo;
    if (!active) { this.parts.spot.intensity = 0; return; }
    this.pose(this.t);
  },
  // 镜头：开演后推到台口正前方（锁正面），落幕后退回原取景
  cam(aspect, mobile) {
    const t = this.t; if (t == null || t < 0) return null;
    const w = ease(sm(0, 0.9, t)) * (1 - ease(sm(TL.camBack, TL.end - 0.1, t)));
    if (w <= 0) return null;
    const half = mobile ? Math.max(2.1, 3.0 / aspect) : Math.max(1.95, 6.0 / aspect);
    return { w, target: V(R.cx, 1.62, 0.6), dir: V(0, 0.09, 1).normalize(), half };
  },
  // 点选：只认大幕（演出中不响应）
  pick(ray) {
    if (this.playing || this.walk) return null;
    return ray.intersectObject(this.parts.curtain.m, false)[0] ? 'curtain' : null;
  },
  pose(t) {
    const P = this.parts, room = this.room;
    const T0 = t == null ? -1 : t, run = T0 >= 0;
    syncClip(room);
    // —— 布景件 ——
    for (const pc of P.list) posePiece(pc, T0);
    for (const w of P.wings) {
      const S = SCN[w.scene], e = backOut(sm(S.in, S.in + 0.7, T0)) * (1 - eIn(sm(S.out, S.out + 0.45, T0)));
      w.g.rotation.y = lerp(Math.PI / 2, WING.open, e);
    }
    // —— 大幕 ——
    let lift = 0, bounce = 0;
    if (this.walk) lift = 1;
    else if (run) {
      lift = Math.min(ease(sm(0, TL.open, T0)), 1 - eIn(sm(TL.fall, TL.fallEnd, T0)));
      const a = T0 - TL.fallEnd; if (a > 0) bounce = 0.05 * Math.abs(Math.sin(a * 9)) * Math.exp(-a * 4.5);
    }
    curtainPose(P.curtain, lift, bounce);
    film(P, T0, run);
    beach(P, T0);
    snow(P, T0);
    city(P, T0);
    // —— 聚光 + 脚灯 ——
    const col = P.col.copy(SPOT_COL[0]); let dip = 0;
    if (run) {
      let cur = 0; for (const [a, b, from, to] of SWAP) { if (T0 >= b) cur = to; else if (T0 > a) { col.copy(SPOT_COL[from]).lerp(SPOT_COL[to], sm(a, b, T0)); cur = -1; dip = Math.max(dip, bump(T0, a - 0.15, b + 0.1)); break; } }
      if (cur >= 0) col.copy(SPOT_COL[cur]);
    }
    const flash = run && T0 > TL.clapHit ? 40 * Math.exp(-(T0 - TL.clapHit) * 6) : 0;
    const base = this.walk ? SPOT.idle : SPOT.idle + (SPOT.play - SPOT.idle) * lift;
    P.spot.intensity = this.solo === false ? 0 : base * (1 - 0.55 * dip) + flash;
    P.spot.color.copy(col);
    room.updateWorldMatrix(true, false);
    P.spot.position.copy(SPOT.pos).applyMatrix4(room.matrixWorld);
    P.spot.target.position.copy(SPOT.aim).applyMatrix4(room.matrixWorld); P.spot.target.updateMatrixWorld();
    P.foot.m.color.copy(col).multiplyScalar((0.6 + 0.4 * lift) * (1 - 0.4 * dip));
    // —— 监视器（约 20 fps；冻结帧每次都画）——
    const now = this.now;
    if (this.frozen || this.lastMon == null || Math.abs(now - this.lastMon) > 1 / 20 || (!run && this.monState !== 'idle')) {
      this.lastMon = now; this.monState = run ? 'run' : 'idle'; drawMon(P, run ? T0 : null);
    }
  },
};

// 布景件的进退场（按件在本幕里的前后次序错开）
function posePiece(pc, t) {
  const S = SCN[pc.scene];
  let a = S.in, out = S.out, spec = IN;
  if (S.back != null && t >= S.back) { a = S.back; out = 99; spec = BACK; }
  const a0 = a + pc.inRank * spec.st, land = a0 + spec.dur;
  const ui = a < -50 ? 1 : sm(a0, land, t);
  const o0 = out + (S.fast ? (pc.outRank / Math.max(1, pc.nScene - 1)) * FAST.span : pc.outRank * OUT.st);
  const uo = sm(o0, o0 + (S.fast ? FAST.dur : OUT.dur), t);
  const o = pc.o;
  o.visible = ui > 0 && uo < 1;
  if (!o.visible) return;
  o.position.copy(pc.pivot); o.rotation.set(0, 0, 0);
  if (pc.kind === 'fly') {
    o.position.y += pc.off * (1 - eOut(ui)) + pc.off * eIn(uo);
    // 落位后前后摆两下（先朝观众）；降落途中略微后仰
    const s = t - land;
    o.rotation.x = s > 0 && a > -50 ? -0.05 * pc.swing * Math.sin(s * 3.4) * Math.exp(-s * 1.7) : 0.03 * pc.swing * (1 - ui);
  } else {
    // 从台板下升起，最后一小段往上冒一下（腿和裙边都伸到台面以下 0.15，过冲 0.06 不露缝）
    o.position.y += -pc.down * (1 - eOut(ui)) + 0.06 * Math.sin(Math.PI * sm(0.55, 1, ui)) - pc.down * eIn(uo);
    o.rotation.y = pc.spin * (1 - eOut(ui));
  }
}

// ——— 第一幕：片场 ———
function film(P, t, run) {
  // 场记板：1.15 抬臂 → 1.42 停住 → 1.55 拍下 → 回弹一下
  let a = 0;
  if (run) {
    if (t < TL.clapUp) a = 0.55 * ease(sm(TL.clapOpen, TL.clapUp, t));
    else if (t < TL.clapHit) a = 0.55 * (1 - eIn(sm(TL.clapHit - 0.06, TL.clapHit, t)));
    else a = 0.09 * Math.sin(Math.PI * sm(TL.clapHit, 1.75, t));
  }
  P.clapArm.rotation.z = a;
  // 两盏灯 1.2 起亮，片场退场前熄
  const on = run ? sm(1.2, 1.5, t) * (1 - sm(3.3, 3.5, t)) : 0;
  P.lampFace.color.set('#5a5040').lerp(P.tmp.set('#fff3d4'), on);
  for (const c of P.cones) c.material.opacity = 0.11 * on;
  for (const s of P.spill) s.material.opacity = 0.38 * on;
  P.green.emissiveIntensity = 0.12 + 0.28 * on;
  // tally：开拍后亮、每秒闪一下
  const rec = run && t >= 1.6 && t < 3.4;
  P.tallyM.emissiveIntensity = rec ? (Math.floor(t * 2) % 2 ? 1.4 : 3.2) : 0;
}

// ——— 海边：太阳慢慢沉、船漂、灯塔扫、浪左右摇 ———
function beach(P, t) {
  const B = P.beach, s = t - SCN[1].in;
  if (t < SCN[1].in || t > SCN[1].out + 1) return;
  B.sun.position.y = -0.38 * ease(sm(4.6, 7.2, t));
  B.halo.material.opacity = 0.32 + 0.12 * Math.sin(s * 3);
  B.halo.scale.setScalar(1 + 0.04 * Math.sin(s * 2.2));
  B.boat.position.set(-0.9 + 0.55 * sm(4.2, 7.2, t), 0.72 + 0.025 * Math.sin(s * 3.1), -2.25);
  B.boat.rotation.z = 0.06 * Math.sin(s * 2.3);
  // 光束朝海面（-x）左右往复扫：a∈[-0.25,1.15]（向后最多偏 0.25 rad：末端中心 z≈-3.04，加锥口半径 0.32 ≈-3.36，不碰天幕 -3.62），扫向观众时灯头最亮
  const sw = Math.sin(s * 1.25), a = 0.45 + 0.7 * sw; B.beam.rotation.y = Math.PI + a;
  B.lampM.emissiveIntensity = 0.7 + 2.2 * Math.pow(Math.max(0, sw), 4);
  B.waves.forEach((pc, i) => { if (pc.o.visible) pc.o.position.x = pc.pivot.x + 0.13 * Math.sin(s * 1.35 + i * 2.1) * sm(0.6, 1.6, s - i * 0.13); });
}

// ——— 雪山：纸雪 ———
function snow(P, t) {
  const S = P.snow, s = t - SCN[2].in, on = t > SCN[2].in + 0.3 && t < SCN[2].out + 0.3;
  S.flakes.visible = on;
  if (!on) return;
  const d = S.dummy, n = S.flakes.count, W = R.x1 - R.x0 - 0.5;
  for (let i = 0; i < n; i++) {
    const delay = 0.3 + hash(i) * 1.6, sp = 0.45 + 0.35 * hash(i + 1), k = s - delay;
    if (k < 0) { d.position.set(0, 99, 0); d.scale.setScalar(0.001); }
    else {
      const y = R.h + 0.1 - ((k * sp) % 3.5);
      d.position.set(R.x0 + 0.25 + hash(i + 2) * W + 0.09 * Math.sin(k * 2 + i), y, -2.9 + hash(i + 3) * 3.8);
      d.rotation.set(k * (1 + hash(i + 4) * 2), k * (0.6 + hash(i + 5)), i);
      d.scale.setScalar(0.7 + 0.6 * hash(i + 6));
    }
    d.updateMatrix(); S.flakes.setMatrixAt(i, d.matrix);
  }
  S.flakes.instanceMatrix.needsUpdate = true;
}

// ——— 城市：窗户一格格亮起并零星闪烁、路灯光晕呼吸、红车穿过 ———
function city(P, t) {
  const C = P.city, s = t - SCN[3].in;
  const on = t >= SCN[3].in && t < SCN[3].out + 1;
  if (on) {
    const c = P.tmp;
    for (const w of C.wins) {
      for (let i = 0; i < w.n; i++) {
        const lit = s > 0.5 + hash(i * 0.37 + w.seed) * 1.8 && hash(i * 1.3 + w.seed + Math.floor((s + hash(i + w.seed) * 7) / 1.7)) > 0.16;
        c.copy(w.wc).multiplyScalar(lit ? 1 : 0.1); w.im.setColorAt(i, c);
      }
      w.im.instanceColor.needsUpdate = true;
    }
    C.halos.forEach((h, k) => h.scale.setScalar(1 + 0.06 * Math.sin(s * 2.2 + k * 1.7)));
  }
  const u = sm(CAR.t0, CAR.t1, t);
  C.car.visible = u > 0 && u < 1;
  if (C.car.visible) C.car.position.set(lerp(CAR.x0, CAR.x1, u), 0.006 * Math.abs(Math.sin(t * 22)), CAR.z);
}

// ——— 剪辑台显示器（摄影机背屏共用）———
function drawMon(P, t) {
  const c = P.monC, g = c.getContext('2d'), w = c.width, h = c.height;
  g.fillStyle = '#0f1417'; g.fillRect(0, 0, w, h);
  if (t == null || t < 1.1) {
    ['#c9c9c9', '#c9c23a', '#3ac2c2', '#3ac23a', '#c23ac2', '#c23a3a', '#3a3ac2'].forEach((col, i) => { g.fillStyle = col; g.globalAlpha = 0.55; g.fillRect(16 + i * 50.3, 16, 48, h - 74); });
    g.globalAlpha = 1; g.fillStyle = '#e7e2d4'; g.font = '600 20px ui-monospace,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('STANDBY · SCENE 06', w / 2, h - 30);
  } else {
    g.fillStyle = '#3f8a4a'; g.fillRect(18, 16, w - 36, h - 32);
    g.strokeStyle = '#f2f2ea'; g.lineWidth = 2;
    for (const [x, y, dx, dy] of [[30, 28, 1, 1], [w - 30, 28, -1, 1], [30, h - 28, 1, -1], [w - 30, h - 28, -1, -1]]) { g.beginPath(); g.moveTo(x + dx * 22, y); g.lineTo(x, y); g.lineTo(x, y + dy * 22); g.stroke(); }
    g.beginPath(); g.moveTo(w / 2 - 12, h / 2); g.lineTo(w / 2 + 12, h / 2); g.moveTo(w / 2, h / 2 - 12); g.lineTo(w / 2, h / 2 + 12); g.stroke();
    const rec = t >= 1.6;
    if (rec && Math.floor(t * 2) % 2 === 0) { g.fillStyle = '#ff2a2a'; g.beginPath(); g.arc(46, 46, 8, 0, 7); g.fill(); }
    g.fillStyle = '#f2f2ea'; g.font = '700 18px ui-monospace,monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(rec ? 'REC' : 'READY', 60, 47);
    const k = Math.max(0, t - TL.clapHit), ss = Math.floor(k), ff = Math.floor((k % 1) * 24);
    g.textAlign = 'right'; g.fillText(`00:00:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`, w - 40, 47);
    g.font = '600 14px ui-monospace,monospace'; g.fillText('SC 06 · TK 01', w - 40, h - 40);
  }
  P.monT.needsUpdate = true;
}
export { TL as TL601, clamp01 };
