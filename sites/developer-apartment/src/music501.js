// 501 音乐制作人：声波长成世界（方案 A · 灰模阶段 · 无声）
// 共创时刻：打击垫敲出"咚、哒、咚咚、哒"，每一下一圈声波扫过房间，前四圈各点亮一层（地面网格 → 霓虹边线 → 吸音棉 → 落日）
// → 贝斯进来：地面网格隆起成跳动的波形山脉，朝窗外的太阳滚过去
// → 和弦进来：吸音棉变成频谱柱
// → 旋律进来：太阳一圈圈放出光环
// → 爆点：三面墙沿频谱轮廓裂成上百根柱子，随节拍起伏，整间房变成频谱仪
// → 落回原位，只剩地面网格慢慢呼吸（"会呼吸的频率"）。
// 节拍全部是视觉的：没有任何声音（用户要求）。
import * as T from 'three';
import { box, cylinder, sphere, torus, rod } from './primitives.js';

// ——— 尺寸（米，房间局部坐标）———
// 房间内皮 x -7.69…3.19 · z -3.69…3.9（前沿开口）· 墙高 3.2 · 右隔墙门洞 z 1.4…3.6
// 书桌 2.6×0.85（真实 1.6–1.8，放大当舞台）· 桌面高 0.76 · 监听音箱 0.3×0.45×0.32（真实 5″ 约 0.18×0.29×0.23，放大约 1.4×）
// 吸音棉 0.46×0.46×0.06（真实 50×50×5 cm）· 打击垫 0.09（真实 MPC 垫约 3.5 cm，放大才看得见）
const R = { x0: -7.69, x1: 3.19, zb: -3.69, zf: 3.9, h: 3.2, doorZ: 1.4 };
const DESK = { x: -3.4, z: -3.0, w: 2.6, d: 0.85, top: 0.76 };
const PAD = { x: -2.55, z: -2.82, n: 4, s: 0.09, gap: 0.105 };
const KEYS = { x: -3.75, z: -2.78, n: 29, w: 0.034 };
const WIN = { x: 0.9, w: 2.4, y0: 0.95, y1: 2.65, horizon: 1.45 };
const SUN = { x: WIN.x, y: 1.62, r: 0.62 };
const FOAM = { cols: 6, rows: 4, z0: -3.0, y0: 1.05, step: 0.5, size: 0.46, depth: 0.06 };
const ORIGIN = new T.Vector3(PAD.x, 0.82, PAD.z);   // 声波从打击垫出发

const COL = { pink: '#ff5fa2', cyan: '#5ff0ff', violet: '#b07cff', gold: '#ffd36e', white: '#fff1f8', wall: '#2e213d', dark: '#1a1424', foam: '#3b2c4d' };

// ——— 时间线（秒）· 120 BPM，一拍 0.5 s，一小节 2 s ———
const TL = { b0: 0.5, bass: 2.5, chords: 4.5, lead: 6.5, drop: 8.5, out: 11.7, outEnd: 12.8, end: 13.4, pre: 0.7 };
const BAR = 2;
const KIT = [[0, 'k'], [0.5, 's'], [1.0, 'k'], [1.25, 'k'], [1.5, 's']];   // 咚、哒、咚咚、哒
const LEAD = [[0, 9], [0.375, 11], [0.75, 13], [1.0, 12], [1.5, 16], [1.75, 14]];   // [拍内时间, 白键序号]
const LAYER_AT = [0.5, 1.0, 1.5, 1.75];   // 前四下：网格 / 边线 / 吸音棉 / 落日
const WAVE = { speed: 9, life: 1.5 };
const DONE_LV = { grid: 0.75, trim: 0.7, foam: 0.25, sun: 0.85 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, t) => clamp01((t - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const V = (x, y, z) => new T.Vector3(x, y, z);
const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
const glow = (c, o = {}) => new T.MeshBasicMaterial({ color: c, toneMapped: false, ...o });
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// 动态画布的超采样倍率：仍按原坐标作画，近景放大时线条/小字不糊
const HI = 3;
function ctex(c) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

// ——— 事件表（由时间线一次性算好：冻结在任意一刻都一致）———
function events() {
  const drums = [], bass = [], chords = [], lead = [];
  for (let b = 0; b < 6; b++) {
    const t0 = TL.b0 + b * BAR;
    for (const [dt, k] of KIT) { const t = t0 + dt; if (t < TL.out) drums.push({ t, k, s: t === TL.drop ? 2 : k === 'k' ? 1 : 0.8 }); }
    if (t0 >= TL.bass) for (let i = 0; i < 8; i++) { const t = t0 + i * 0.25; if (t < TL.out) bass.push({ t, key: [0, 0, 4, 0, 2, 2, 5, 3][i] }); }
    if (t0 >= TL.chords) for (let i = 0; i < 4; i++) { const t = t0 + i * 0.5; if (t < TL.out) chords.push({ t, chord: (b - 2) % 4 }); }
    if (t0 >= TL.lead) for (const [dt, key] of LEAD) { const t = t0 + dt; if (t < TL.out) lead.push({ t, key: key + ((b % 2) ? 2 : 0) }); }
  }
  drums.push({ t: TL.out - 0.2, k: 'c', s: 1.6 });   // 收尾的镲：最后一圈大声波
  return { drums, bass, chords, lead };
}
// 事件包络：最近几次触发的指数衰减之和
function env(list, t, decay) { let v = 0; for (const e of list) { const a = t - e.t; if (a >= 0 && a < 1.2) v += Math.exp(-a * decay); } return Math.min(1.5, v); }

// ——— 着色器：声波扫过地面与墙面（球壳与表面的交线）———
const surfVert = `uniform vec3 uRoom;varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz-uRoom;gl_Position=projectionMatrix*viewMatrix*w;}`;
const waveSum = `uniform vec4 uWO[8];uniform vec4 uWC[8];
vec3 waves(vec3 p){vec3 c=vec3(0.);for(int k=0;k<8;k++){float L=length(p-uWO[k].xyz),r=uWO[k].w,d=abs(L-r);c+=uWC[k].rgb*uWC[k].a*(exp(-d*d*22.)+.1*step(L,r)*exp(-max(r-L,0.)*1.4));}return c;}`;
const surfFrag = `varying vec3 vP;${waveSum}void main(){gl_FragColor=vec4(waves(vP),1.);}`;
const gridFrag = `varying vec3 vP;uniform float uLit,uReveal,uDim;uniform vec3 uPad,uLo,uHi;${waveSum}
void main(){float r=length(vP.xz-uPad.xz);float on=uLit*smoothstep(uReveal+.35,uReveal-.35,r);
vec3 neon=mix(uLo,uHi,smoothstep(.02,.85,vP.y));vec3 c=mix(vec3(.42,.38,.5)*uDim,neon*(.35+.65*uLit),on);
gl_FragColor=vec4(c+waves(vP)*.8,1.);}`;

// ================= 模块 =================
export const music = {
  done: store.get('apt-501') === '1', t: null, frozen: false, pre: false, room: null, built: false, parts: null, now: 0, live: null,
  build(p) {
    const P = (this.parts = {});
    P.ev = events();
    furniture(p);
    // 会动的一切：不合批、不进碰撞体
    const lv = new T.Group(); lv.userData.noBatch = lv.userData.noCollide = true; p.add(lv); P.lv = lv;
    // 共享的声波 uniforms
    const U = (P.U = {
      uRoom: { value: V(0, 0, 0) }, uWO: { value: Array.from({ length: 8 }, () => new T.Vector4(0, -99, 0, 0)) }, uWC: { value: Array.from({ length: 8 }, () => new T.Vector4()) },
    });
    // 声波面：地面 + 三面墙内侧（略离开表面，叠加混合）
    const surf = new T.ShaderMaterial({ vertexShader: surfVert, fragmentShader: surfFrag, uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
    const plane = (w, h, x, y, z, rx, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), surf); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.raycast = () => {}; m.renderOrder = 3; lv.add(m); return m; };
    plane(R.x1 - R.x0, R.zf - R.zb, (R.x0 + R.x1) / 2, 0.006, (R.zb + R.zf) / 2, -Math.PI / 2, 0);
    plane(R.x1 - R.x0, R.h, (R.x0 + R.x1) / 2, R.h / 2, R.zb + 0.006, 0, 0);
    plane(R.zf - R.zb, R.h, R.x0 + 0.006, R.h / 2, (R.zb + R.zf) / 2, 0, Math.PI / 2);
    plane(R.doorZ - R.zb, R.h, R.x1 - 0.006, R.h / 2, (R.zb + R.doorZ) / 2, 0, -Math.PI / 2);
    // 地面网格（贝斯把它顶成山）
    P.grid = gridMesh(lv, U);
    // 霓虹边线（第二层）：墙脚与墙顶
    const trimM = glow(COL.pink, { transparent: true, opacity: 0 }); P.trimM = trimM;
    const trim = (x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), trimM); m.position.set(x, y, z); m.raycast = () => {}; lv.add(m); };
    for (const y of [0.03, R.h - 0.02]) {
      trim((R.x0 + R.x1) / 2, y, R.zb + 0.02, R.x1 - R.x0, 0.03, 0.03);
      trim(R.x0 + 0.02, y, (R.zb + R.zf) / 2, 0.03, 0.03, R.zf - R.zb);
      trim(R.x1 - 0.02, y, (R.zb + R.doorZ) / 2, 0.03, 0.03, R.doorZ - R.zb);
    }
    // 吸音棉（第三层；和弦进来后变成频谱柱）
    P.foam = [];
    for (let c = 0; c < FOAM.cols; c++) for (let r = 0; r < FOAM.rows; r++) {
      const m = new T.Mesh(new T.BoxGeometry(FOAM.depth, FOAM.size, FOAM.size), new T.MeshStandardMaterial({ color: COL.foam, roughness: 0.95, emissive: COL.cyan, emissiveIntensity: 0 }));
      m.position.set(R.x0 + FOAM.depth / 2, FOAM.y0 + r * FOAM.step, FOAM.z0 + c * FOAM.step); m.castShadow = m.receiveShadow = true; lv.add(m);
      m.userData.foam = { c, r }; P.foam.push(m);
    }
    // 窗：天空 / 落日 / 地平线下的网格
    P.sky = new T.Mesh(new T.PlaneGeometry(WIN.w, WIN.y1 - WIN.y0), new T.MeshBasicMaterial({ map: skyTex(), toneMapped: false, color: '#555' }));
    P.sky.position.set(WIN.x, (WIN.y0 + WIN.y1) / 2, R.zb + 0.012); lv.add(P.sky);
    P.sun = new T.Mesh(new T.CircleGeometry(SUN.r, 48), new T.MeshBasicMaterial({ map: sunTex(), transparent: true, toneMapped: false, color: '#555' }));
    P.sun.position.set(SUN.x, SUN.y, R.zb + 0.016); P.sun.userData.sun = true; lv.add(P.sun);
    P.groundC = canvas(256 * HI, 54 * HI); P.groundT = ctex(P.groundC);
    P.ground = new T.Mesh(new T.PlaneGeometry(WIN.w, WIN.horizon - WIN.y0), new T.MeshBasicMaterial({ map: P.groundT, toneMapped: false }));
    P.ground.position.set(WIN.x, (WIN.y0 + WIN.horizon) / 2, R.zb + 0.02); lv.add(P.ground);
    // 太阳光环（旋律）
    P.rings = Array.from({ length: 12 }, () => { const m = new T.Mesh(new T.TorusGeometry(1, 0.014, 4, 64), glow(COL.gold, { transparent: true, opacity: 0, depthWrite: false })); m.position.set(SUN.x, SUN.y, R.zb + 0.03); m.visible = false; m.raycast = () => {}; lv.add(m); return m; });
    // 打击垫 4×4（可点）
    P.pads = [];
    for (let j = 0; j < PAD.n; j++) for (let i = 0; i < PAD.n; i++) {
      const base = (i + j) % 3 === 0 ? COL.cyan : COL.pink;
      const m = new T.Mesh(new T.BoxGeometry(PAD.s, 0.025, PAD.s), glow(COL.dark));
      m.position.set(PAD.x + (i - 1.5) * PAD.gap, DESK.top + 0.105, PAD.z + (j - 1.5) * PAD.gap); lv.add(m);
      m.userData.pad = { i: P.pads.length, base: new T.Color(base) }; P.pads.push(m);
    }
    // 白键（可点；旋律与贝斯会点亮对应的键）
    P.keys = [];
    for (let i = 0; i < KEYS.n; i++) {
      const m = new T.Mesh(new T.BoxGeometry(KEYS.w * 0.9, 0.03, 0.2), new T.MeshStandardMaterial({ color: '#d9d2db', roughness: 0.5, emissive: COL.violet, emissiveIntensity: 0 }));
      m.position.set(KEYS.x + (i - (KEYS.n - 1) / 2) * KEYS.w, DESK.top + 0.1, KEYS.z + 0.04); lv.add(m);
      m.userData.key = { i }; P.keys.push(m);
    }
    // 音箱振膜（随底鼓鼓起来）
    P.cones = [];
    for (const x of [-5.15, -1.65]) {
      const w = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.04, 24), new T.MeshStandardMaterial({ color: '#141019', roughness: 0.6, emissive: COL.pink, emissiveIntensity: 0 }));
      w.rotation.x = Math.PI / 2; w.position.set(x, 1.12, -2.83); lv.add(w); P.cones.push(w);
    }
    // 编曲屏
    P.dawC = canvas(320 * HI, 180 * HI); P.dawT = ctex(P.dawC);
    const daw = new T.Mesh(new T.PlaneGeometry(1.14, 0.64), new T.MeshBasicMaterial({ map: P.dawT, toneMapped: false }));
    daw.position.set(-3.6, 1.27, -3.235); lv.add(daw);
    // 爆点：三面墙裂成的频谱柱
    P.bars = wallBars(lv);
    P.pickables = [...P.pads, ...P.keys, P.sun, ...P.foam];
    this.built = true;
  },
  attach(room) { if (!this.built) return; this.room = room; this.pose(null); },
  play(delay = 0) { this.pre = this.done && this.t == null; this.t = this.pre ? -TL.pre : -delay; this.frozen = false; },
  freeze(t) { this.t = t; this.frozen = true; this.pre = false; },
  reset(done) { this.t = null; this.frozen = false; this.pre = false; this.done = done; if (done) store.set('apt-501', '1'); },
  finish() { if (this.t != null) this.reset(true); },
  get playing() { return this.t != null && !this.frozen; },
  update(dt, now, { active, solo }) {
    if (!this.room) return;
    this.now = now;
    if (this.playing) {
      this.t += dt;
      if (this.t >= TL.drop && !this.done) { this.done = true; store.set('apt-501', '1'); }
      if (this.t >= TL.end) { this.t = null; this.pre = false; }
    }
    if (!active) return;
    this.solo = solo;
    this.pose(this.t);
  },
  // 由时间算出整间房的状态。t = null：待机 / 完成态
  pose(t) {
    const P = this.parts, now = this.now;
    const running = t != null && t >= 0;
    const T0 = running ? t : -1;
    // 完成态的分量：完成后的待机 = 1；重播前 0.7 s 从 1 退到 0；时间线末尾从 0 升回 1
    const dn = t == null ? (this.done ? 1 : 0) : t < 0 ? (this.pre ? ease(clamp01(-t / TL.pre)) : 0) : ease(sm(TL.out, TL.outEnd, t));
    const { drums, bass, chords, lead } = P.ev;
    const tail = running ? 1 - ease(sm(TL.out, TL.outEnd, T0)) : 0;   // 时间线上的"演奏中"分量
    // —— 四层：前四下声波各点亮一层 ——
    const layer = (k) => running ? sm(LAYER_AT[k] + 0.15, LAYER_AT[k] + 0.6, T0) : 0;
    const lv = (k, key) => Math.max(layer(k) * (tail + (1 - tail) * DONE_LV[key]), dn * DONE_LV[key]);
    const gridLit = lv(0, 'grid'), trim = lv(1, 'trim'), foamLit = lv(2, 'foam'), sunLit = lv(3, 'sun');
    const kick = running ? env(drums.filter((e) => e.k !== 's'), T0, 7) : 0;
    const snare = running ? env(drums.filter((e) => e.k === 's'), T0, 9) : 0;
    const bassE = running ? env(bass, T0, 6) : 0;
    const leadE = running ? env(lead, T0, 5) : 0;
    const climax = running ? sm(TL.drop, TL.drop + 0.1, T0) * tail : 0;
    // —— 声波（时间线 + 点选留下的）——
    const W = [];
    if (running) for (const e of drums) { const a = T0 - e.t; if (a >= 0 && a < WAVE.life) W.push({ o: ORIGIN, r: a * WAVE.speed * (e.s > 1.5 ? 1.3 : 1), c: e.k === 's' ? COL.cyan : e.k === 'c' ? COL.white : COL.pink, s: e.s * (1 - a / WAVE.life) }); }
    if (this.live) for (const e of this.live.waves) { const a = now - e.t; if (a >= 0 && a < WAVE.life) W.push({ o: e.o, r: a * WAVE.speed, c: e.c, s: 0.9 * (1 - a / WAVE.life) }); }
    W.sort((a, b) => b.s - a.s);
    const U = P.U, tc = new T.Color();
    for (let k = 0; k < 8; k++) {
      const w = W[k];
      if (!w) { U.uWO.value[k].set(0, -99, 0, 0); U.uWC.value[k].set(0, 0, 0, 0); continue; }
      tc.set(w.c); U.uWO.value[k].set(w.o.x, w.o.y, w.o.z, w.r); U.uWC.value[k].set(tc.r, tc.g, tc.b, w.s);
    }
    if (this.room) { this.room.updateWorldMatrix(true, false); U.uRoom.value.setFromMatrixPosition(this.room.matrixWorld); }
    // —— 地面网格：第一圈声波扫到哪里亮到哪里；贝斯进来后隆起成山 ——
    const g = P.grid, gu = g.material.uniforms;
    gu.uLit.value = gridLit;
    gu.uReveal.value = running && T0 < LAYER_AT[0] + 2 && dn < 0.01 ? Math.max(0, (T0 - LAYER_AT[0]) * WAVE.speed) : 99;
    const bassA = running ? ease(sm(TL.bass, TL.bass + 0.6, T0)) * tail : 0;
    const amp = bassA * (0.55 + 0.35 * Math.min(1, bassE) + 0.25 * climax) + dn * 0.07 * (0.6 + 0.4 * Math.sin(now * 1.3));
    heights(g, amp, running ? T0 : now * 0.35);
    // —— 霓虹边线 ——
    P.trimM.opacity = trim * (0.55 + 0.45 * Math.min(1, snare + kick * 0.5 + climax));
    // —— 吸音棉 → 频谱柱 ——
    const chordA = running ? ease(sm(TL.chords, TL.chords + 0.4, T0)) * tail : 0;
    const chordE = running ? env(chords, T0, 3.5) : 0;
    const cur = running ? chords.filter((e) => e.t <= T0).pop() : null;
    const SHAPES = [[0.9, 0.6, 0.75, 0.4, 0.55, 0.3], [0.5, 0.85, 0.45, 0.7, 0.35, 0.6], [0.7, 0.4, 0.9, 0.55, 0.75, 0.45], [0.4, 0.65, 0.55, 0.9, 0.5, 0.8]];
    for (const m of P.foam) {
      const { c, r } = m.userData.foam;
      const shape = cur ? SHAPES[cur.chord][c] : 0.5;
      const v = chordA * shape * (0.55 + 0.45 * Math.min(1, chordE)) + climax * 0.25 * Math.abs(Math.sin(T0 * 6 + c));
      const level = v * FOAM.rows;
      const lit = clamp01(level - r);
      m.scale.x = 1 + v * 5; m.position.x = R.x0 + (FOAM.depth * m.scale.x) / 2;
      m.material.emissive.set(r >= 3 ? COL.pink : r >= 2 ? COL.violet : COL.cyan);
      m.material.emissiveIntensity = foamLit * 0.35 + lit * 1.6;
    }
    // —— 落日、天空、窗里的网格 ——
    const sunB = 0.33 + 0.67 * sunLit;
    P.sun.material.color.setScalar(sunB); P.sky.material.color.setScalar(0.3 + 0.7 * sunLit);
    P.sun.scale.setScalar(1 + 0.06 * Math.min(1, leadE) + 0.04 * climax);
    drawGround(P, running ? T0 * (0.4 + bassA * 1.6) : now * 0.15, 0.35 + 0.65 * Math.max(sunLit, gridLit), bassA);
    // 光环：旋律的每个音放一圈；完成态每 2.4 s 一圈；点选太阳也放
    const RG = [];
    if (running) for (const e of lead) { const a = T0 - e.t; if (a >= 0 && a < 1.8) RG.push({ a, s: 1 }); }
    if (dn > 0.5 && this.done) { const a = (now % 2.4); if (a < 1.8) RG.push({ a, s: 0.45 * dn }); }
    if (this.live) for (const e of this.live.rings) { const a = now - e; if (a >= 0 && a < 1.8) RG.push({ a, s: 1 }); }
    P.rings.forEach((m, i) => {
      const r = RG[i]; m.visible = !!r; if (!r) return;
      m.scale.setScalar(SUN.r + 0.05 + r.a * 1.5); m.material.opacity = r.s * (1 - r.a / 1.8) * sunLit;
      m.material.color.set(i % 2 ? COL.gold : COL.pink);
    });
    // —— 打击垫、键、振膜 ——
    const hitPads = new Map();
    if (running) for (const e of drums) { const a = T0 - e.t; if (a >= 0 && a < 0.4) for (const i of e.k === 's' ? [5, 6] : e.k === 'c' ? [0, 3, 12, 15] : [0, 1]) hitPads.set(i, Math.max(hitPads.get(i) || 0, 1 - a / 0.4)); }
    if (this.live) for (const [i, at] of this.live.pads) { const a = now - at; if (a >= 0 && a < 0.4) hitPads.set(i, Math.max(hitPads.get(i) || 0, 1 - a / 0.4)); }
    for (const m of P.pads) {
      const f = hitPads.get(m.userData.pad.i) || 0, base = 0.12 + 0.18 * Math.max(gridLit, dn);
      m.material.color.copy(m.userData.pad.base).multiplyScalar(base + (1 - base) * f);
      m.position.y = DESK.top + 0.105 - f * 0.01;
    }
    const hitKeys = new Map();
    if (running) for (const e of [...lead, ...bass]) { const a = T0 - e.t; if (a >= 0 && a < 0.3) hitKeys.set(e.key, Math.max(hitKeys.get(e.key) || 0, 1 - a / 0.3)); }
    if (this.live) for (const [i, at] of this.live.keys) { const a = now - at; if (a >= 0 && a < 0.5) hitKeys.set(i, Math.max(hitKeys.get(i) || 0, 1 - a / 0.5)); }
    for (const m of P.keys) { const f = hitKeys.get(m.userData.key.i) || 0; m.material.emissiveIntensity = f * 1.4; m.rotation.x = f * 0.06; }
    for (const c of P.cones) { const k = Math.min(1, kick); c.scale.y = 1 + k * 1.5; c.material.emissiveIntensity = k * 0.8 * Math.max(gridLit, 0.3); }
    // —— 爆点：墙裂成频谱柱 ——
    wallPose(P.bars, running ? T0 : -1, tail, { kick, snare, leadE, bassE }, this.solo !== false);
    // —— 编曲屏 ——
    if (!this.lastDaw || Math.abs(now - this.lastDaw) > 1 / 20 || this.frozen) { this.lastDaw = now; drawDaw(P, running ? T0 : null, this.done && !running, now); }
  },
  // 点选：打击垫放一圈声波，键盘让太阳放一圈光环，吸音棉单独亮一下（演奏中不响应）
  pick(ray) {
    if (this.playing) return null;
    const hit = ray.intersectObjects(this.parts.pickables, false)[0];
    if (!hit) return null;
    const o = hit.object, now = this.now ?? 0;
    const L = this.live || (this.live = { waves: [], rings: [], pads: new Map(), keys: new Map() });
    L.waves = L.waves.filter((e) => now - e.t < WAVE.life); L.rings = L.rings.filter((e) => now - e < 1.8);
    if (o.userData.pad) { const i = o.userData.pad.i; L.pads.set(i, now); L.waves.push({ t: now, o: o.position.clone(), c: o.userData.pad.base.getStyle() }); return 'pad'; }
    if (o.userData.key) { L.keys.set(o.userData.key.i, now); L.rings.push(now); return 'key'; }
    if (o.userData.sun) { L.rings.push(now); return 'sun'; }
    if (o.userData.foam) { L.waves.push({ t: now, o: o.position.clone(), c: COL.cyan }); return 'foam'; }
    return null;
  },
};

// ================= 静态家具（合批、参与碰撞）=================
function furniture(p) {
  const wood = '#3a2a45', metal = '#17131d';
  // 书桌
  box(p, DESK.x, DESK.top - 0.03, DESK.z, DESK.w, 0.06, DESK.d, wood);
  for (const dx of [-1, 1]) box(p, DESK.x + dx * (DESK.w / 2 - 0.08), (DESK.top - 0.06) / 2, DESK.z, 0.06, DESK.top - 0.06, DESK.d - 0.1, metal);
  // MIDI 键盘底座 + 黑键
  box(p, KEYS.x, DESK.top + 0.04, KEYS.z, KEYS.n * KEYS.w + 0.12, 0.08, 0.32, '#1e1a26');
  for (let i = 0; i < KEYS.n - 1; i++) if (![2, 6].includes(i % 7)) box(p, KEYS.x + (i + 0.5 - (KEYS.n - 1) / 2) * KEYS.w, DESK.top + 0.125, KEYS.z - 0.02, KEYS.w * 0.55, 0.03, 0.12, '#0d0b11');
  box(p, KEYS.x - (KEYS.n * KEYS.w) / 2 + 0.02, DESK.top + 0.09, KEYS.z - 0.12, 0.3, 0.02, 0.06, '#2a2433');   // 推子条
  // 打击垫控制器底座
  box(p, PAD.x, DESK.top + 0.045, PAD.z, PAD.gap * 4 + 0.06, 0.09, PAD.gap * 4 + 0.06, '#1e1a26');
  // 编曲屏
  box(p, -3.6, DESK.top + 0.015, -3.28, 0.3, 0.03, 0.2, metal); box(p, -3.6, DESK.top + 0.2, -3.3, 0.05, 0.36, 0.04, metal);
  box(p, -3.6, 1.27, -3.27, 1.22, 0.72, 0.05, metal);
  // 监听音箱 + 落地架
  for (const x of [-5.15, -1.65]) {
    box(p, x, 0.02, -3.0, 0.4, 0.04, 0.4, metal); box(p, x, 0.46, -3.0, 0.05, 0.84, 0.05, metal);
    box(p, x, 1.1, -3.0, 0.3, 0.45, 0.32, '#141019');
    cylinder(p, x, 1.28, -2.835, 0.04, 0.02, '#2a2433', 16).rotation.x = Math.PI / 2;
  }
  // 椅子
  box(p, DESK.x, 0.48, -1.95, 0.55, 0.08, 0.55, '#2a2034'); box(p, DESK.x, 0.84, -1.7, 0.55, 0.62, 0.07, '#2a2034');
  box(p, DESK.x, 0.22, -1.95, 0.06, 0.44, 0.06, metal); box(p, DESK.x, 0.03, -1.95, 0.6, 0.04, 0.08, metal); box(p, DESK.x, 0.03, -1.95, 0.08, 0.04, 0.6, metal);
  // 窗框（后墙右侧，落日在里面）
  const f = '#4a3a5c', y = (WIN.y0 + WIN.y1) / 2;
  box(p, WIN.x, WIN.y1 + 0.04, R.zb + 0.03, WIN.w + 0.16, 0.08, 0.06, f); box(p, WIN.x, WIN.y0 - 0.04, R.zb + 0.05, WIN.w + 0.2, 0.08, 0.1, f);
  for (const s of [-1, 1]) box(p, WIN.x + s * (WIN.w / 2 + 0.04), y, R.zb + 0.03, 0.08, WIN.y1 - WIN.y0 + 0.16, 0.06, f);
  // 吉他 + 架子（右前，琴颈靠墙）
  const gt = new T.Group(); gt.position.set(2.45, 0, -0.6); gt.rotation.y = -0.5; p.add(gt);
  const b1 = sphere(gt, 0, 0.42, 0, 0.2, '#8a5a6e'); b1.scale.set(1, 1, 0.3); const b2 = sphere(gt, 0, 0.68, 0, 0.15, '#8a5a6e'); b2.scale.set(1, 1, 0.3);
  box(gt, 0, 1.06, 0, 0.05, 0.6, 0.035, '#2a1d22'); box(gt, 0, 1.4, 0, 0.08, 0.12, 0.03, '#2a1d22');
  torus(gt, 0, 0.55, 0.065, 0.05, 0.008, '#17131d');
  rod(gt, [0, 0.05, -0.2], [0, 0.3, 0.05], 0.012, metal); rod(gt, [-0.2, 0, 0.15], [0, 0.3, 0.05], 0.012, metal); rod(gt, [0.2, 0, 0.15], [0, 0.3, 0.05], 0.012, metal);
}

// ================= 地面网格 =================
const NX = 41, NZ = 29;
const GX0 = R.x0 + 0.05, GX1 = R.x1 - 0.05, GZ0 = R.zb + 0.05, GZ1 = R.zf - 0.12;
// 不让山穿过家具：书桌 + 椅子 + 音箱一块、吉他一块（外扩 0.25 m，0.5 m 内渐起）
const MASK = [[-5.5, R.zb, -1.3, -1.45], [2.05, -1.0, 2.85, -0.2]];
function mask(x, z) {
  let m = 1;
  for (const [a, b, c, d] of MASK) { const dx = Math.max(a - x, 0, x - c), dz = Math.max(b - z, 0, z - d); m = Math.min(m, sm(0.25, 0.75, Math.hypot(dx, dz))); }
  return m * sm(GZ1, GZ1 - 0.6, z) * sm(0, 0.35, x - R.x0);
}
function gridMesh(p, U) {
  const pos = new Float32Array(NX * NZ * 3), idx = [], base = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = GX0 + ((GX1 - GX0) * i) / (NX - 1), z = GZ0 + ((GZ1 - GZ0) * j) / (NZ - 1);
    pos[k * 3] = x; pos[k * 3 + 1] = 0.012; pos[k * 3 + 2] = z;
    // 越靠后墙、越靠窗（x≈0.9）越高：山脉朝窗外的太阳延伸
    const back = sm(GZ1, GZ0, z), toWin = Math.exp(-((x - WIN.x) ** 2) / 4);
    base.push(mask(x, z) * (0.35 + 0.65 * back) * (0.6 + 0.6 * toWin));
    if (i < NX - 1) idx.push(k, k + 1);
    if (j < NZ - 1) idx.push(k, k + NX);
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const mat = new T.ShaderMaterial({
    vertexShader: surfVert, fragmentShader: gridFrag, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { ...U, uLit: { value: 0 }, uReveal: { value: 99 }, uDim: { value: 0.55 }, uPad: { value: ORIGIN }, uLo: { value: new T.Color(COL.pink) }, uHi: { value: new T.Color(COL.cyan) } },
  });
  const m = new T.LineSegments(geo, mat); m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 2; m.userData.base = base; p.add(m);
  return m;
}
// 波形山：沿 z 滚向窗户（相位 + t），沿 x 是一条条波形
function heights(g, amp, t) {
  const pos = g.geometry.attributes.position, a = pos.array, base = g.userData.base;
  if (amp < 0.002 && g.userData.flat) return;
  for (let k = 0; k < base.length; k++) {
    const x = a[k * 3], z = a[k * 3 + 2];
    const w = 0.5 + 0.5 * Math.sin(1.7 * x + 0.9 * Math.sin(0.8 * z + t)) ;
    const r = 0.5 + 0.5 * Math.sin(2.2 * z + 3.2 * t);
    a[k * 3 + 1] = 0.012 + amp * base[k] * (0.25 + 0.75 * w * r) * 1.05;
  }
  pos.needsUpdate = true; g.userData.flat = amp < 0.002;
}

// ================= 窗 =================
function skyTex() {
  const c = canvas(128 * HI, 128 * HI), g = c.getContext('2d'); g.scale(HI, HI);
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#1b1030'); gr.addColorStop(0.6, '#5a2a6e'); gr.addColorStop(1, '#ff6fa8');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#ffffff'; for (let i = 0; i < 18; i++) g.fillRect((i * 53) % 128, (i * 29) % 60, 1, 1);
  return ctex(c);
}
function sunTex() {
  const c = canvas(256, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, COL.gold); gr.addColorStop(1, COL.pink);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 6; i++) { const y = 140 + i * 20, h = 3 + i * 2; g.fillRect(0, y, 256, h); }
  return ctex(c);
}
function drawGround(P, phase, bright, bass) {
  const c = P.groundC, g = c.getContext('2d'), w = c.width / HI, h = c.height / HI;
  g.setTransform(HI, 0, 0, HI, 0, 0);
  g.fillStyle = '#140c1e'; g.fillRect(0, 0, w, h);
  g.strokeStyle = `rgba(255,95,162,${0.35 + 0.65 * bright})`; g.lineWidth = 1;
  for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(w / 2 + i * 6, 0); g.lineTo(w / 2 + i * 60, h); g.stroke(); }
  for (let k = 0; k < 7; k++) { const u = ((k + (phase % 1)) / 7); const y = Math.pow(u, 2.2) * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // 远处的山：贝斯进来后从地平线上隆起
  if (bass > 0.01) { g.fillStyle = `rgba(95,240,255,${0.5 * bass})`; for (let x = 0; x < w; x += 4) { const hh = bass * 10 * (0.5 + 0.5 * Math.sin(x * 0.08 + phase * 3)) * (0.5 + 0.5 * Math.sin(x * 0.021)); g.fillRect(x, 0, 3, hh); } }
  g.fillStyle = `rgba(255,95,162,${0.6 + 0.4 * bright})`; g.fillRect(0, 0, w, 1);
  P.groundT.needsUpdate = true;
}

// ================= 编曲屏 =================
function drawDaw(P, t, done, now) {
  const c = P.dawC, g = c.getContext('2d'), w = c.width / HI, h = c.height / HI;
  g.setTransform(HI, 0, 0, HI, 0, 0);
  g.fillStyle = '#120d19'; g.fillRect(0, 0, w, h);
  const lanes = [['DRUMS', COL.pink, TL.b0], ['BASS', COL.cyan, TL.bass], ['CHORDS', COL.violet, TL.chords], ['LEAD', COL.gold, TL.lead]];
  const x0 = 64, x1 = w - 8, span = TL.out, X = (s) => x0 + ((x1 - x0) * s) / span, lh = 34;
  g.font = '600 11px ui-monospace,monospace'; g.textBaseline = 'middle';
  lanes.forEach(([name, col, at], i) => {
    const y = 14 + i * (lh + 6);
    g.fillStyle = '#1f1729'; g.fillRect(x0, y, x1 - x0, lh);
    g.fillStyle = col; g.fillText(name, 8, y + lh / 2);
    const to = done ? span : t == null ? 0 : Math.min(t, span);
    if (to > at) {
      g.globalAlpha = 0.85; g.fillStyle = col; g.fillRect(X(at), y + 3, X(to) - X(at), lh - 6);
      g.globalAlpha = 1; g.fillStyle = '#120d19'; for (let s = at; s < to; s += 0.25) g.fillRect(X(s), y + 3, 1, lh - 6);
    }
  });
  for (let s = 0; s <= span; s += BAR) { g.fillStyle = '#3a2f47'; g.fillRect(X(s), 10, 1, h - 16); }
  if (t != null) { g.fillStyle = COL.white; g.fillRect(X(Math.min(t, span)), 8, 2, h - 12); }
  else if (!done && Math.floor(now * 2) % 2 === 0) { g.fillStyle = '#ff4d6d'; g.beginPath(); g.arc(w - 18, h - 12, 4, 0, 7); g.fill(); }
  P.dawT.needsUpdate = true;
}

// ================= 墙 → 频谱柱 =================
function wallBars(p) {
  const list = [], W = 0.18, gap = 0.028;
  // 沿墙一周的位置 u（左墙前端 → 左墙后端 → 后墙 → 右墙前端），频率从低到高
  const addRun = (wall, from, to) => {
    const n = Math.round(Math.abs(to - from) / W);
    for (let i = 0; i < n; i++) {
      const s = from + (to - from) * (i + 0.5) / n;
      let y0 = 0;
      if (wall === 'back' && Math.abs(s - WIN.x) < WIN.w / 2 + 0.12) y0 = WIN.y1 + 0.1;
      if (wall === 'left' && s > FOAM.z0 - 0.3 && s < FOAM.z0 + (FOAM.cols - 1) * FOAM.step + 0.3) y0 = FOAM.y0 + (FOAM.rows - 0.5) * FOAM.step + 0.08;
      list.push({ wall, s, y0, w: Math.abs(to - from) / n - gap });
    }
  };
  addRun('left', R.zf, R.zb); addRun('back', R.x0, R.x1); addRun('right', R.zb, R.doorZ);
  list.forEach((b, i) => {
    b.u = i / (list.length - 1);
    b.c = b.wall === 'back' ? V(b.s, 1.6, R.zb) : V(b.wall === 'left' ? R.x0 : R.x1, 1.6, b.s);
    b.at = TL.drop + b.c.distanceTo(ORIGIN) / 10;   // 从打击垫开始，裂缝一路传过去
  });
  const N = list.length;
  const body = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), N);
  const cap = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), glow('#ffffff'), N);
  const col = new T.Color();
  list.forEach((b, i) => { b.hue = new T.Color(COL.cyan).lerp(new T.Color(COL.pink), b.u); cap.setColorAt(i, b.hue); body.setColorAt(i, col.set('#3a2a4d')); });
  for (const m of [body, cap]) { m.frustumCulled = false; m.raycast = () => {}; m.visible = false; m.castShadow = m === body; p.add(m); }
  // 裂缝里的光：墙面贴一层霓虹，柱子之间的缝透出来
  const crackM = glow(COL.pink, { transparent: true, opacity: 0, depthWrite: false }), cracks = [];
  const crack = (w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), crackM); m.position.set(x, y, z); m.rotation.y = ry; m.raycast = () => {}; m.visible = false; p.add(m); cracks.push(m); };
  crack(R.x1 - R.x0, R.h, (R.x0 + R.x1) / 2, R.h / 2, R.zb + 0.009, 0);
  crack(R.zf - R.zb, R.h, R.x0 + 0.009, R.h / 2, (R.zb + R.zf) / 2, Math.PI / 2);
  crack(R.doorZ - R.zb, R.h, R.x1 - 0.009, R.h / 2, (R.zb + R.doorZ) / 2, -Math.PI / 2);
  return { list, body, cap, crackM, cracks, dummy: new T.Object3D(), dark: new T.Color('#3a2a4d'), tmp: new T.Color() };
}
function spec(u, t, e) {
  const v = 0.38 + 0.3 * Math.sin(u * 23 + t * 5.1) * Math.sin(u * 7.3 - t * 2.3)
    + 0.55 * Math.min(1, e.kick) * Math.exp(-((u - 0.12) ** 2) / 0.012)
    + 0.4 * Math.min(1, e.snare) * Math.exp(-((u - 0.5) ** 2) / 0.02)
    + 0.4 * Math.min(1, e.leadE) * Math.exp(-((u - 0.86) ** 2) / 0.012)
    + 0.2 * Math.min(1, e.bassE);
  return clamp01(v);
}
function wallPose(B, t, tail, e, solo) {
  const { list, body, cap, dummy } = B;
  let any = false, lit = 0;
  list.forEach((b, i) => {
    const c = t < 0 ? 0 : ease(sm(b.at, b.at + 0.22, t)) * tail;
    if (c > 0.001) any = true; lit = Math.max(lit, c);
    const v = spec(b.u, t, e);
    const extra = c * (solo ? 0.12 + 1.25 * v : 0.1);
    const push = c * (0.03 + 0.3 * v);
    const hgt = R.h - b.y0 + extra, d = 0.02 + push, y = b.y0 + hgt / 2;
    if (b.wall === 'back') { dummy.position.set(b.s, y, R.zb + d / 2 + 0.004); dummy.scale.set(b.w, hgt, d); }
    else { const sx = b.wall === 'left' ? 1 : -1; dummy.position.set((b.wall === 'left' ? R.x0 : R.x1) + sx * (d / 2 + 0.004), y, b.s); dummy.scale.set(d, hgt, b.w); }
    dummy.updateMatrix(); body.setMatrixAt(i, dummy.matrix);
    body.setColorAt(i, B.tmp.copy(B.dark).lerp(b.hue, c * (0.1 + 0.38 * v * v)));
    dummy.position.y = b.y0 + hgt + 0.025; dummy.scale.y = c > 0.001 ? 0.05 : 0.0001; dummy.updateMatrix(); cap.setMatrixAt(i, dummy.matrix);
  });
  body.visible = cap.visible = any;
  B.crackM.opacity = lit * (0.55 + 0.45 * Math.min(1, e.kick)); for (const m of B.cracks) m.visible = any;
  if (any) { body.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true; body.instanceColor.needsUpdate = true; }
}
