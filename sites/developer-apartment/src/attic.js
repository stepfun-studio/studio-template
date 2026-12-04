import * as T from 'three';
import { M } from './attic-kit.js';
import { batch } from './batch.js';
import { ATTIC } from './layout.js';
import { CATALOG, CATS, BUILD, BY_KEY, REC, GOAL, SPOTS, PREF, fits } from './attic-catalog.js';

// ——— 顶楼 · 空房间：留给下一位住户 ———
// 斜顶阁楼（孟莎折线顶 + 中间开洞的穹顶）里只有一颗暖白光点和一个闪烁的光标。底部的家具库里有 52 件家具（生活 + 七种职业），
// 点一张卡片 → 家具从上方落到地上一个合适的空位；地上的 ＋ 是空位，先点它再挑卡片就放到那里。
// 点已经摆好的家具会浮出「收起」；摆够六件，光点飞进房间里的灯（没有灯就飞进圆窗），圆窗变暖。
// 状态存 sessionStorage（apt-attic：key@位,…），刷新不丢；#attic=idle|done|<件数>|key,key… 用于截图。

const Y0 = 0.11;                                   // 地台面（model.js 里 cylinder 中心 y=0、厚 .22）
const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const backOut = (t) => { const s = 1.7; t = clamp01(t) - 1; return 1 + t * t * ((s + 1) * t + s); };
const GOLD = '#a48b57';

// 「收起 ×」浮标
function pill(label, hover) {
  const c = document.createElement('canvas'); c.width = 280; c.height = 112;
  const g = c.getContext('2d'), r = 46, x = 8, y = 10, w = 264, h = 92;
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  g.fillStyle = hover ? '#28322e' : 'rgba(250,247,240,.97)'; g.fill(); g.lineWidth = 4; g.strokeStyle = hover ? '#28322e' : GOLD; g.stroke();
  g.beginPath(); g.arc(x + 48, y + h / 2, 26, 0, 7); g.fillStyle = hover ? '#f0dcae' : '#28322e'; g.fill();
  g.strokeStyle = hover ? '#28322e' : '#faf7f0'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + 48 - 9, y + h / 2 - 9); g.lineTo(x + 48 + 9, y + h / 2 + 9); g.moveTo(x + 48 + 9, y + h / 2 - 9); g.lineTo(x + 48 - 9, y + h / 2 + 9); g.stroke();
  g.fillStyle = hover ? '#faf7f0' : '#28322e'; g.font = '600 42px "PingFang SC","Hiragino Sans GB",sans-serif'; g.textBaseline = 'middle'; g.fillText(label, x + 92, y + h / 2 + 2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 地上的空位标记：一圈细线 + ＋
function spotTex(hover) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fillStyle = hover ? 'rgba(164,139,87,.95)' : 'rgba(250,247,240,.9)'; g.fill();
  g.lineWidth = 8; g.strokeStyle = GOLD; g.stroke();
  g.strokeStyle = hover ? '#faf7f0' : GOLD; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(40, 64); g.lineTo(88, 64); g.moveTo(64, 40); g.lineTo(64, 88); g.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,196,1)'); gr.addColorStop(0.25, 'rgba(255,220,160,.55)'); gr.addColorStop(1, 'rgba(255,210,150,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// 虚线盒（w×h×d，底面在 y=0）
function dashBox(w, h, d, opacity = 0.7) {
  const geo = new T.BoxGeometry(w, h, d); geo.translate(0, h / 2, 0);
  const line = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineDashedMaterial({ color: GOLD, dashSize: 0.09, gapSize: 0.07, transparent: true, opacity, depthWrite: false }));
  line.computeLineDistances();
  const fill = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#b8955a', transparent: true, opacity: 0.08, depthWrite: false, toneMapped: false }));
  const g = new T.Group(); g.add(line, fill); g.userData = { line, fill }; return g;
}

const _v = new T.Vector3(), _box = new T.Box3(), _sph = new T.Sphere();
export const attic = {
  built: false, room: null, onChange: null, cats: CATS, catalog: CATALOG, goal: GOAL,
  focus: null,       // 先点地上的 ＋ 选中的空位
  sel: null,         // 被点中的已摆家具（浮出「收起」）
  msg: '',           // 给菜单栏的一句提示（位置满了等）
  attach(room) {
    this.room = room; this.built = true;
    const g = new T.Group(); room.add(g); this.g = g;
    this.items = Object.fromEntries(CATALOG.map((d) => [d.key, { def: d, key: d.key, furn: null, slot: null, spot: null, placed: false, t: null, out: null, jig: null }]));
    // 空位：地上一枚 ＋ 圆标（点得到），选中时再显示该位置的容量虚线盒
    const tex = [spotTex(false), spotTex(true)];
    this.spots = SPOTS.map((s, i) => {
      const grp = new T.Group(); grp.position.set(s.x, Y0, s.z); grp.rotation.y = s.ry; g.add(grp);
      const k = s.cls === 'R' ? 0.78 : 0.6;
      const mk = new T.Mesh(new T.PlaneGeometry(k, k), new T.MeshBasicMaterial({ map: tex[0], transparent: true, depthWrite: false, toneMapped: false }));
      mk.rotation.x = -Math.PI / 2; mk.position.y = 0.012; mk.renderOrder = 2; mk.userData.spot = i; grp.add(mk);
      const cap = dashBox(s.w, s.h, s.d, 0.55); cap.visible = false; grp.add(cap);
      return { ...s, i, grp, mk, cap, tex, item: null, hover: false, k: 0 };
    });
    // 卡片悬停时的落位预览（家具实际尺寸的虚线盒）
    this.ghost = dashBox(1, 1, 1, 0.95); this.ghost.visible = false; g.add(this.ghost);
    this.selBox = dashBox(1, 1, 1, 0.9); this.selBox.visible = false; g.add(this.selBox);
    this.ghostKey = null;
    // 「收起」浮标
    this.pillTex = [pill('收起', false), pill('收起', true)];
    this.pill = new T.Sprite(new T.SpriteMaterial({ map: this.pillTex[0], transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    this.pill.center.set(0.5, 0); this.pill.renderOrder = 6; this.pill.visible = false; g.add(this.pill); this.pillHover = false;
    // 光点 + 光晕 + 光标
    const glow = glowTex();
    this.dot = new T.Mesh(new T.SphereGeometry(0.1, 20, 14), new T.MeshStandardMaterial({ color: '#fff6df', emissive: '#fff1d2', emissiveIntensity: 1.3 }));
    g.add(this.dot);
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.85, toneMapped: false }));
    g.add(this.halo);
    this.cursor = new T.Mesh(new T.BoxGeometry(0.035, 0.42, 0.035), new T.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.6 }));
    g.add(this.cursor);
    this.win = new T.Mesh(new T.CircleGeometry(ATTIC.win.r, 48), new T.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.win.position.set(ATTIC.cx, ATTIC.win.y, ATTIC.z0 + 0.03); g.add(this.win);
    this.lampGlow = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, toneMapped: false }));
    g.add(this.lampGlow);
    this.fin = 0; this.enterAt = 0; this.now = 0; this.order = [];
    this.load(store.get('apt-attic') || ''); if (this.count) this.save();   // 旧格式（key,key…）读进来后立即改写成 key@位
    this.fin = this.done ? 1 : 0;
  },
  // ——— 状态 ———
  get count() { return this.order.length; },
  get total() { return CATALOG.length; },
  get done() { return this.count >= GOAL; },
  get freeSpots() { return this.spots.filter((s) => !s.item).length; },
  isPlaced(key) { return !!this.items[key]?.placed; },
  save() { store.set('apt-attic', this.code()); },
  // 当前布置的编码（分享链接 / 独立页地址栏用）：key@位,key@位…；正在收起的不算
  code() { return this.order.filter((k) => this.items[k].out == null).map((k) => `${k}@${this.items[k].spot.id}`).join(','); },
  load(str) {
    for (const tok of str.split(',').filter(Boolean)) {
      const [k, sid] = tok.split('@'); const it = this.items[k]; if (!it || it.placed) continue;
      const s = this.spots.find((x) => x.id === sid && !x.item && fits(it.def, x)) || this.spotFor(k); if (s) this.put(it, s, true);
    }
  },
  // 懒构建：第一次要用时才搭（含画布贴图）
  furn(key) {
    const it = this.items[key]; if (it.furn) return it.furn;
    const f = new T.Group(); BUILD[key](f); f.name = key;
    batch(f);                                        // 一件家具按材质合成几块网格：摆满 18 件也只多百来次 draw call
    f.traverse((o) => { if (o.isMesh) o.userData.furn = key; });
    it.furn = f; return f;
  },
  // 给某件家具找位置：选中了空位就只认那一个（放不下就提示，不偷偷换地方）；
  // 没选时：它的老位置 > 同类空位 > 任何放得下的空位
  spotFor(key) {
    const d = BY_KEY[key]; const free = this.spots.filter((s) => !s.item && fits(d, s));
    if (this.focus != null) { const f = this.spots[this.focus]; return free.includes(f) ? f : null; }
    const pref = free.find((s) => s.id === PREF[key]); if (pref) return pref;
    return free.find((s) => s.cls === d.cls) || free[0] || null;
  },
  canPlace(key) { return !!this.spotFor(key); },
  put(it, s, instant = false) {
    const f = this.furn(it.key);
    const slot = new T.Group(); slot.position.set(s.x, Y0, s.z); slot.rotation.y = s.ry; this.g.add(slot); slot.add(f);
    // 落地时扬起的一圈灰
    const puff = new T.Mesh(new T.RingGeometry(0.7, 1, 40), new T.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
    puff.rotation.x = -Math.PI / 2; puff.position.y = 0.02; puff.visible = false; slot.add(puff);
    f.visible = true; f.position.set(0, 0, 0); f.scale.setScalar(1); f.rotation.set(0, 0, 0);
    Object.assign(it, { slot, puff, spot: s, placed: true, t: instant ? 9 : 0, out: null, jig: null }); s.item = it.key;
    if (!this.order.includes(it.key)) this.order.push(it.key);
  },
  unput(it) {
    if (it.slot) { this.g.remove(it.slot); it.puff.geometry.dispose(); it.puff.material.dispose(); }
    if (it.spot) it.spot.item = null;
    Object.assign(it, { slot: null, puff: null, spot: null, placed: false, t: null, out: null, jig: null });
    this.order = this.order.filter((k) => k !== it.key);
    if (this.sel === it.key) this.sel = null;
  },
  // ——— 动作（菜单 / 场景点击都走这里）———
  place(key) {
    const it = this.items[key]; if (!it || this.clearing) return 'busy';
    if (it.placed) return 'placed';
    const s = this.spotFor(key);
    if (!s) { this.msg = this.focus != null ? `选中的位置放不下${it.def.name}——换个空位，或者先收起一件` : `能放下${it.def.name}的位置都满了——先收起一件`; this.onChange?.(); return 'full'; }
    this.put(it, s); this.focus = null; this.sel = null; this.msg = ''; this.preview(null); this.save(); this.onChange?.();
    return 'ok';
  },
  remove(key) {
    const it = this.items[key]; if (!it?.placed || it.out != null) return false;
    it.out = 0; if (this.sel === key) this.sel = null; this.msg = ''; this.onChange?.();
    return true;
  },
  toggle(key) { return this.isPlaced(key) ? (this.remove(key) ? 'removed' : 'busy') : this.place(key); },
  // 「布置你的房间」：先补齐推荐的六件，摆满了就清空
  next() {
    if (this.clearing) return;
    if (this.done && REC.every((k) => this.isPlaced(k))) { this.reset(); return; }
    const k = REC.find((x) => !this.isPlaced(x) && this.canPlace(x)) || CATALOG.find((d) => !this.isPlaced(d.key) && this.canPlace(d.key))?.key;
    if (k) this.place(k);
  },
  enter() { this.enterAt = this.now; },
  // ——— 第一人称（main 的 startEnter / leaveWalk 调用）———
  // 漫游时：地上的 ＋、落位预览、选中框与「收起」都收掉，圆窗的暖光盘也关掉（让窗外的天透进来）
  walk: false,
  setWalk(on) {
    this.walk = on; this.focus = null; this.sel = null; this.preview(null);
    this.spots?.forEach((s) => { s.hover = false; });
    this.onChange?.();
  },
  // 正在落下 / 回弹的家具直接落定（碰撞体按落定后的姿态算）
  settle() {
    for (const k of this.order) { const it = this.items[k]; if (it.out == null && it.t != null && it.t < 1) { it.t = 9; it.jig = null; it.furn.position.set(0, 0, 0); it.furn.scale.setScalar(1); it.furn.rotation.set(0, 0, 0); if (it.puff) it.puff.visible = false; } }
  },
  // 已摆家具的占地矩形（房间局部坐标，与 walk.js extractColliders 同格式）；地毯这类贴地的不挡路
  colliders() {
    const out = [], rp = new T.Vector3();
    this.room.updateWorldMatrix(true, true); this.room.getWorldPosition(rp);
    for (const k of this.order) {
      const it = this.items[k]; if (it.out != null || !it.furn) continue;
      _box.setFromObject(it.furn); _box.min.sub(rp); _box.max.sub(rp);
      if (_box.max.y - Y0 < 0.12 || _box.min.y > 1.7) continue;
      out.push([_box.min.x, _box.min.z, _box.max.x, _box.max.z, _box.min.y, _box.max.y]);
    }
    return out;
  },
  reset(instant = false) {
    this.focus = null; this.sel = null; this.msg = ''; this.preview(null);
    this.order.slice().forEach((k, n) => { const it = this.items[k]; if (instant) this.unput(it); else it.out = -n * 0.05; });
    if (instant) this.fin = 0;
    this.clearing = !instant && this.order.length > 0;
    store.set('apt-attic', ''); this.onChange?.();
  },
  // #attic=idle|done|<件数>|key,key…
  setState(v) {
    this.reset(true);
    let keys;
    if (v === 'idle') keys = [];
    else if (v === 'done') keys = REC.slice();
    else if (/^\d+$/.test(v)) keys = REC.concat(CATALOG.map((d) => d.key).filter((k) => !REC.includes(k))).slice(0, Number(v));
    else if (String(v).includes('@')) { this.load(String(v)); keys = []; }   // 分享链接：key@位，位不对 / 被占就按老规则找空位
    else keys = String(v).split(',').filter((k) => BY_KEY[k]);
    for (const k of keys) { const s = this.spotFor(k); if (s) this.put(this.items[k], s, true); }
    this.fin = this.done ? 1 : 0; this.clearing = false; this.enterAt = this.now - 9; this.save(); this.onChange?.();
  },
  // 菜单卡片悬停：在要落的位置画出这件家具的虚线轮廓
  preview(key) {
    this.ghostKey = key;
    const s = key && !this.isPlaced(key) ? this.spotFor(key) : null;
    if (!s) { this.ghost.visible = false; return; }
    const [w, h, d] = BY_KEY[key].size;
    this.ghost.position.set(s.x, Y0, s.z); this.ghost.rotation.y = s.ry; this.ghost.scale.set(w, Math.max(h, 0.04), d);
    this.ghost.userData.line.computeLineDistances(); this.ghost.visible = true; this.ghost.userData.t0 = this.now;
  },
  // ——— 射线 ———
  hits(ray) {
    const objs = [];
    if (this.pill.visible) objs.push(this.pill);
    for (const k of this.order) { const it = this.items[k]; if (it.out == null) objs.push(it.furn); }
    for (const s of this.spots) if (!s.item && s.mk.visible) objs.push(s.mk);
    const h = ray.intersectObjects(objs, true)[0];
    if (!h) return null;
    if (h.object === this.pill) return { pill: true };
    if (h.object.userData.spot != null) return { spot: h.object.userData.spot };
    return { furn: h.object.userData.furn };
  },
  hover(ray) {
    const h = ray ? this.hits(ray) : null;
    this.spots.forEach((s) => { s.hover = h?.spot === s.i; });
    this.pillHover = !!h?.pill; this.hoverFurn = h?.furn || null;
    return !!h;
  },
  // 返回值给 main 刷新 UI：'pill' 收起 · 'sel' 选中家具 · 'spot' 选中空位 · null 点空了（取消选择）
  pick(ray) {
    const h = this.hits(ray);
    if (h?.pill && this.sel) { this.remove(this.sel); return 'pill'; }
    if (h?.furn) { const it = this.items[h.furn]; this.sel = this.sel === h.furn ? null : h.furn; this.focus = null; it.jig = 0; this.msg = ''; this.onChange?.(); return 'sel'; }
    if (h?.spot != null) { this.focus = this.focus === h.spot ? null : h.spot; this.sel = null; this.msg = ''; this.onChange?.(); return 'spot'; }
    if (this.sel || this.focus != null) { this.sel = null; this.focus = null; this.onChange?.(); }
    return null;
  },
  // 菜单卡片缩略图：用主渲染器把每件家具拍成小图（只拍一次；每帧拍几张，不卡）
  thumbs: {},
  bakeQueue: null,
  bake(renderer, n = 2, onThumb) {
    if (!this.bakeQueue) this.bakeQueue = CATALOG.map((d) => d.key).filter((k) => !this.thumbs[k]);
    if (!this.bakeQueue.length) return;
    if (!this.tScene) {
      const s = new T.Scene();
      s.add(new T.HemisphereLight('#fffaf0', '#cdbfa3', 1.9));
      const sun = new T.DirectionalLight('#fff3e0', 2.2); sun.position.set(2, 4, 3); s.add(sun);
      const fill = new T.DirectionalLight('#e8eef0', 0.7); fill.position.set(-3, 1, 1); s.add(fill);
      this.tScene = s; this.tCam = new T.PerspectiveCamera(26, 1.25, 0.05, 50);
      this.tRT = new T.WebGLRenderTarget(200, 160, { samples: 4 }); this.tRT.texture.colorSpace = T.SRGBColorSpace;
      this.tBuf = new Uint8Array(200 * 160 * 4);
      this.tCan = document.createElement('canvas'); this.tCan.width = 200; this.tCan.height = 160;
    }
    const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearAlpha(), prevColor = renderer.getClearColor(new T.Color()), prevAuto = renderer.autoClear, prevSh = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false; renderer.autoClear = true;
    for (let i = 0; i < n && this.bakeQueue.length; i++) {
      const key = this.bakeQueue.shift(), it = this.items[key], f = this.furn(key);
      const parent = f.parent, keep = [f.position.clone(), f.scale.clone(), f.rotation.clone(), f.visible];
      f.position.set(0, 0, 0); f.scale.setScalar(1); f.rotation.set(0, 0, 0); f.visible = true; this.tScene.add(f);
      _box.setFromObject(f); _box.getBoundingSphere(_sph);
      const rug = BY_KEY[key].cls === 'R', dir = rug ? _v.set(0.5, 1.6, 1.2).normalize() : _v.set(0.62, 0.42, 1).normalize();
      const dist = _sph.radius / Math.sin(T.MathUtils.degToRad(this.tCam.fov / 2)) * (rug ? 0.78 : BY_KEY[key].size[1] > 1.3 * Math.max(BY_KEY[key].size[0], BY_KEY[key].size[2]) ? 1.05 : 0.88);   // 高瘦的（灯、钟、吉他）退远一点，顶不被裁
      this.tCam.position.copy(_sph.center).addScaledVector(dir, dist); this.tCam.lookAt(_sph.center); this.tCam.updateProjectionMatrix();
      renderer.setRenderTarget(this.tRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(this.tScene, this.tCam);
      renderer.readRenderTargetPixels(this.tRT, 0, 0, 200, 160, this.tBuf);
      const img = new ImageData(200, 160), row = 200 * 4;
      for (let y = 0; y < 160; y++) img.data.set(this.tBuf.subarray((159 - y) * row, (160 - y) * row), y * row);
      this.tCan.getContext('2d').putImageData(img, 0, 0);
      this.thumbs[key] = this.tCan.toDataURL('image/png');
      this.tScene.remove(f); if (parent) parent.add(f);
      f.position.copy(keep[0]); f.scale.copy(keep[1]); f.rotation.copy(keep[2]); f.visible = keep[3];
      onThumb?.(key, this.thumbs[key]);
    }
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevColor, prevClear); renderer.autoClear = prevAuto; renderer.shadowMap.enabled = prevSh;
  },
  // 光点要飞进的灯：最早摆下、带灯泡的那件；一盏都没有就飞进圆窗
  lightTarget() {
    for (const k of this.order) { const it = this.items[k]; if (it.out == null && it.furn.userData.bulb) return it; }
    return null;
  },
  update(dt, now, { active, pinScale = 1 } = {}) {
    if (!this.built) return;
    this.now = now;
    if (!active) return;
    let busy = false;
    // 空位 ＋：进房间时依次弹出；悬停 / 选中变成实心金色
    const showSpots = !this.clearing && !this.walk;
    this.spots.forEach((s, n) => {
      const want = showSpots && !s.item ? 1 : 0;
      s.k = T.MathUtils.lerp(s.k, want, 1 - Math.exp(-dt * 12));
      const pop = backOut((now - this.enterAt - 0.3 - n * 0.04) / 0.4);
      const on = this.focus === s.i;
      const sc = s.k * pop * (s.hover || on ? 1.15 : 1) * (0.92 + 0.08 * Math.sin(now * 2.4 + n)) * Math.min(pinScale, 1.3);
      s.mk.visible = sc > 0.02; s.mk.scale.setScalar(Math.max(sc, 0.001));
      const tex = s.tex[s.hover || on ? 1 : 0]; if (s.mk.material.map !== tex) s.mk.material.map = tex;
      s.mk.material.opacity = 0.8 + 0.2 * (s.hover || on ? 1 : 0);
      s.cap.visible = on && !s.item;
      if (s.cap.visible) { const b = 0.5 + 0.5 * Math.sin(now * 3); s.cap.userData.line.material.opacity = 0.5 + 0.4 * b; s.cap.userData.fill.material.opacity = 0.14 + 0.1 * b; }
    });
    if (this.focus != null && this.spots[this.focus].item) this.focus = null;
    // 落位预览呼吸
    if (this.ghost.visible) { const b = 0.5 + 0.5 * Math.sin((now - this.ghost.userData.t0) * 5); this.ghost.userData.line.material.opacity = 0.6 + 0.4 * b; this.ghost.userData.fill.material.opacity = 0.22 + 0.14 * b; }
    for (const k of this.order.slice()) {
      const it = this.items[k], f = it.furn;
      // 家具落位：从 1.3m 高处落下（重力），落地压扁再回弹，扬起一圈灰
      if (it.out == null && it.t != null) {
        it.t += dt; const t = it.t, F = 0.42;
        if (t < F) { const u = t / F; f.position.y = 1.3 * (1 - u * u); f.scale.setScalar(0.75 + 0.25 * u); busy = true; }
        else if (t < 1.0) { const u = (t - F) / (1 - F), q = Math.sin(u * Math.PI * 2.2) * Math.exp(-u * 4); f.position.y = 0; f.scale.set(1 + 0.09 * q, 1 - 0.16 * q, 1 + 0.09 * q); busy = true; }
        else { f.position.y = 0; f.scale.setScalar(1); }
        const pu = (t - F) / 0.55; it.puff.visible = pu > 0 && pu < 1;
        if (it.puff.visible) { const [w, , d] = it.def.size; it.puff.scale.setScalar(Math.max(w, d) * 0.45 * (1 + 1.3 * ease(pu))); it.puff.material.opacity = 0.55 * (1 - pu); }
        if (it.jig != null) { it.jig += dt; const u = it.jig / 0.5; f.rotation.z = Math.sin(u * Math.PI * 3) * 0.04 * (1 - u); f.position.y += Math.sin(Math.min(u, 1) * Math.PI) * 0.06; if (u >= 1) { it.jig = null; f.rotation.z = 0; } }
      }
      // 收起：缩回去
      if (it.out != null) {
        it.out += dt; const u = clamp01(it.out / 0.35); busy = true;
        if (it.out > 0) { f.scale.setScalar(Math.max(0.001, 1 - ease(u))); f.position.y = 0.2 * ease(u); }
        if (u >= 1) { f.visible = false; this.unput(it); if (!this.clearing) { this.save(); this.onChange?.(); } }
      }
    }
    if (this.clearing && !this.order.length) { this.clearing = false; this.enterAt = now - 0.3; this.save(); this.onChange?.(); }
    // 研究员机柜：指示灯闪
    const rk = this.items.rack; if (rk.placed && rk.furn.userData.leds) rk.furn.userData.leds.forEach((m, i) => { m.emissiveIntensity = 0.5 + 0.8 * (Math.sin(now * (5 + i * 3.1) + i) > 0.2 ? 1 : 0); });
    // 「收起」浮标：跟着被选中的家具
    const sel = this.sel && this.items[this.sel];
    this.pill.visible = !!(sel && sel.placed && sel.out == null && sel.t > 0.9) && !this.walk;
    this.selBox.visible = this.pill.visible;
    if (this.selBox.visible) {
      const [w, h, d] = sel.def.size; sel.slot.getWorldPosition(_v); this.g.worldToLocal(_v);
      this.selBox.position.copy(_v); this.selBox.rotation.y = sel.spot.ry; this.selBox.scale.set(w + 0.12, Math.max(h, 0.04) + 0.06, d + 0.12);
      this.selBox.userData.line.material.opacity = 0.7 + 0.3 * Math.sin(now * 4); this.selBox.userData.fill.material.opacity = 0.05;
    }
    if (this.pill.visible) {
      const [, h] = sel.def.size; sel.slot.getWorldPosition(_v); this.g.worldToLocal(_v);
      this.pill.position.set(_v.x, _v.y + Math.min(h, 2.1) + 0.22 + Math.sin(now * 2.2) * 0.03, _v.z);
      const s = (this.pillHover ? 1.1 : 1) * pinScale; this.pill.scale.set(1.3 * s, 0.52 * s, 1);
      const t = this.pillTex[this.pillHover ? 1 : 0]; if (this.pill.material.map !== t) this.pill.material.map = t;
    }
    // 完成：光点飞进灯（或圆窗），灯亮、圆窗透暖光，光标退场
    const want = this.done && !busy ? 1 : this.done ? this.fin : 0;
    this.fin = want > this.fin ? Math.min(1, this.fin + dt / 1.8) : want < this.fin ? Math.max(0, this.fin - dt / 0.5) : this.fin;
    const f = ease(this.fin);
    const lamp = this.lightTarget();
    const target = lamp ? lamp.slot.localToWorld(_v.copy(lamp.furn.userData.bulb)) : this.win.getWorldPosition(_v).add(new T.Vector3(0, 0, 0.3));
    this.g.worldToLocal(target);
    const home = new T.Vector3(ATTIC.cx, 1.45 + Math.sin(now * 1.3) * 0.08, 0.1);
    const p = home.clone().lerp(target, f); p.y += Math.sin(f * Math.PI) * 0.9;
    this.dot.position.copy(p); this.dot.scale.setScalar(1 - 0.45 * f);
    this.dot.visible = f < 0.995;
    this.halo.position.copy(p); this.halo.scale.setScalar(0.85 + 0.12 * Math.sin(now * 2.6)); this.halo.material.opacity = 0.75 * (1 - f);
    const blink = Math.floor(now / 0.53) % 2 === 0 ? 1 : 0;
    this.cursor.position.set(p.x + 0.3, home.y, p.z); this.cursor.visible = !!blink && f < 0.2;
    M.bulb.emissiveIntensity = 2.4 * sm(0.75, 1, this.fin);
    this.lampGlow.position.copy(target); this.lampGlow.scale.setScalar((lamp ? 1.6 : 2.2) + 0.08 * Math.sin(now * 2)); this.lampGlow.material.opacity = 0.8 * sm(0.75, 1, this.fin);
    this.win.material.opacity = 0.6 * sm(0.4, 1, this.fin); this.win.visible = !this.walk;
  },
};
