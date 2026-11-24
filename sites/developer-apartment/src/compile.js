// 201「字符构筑」的共创时刻：一行代码，编译整个房间。
//   光标飞进屏幕 → 屏幕上打字、终端跑构建 → build success →
//   一条扫描线自下而上把房间从暗色线框"编译"成实心字符 → 灯亮 →
//   字符从剖切边溢出，像瀑布一样落进楼下 101。
// 房间本身的字符化在 post.js（世界坐标遮罩）；这里负责屏幕、光标、字符雨和时间线。
import * as T from 'three';
import { ROOM, H } from './layout.js';
import { GLYPHS } from './post.js';

// 时间线（秒）
export const TL = { fly: 0.9, typeEnd: 2.6, scanStart: 2.6, scanDur: 2.4, flash: 5.0, rainStart: 3.0, rainPeak: 5.0, rainHold: 6.5, rainThin: 9.0, end: 11.5 };
const LINE_FROM = -0.3, LINE_TO = ROOM.wallH + 0.3;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };

// 屏幕与光标写入 alpha=0：后期字符化跳过这些像素，代码保持清晰可读
const EXEMPT = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.ZeroFactor };

const CODE = [
  ['k', 'import'], ['t', ' { World } '], ['k', 'from'], ['s', " '@apt/201'"], null,
  ['k', 'const'], ['t', ' room = '], ['k', 'new'], ['t', ' World({ floor: 2 });'], null,
  ['t', 'room.light = lamp({ warmth: '], ['n', '0.8'], ['t', ' });'], null,
  ['t', 'room.add(desk, chair, screens);'], null,
  ['k', 'for'], ['t', ' ('], ['k', 'const'], ['t', ' wall '], ['k', 'of'], ['t', ' room.walls)'], null,
  ['t', "  wall.paint("], ['s', "'#16382c'"], ['t', ');'], null,
  ['c', '// TODO: 周五别上线'], null,
  ['k', 'export default'], ['t', ' room.compile();'], null,
];
// 拆成行：[[颜色类, 文本], ...]
const LINES = []; { let cur = []; for (const seg of CODE) { if (seg) cur.push(seg); else { LINES.push(cur); cur = []; } } }
const lineLen = (l) => l.reduce((m, s) => m + s[1].length, 0) + 1;
const TOTAL = LINES.reduce((n, l) => n + lineLen(l), 0);
const PRE = LINES.slice(0, -1).reduce((n, l) => n + lineLen(l), 0);   // 等待编译时：只差最后一行
const INK = { k: '#e8d58c', t: '#a6eeb8', s: '#f0b27a', n: '#8fd3ff', c: '#5f8f70' };

function drawEditor(g, W, H, typed, done, caretOn) {
  g.fillStyle = '#0b1c14'; g.fillRect(0, 0, W, H);
  const fs = Math.round(H * 0.062), lh = fs * 1.42, gut = fs * 2.6, top = fs * 1.9;
  g.fillStyle = '#12291e'; g.fillRect(0, 0, W, fs * 1.25);
  g.font = `${Math.round(fs * 0.78)}px Menlo, Consolas, monospace`; g.fillStyle = '#6fa883'; g.textBaseline = 'middle';
  g.fillText('room.ts', fs * 0.8, fs * 0.65);
  g.font = `${fs}px Menlo, Consolas, monospace`; g.textBaseline = 'alphabetic';
  // 只显示最后几行（打字时整页上滚）
  let left = typed, cx = gut, cy = top, row = 0;
  const visible = Math.floor((H - top - fs * 1.6) / lh);
  const lines = [];
  for (const L of LINES) { if (left <= 0) break; lines.push(L); left -= L.reduce((m, s) => m + s[1].length, 0) + 1; }
  const start = Math.max(0, lines.length - visible);
  left = typed;
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i], len = L.reduce((m, s) => m + s[1].length, 0);
    const show = i >= start;
    if (show) { cy = top + (i - start) * lh + fs; g.fillStyle = '#3b6a4f'; g.fillText(String(i + 1).padStart(2, ' '), fs * 0.4, cy); }
    cx = gut; let n = Math.min(left, len);
    for (const [k, s] of L) {
      if (n <= 0) break;
      const part = s.slice(0, n); n -= part.length;
      if (show) { g.fillStyle = INK[k]; g.fillText(part, cx, cy); }
      cx += g.measureText(part).width;
    }
    left -= len + 1; row = i;
  }
  if (caretOn) { g.fillStyle = '#c9ffd8'; g.fillRect(cx + 2, cy - fs * 0.85, fs * 0.55, fs * 1.05); }
  // 状态栏
  g.fillStyle = done ? '#2f7a4c' : '#163626'; g.fillRect(0, H - fs * 1.35, W, fs * 1.35);
  g.font = `${Math.round(fs * 0.8)}px Menlo, Consolas, monospace`; g.textBaseline = 'middle';
  g.fillStyle = done ? '#eafff0' : '#6fa883';
  g.fillText(done ? '✓ build success · 0 errors' : typed >= TOTAL ? '● compiling…' : `Ln ${row + 1}  ·  TypeScript`, fs * 0.8, H - fs * 0.67);
}
function drawTerminal(g, W, H, k, caretOn) {
  // k：-1 等待；0..1 构建进度；>1 完成
  g.fillStyle = '#070f0b'; g.fillRect(0, 0, W, H);
  const fs = Math.round(W * 0.062), lh = fs * 1.55, x = fs * 0.8;
  g.font = `${fs}px Menlo, Consolas, monospace`; g.textBaseline = 'alphabetic';
  const out = [['#c9ffd8', '$ apt build'], ['#c9ffd8', '  --room 201']];
  if (k >= 0) {
    out.push(['#5f8f70', '> parse  room.ts'], ['#5f8f70', '> link   lights']);
    if (k > 0.35) out.push(['#5f8f70', '> mesh   furniture']);
    if (k > 0.7) out.push(['#5f8f70', '> paint  walls']);
    const p = clamp01(k), n = 10, f = Math.round(p * n);
    out.push(['#a6eeb8', '[' + '█'.repeat(f) + '·'.repeat(n - f) + ']'], ['#a6eeb8', `  ${Math.round(p * 100)}%`]);
    if (k > 1) out.push(['#eafff0', ''], ['#eafff0', '✓ build success'], ['#6fa883', '  2.31s · 201 lit']);
  }
  let y = fs * 1.6;
  for (const [c, s] of out) { g.fillStyle = c; g.fillText(s, x, y); y += lh; }
  if (k > 1) { g.fillStyle = '#c9ffd8'; g.fillText('$', x, y); }
  if (!caretOn || (k >= 0 && k <= 1)) return;
  // 等待时光标停在命令行尾；完成后停在新提示符后
  const cy = k < 0 ? fs * 1.6 + lh : y, cx = k < 0 ? x + g.measureText('  --room 201').width + fs * 0.3 : x + fs * 1.2;
  g.fillStyle = '#c9ffd8'; g.fillRect(cx, cy - fs * 0.85, fs * 0.55, fs * 1.05);
}

// —— 编译产物：build success 那一刻，窗口从宽屏里一扇扇弹出来，飞到房间各处悬停 ——
// 坐标是房间局部坐标；ry 让窗口微微转向房间中央
const SRC = new T.Vector3(-3, 1.35, -2.0);
const WINS = [
  { id: 'log', x: -4.55, y: 2.28, z: -2.55, w: 1.12, h: 0.7, ry: 0.22, title: 'git log' },
  { id: 'deploy', x: -6.0, y: 2.36, z: -2.25, w: 1.0, h: 0.5, ry: 0.3, title: 'deploy' },
  { id: 'graph', x: -0.3, y: 2.2, z: -2.45, w: 1.1, h: 0.56, ry: -0.12, title: 'build time' },
  { id: 'check', x: 1.7, y: 2.6, z: -2.75, w: 1.24, h: 0.62, ry: -0.22, title: 'checklist' },
  { id: 'diff', x: 0.95, y: 1.6, z: -0.55, w: 0.98, h: 0.64, ry: -0.38, title: 'room.ts — diff' },
];
const WIN_PPU = 420, WIN_FLY = 0.95, WIN_AT = 3.05, WIN_GAP = 0.17, RETRACT = 0.7;
const CAM_END = 8.4;
const sm = (a, b, x) => clamp01((x - a) / (b - a));
const backOut = (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
const MONO = (px) => `${px}px Menlo, Consolas, monospace`;
function drawWin(g, W, H, win, s) {
  // s：{ ticks 0..3, live, glow }
  g.fillStyle = '#06140d'; g.fillRect(0, 0, W, H);
  const bar = Math.round(H * 0.17), fs = Math.round(H * 0.105), pad = Math.round(H * 0.07);
  g.fillStyle = '#0f3021'; g.fillRect(0, 0, W, bar);
  for (let i = 0; i < 3; i++) { g.fillStyle = ['#3e7a55', '#2f6145', '#244d37'][i]; g.beginPath(); g.arc(bar * 0.55 + i * bar * 0.55, bar / 2, bar * 0.16, 0, 7); g.fill(); }
  g.font = MONO(Math.round(bar * 0.52)); g.fillStyle = '#8fd0a2'; g.textBaseline = 'middle'; g.fillText(win.title, bar * 2.2, bar / 2);
  g.textBaseline = 'alphabetic';
  const row = (i) => bar + pad + fs + i * fs * 1.42;
  g.font = MONO(fs);
  if (win.id === 'log') {
    const L = [['a1f3e2', 'compile room 201'], ['9c0d7b', 'lamp({ warmth: .8 })'], ['51be0a', 'paint walls #16382c'], ['7d2f19', 'add desk, chair'], ['0e77c4', 'init World']];
    L.forEach(([h, m], i) => { g.fillStyle = '#5f8f70'; g.fillText('*', pad, row(i)); g.fillStyle = i === 0 ? '#e8d58c' : '#b59a5a'; g.fillText(h, pad + fs * 1.1, row(i)); g.fillStyle = i === 0 ? '#eafff0' : '#8fbf9c'; g.fillText(m, pad + fs * 5.2, row(i)); });
    if (s.live) { g.fillStyle = '#2f7a4c'; g.fillText('HEAD → main', pad + fs * 5.2 + g.measureText('compile room 201').width + fs * 0.6, row(0)); }
  } else if (win.id === 'deploy') {
    g.fillStyle = s.live ? '#9dffb8' : '#3b6a4f'; g.beginPath(); g.arc(pad + fs * 0.45, row(0) - fs * 0.35, fs * 0.36, 0, 7); g.fill();
    g.fillStyle = s.live ? '#eafff0' : '#6fa883'; g.fillText(s.live ? '201  LIVE' : '201  pending', pad + fs * 1.3, row(0));
    g.fillStyle = '#6fa883'; g.fillText(s.live ? 'lit · 0 errors' : 'waiting…', pad + fs * 1.3, row(1));
  } else if (win.id === 'graph') {
    // 构建耗时一路下降的折线
    const x0 = pad, x1 = W - pad, y0 = bar + pad * 1.2, y1 = H - pad - fs * 1.1, N = 14;
    g.strokeStyle = '#1d3f2c'; g.lineWidth = Math.max(1, H * 0.006);
    for (let i = 0; i <= 3; i++) { const y = y0 + (y1 - y0) * i / 3; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
    g.beginPath();
    for (let i = 0; i < N; i++) { const v = 0.88 - 0.62 * (i / (N - 1)) + 0.12 * Math.sin(i * 2.3) * (1 - i / N); const x = x0 + (x1 - x0) * i / (N - 1), y = y0 + (y1 - y0) * (1 - v); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.strokeStyle = '#9dffb8'; g.lineWidth = Math.max(2, H * 0.014); g.lineJoin = 'round'; g.stroke();
    g.fillStyle = '#9dffb8'; g.beginPath(); g.arc(x1, y0 + (y1 - y0) * (1 - 0.26), H * 0.022, 0, 7); g.fill();
    g.font = MONO(Math.round(fs * 0.9)); g.fillStyle = '#eafff0'; g.fillText('2.31s', x0, H - pad * 0.9); g.fillStyle = '#e8d58c'; g.fillText('▼ 38%', x0 + fs * 3.6, H - pad * 0.9);
  } else if (win.id === 'check') {
    const L = ['测试通过  128/128', '构建完成  2.31s', '点亮房间  201'];
    g.font = `${fs}px "PingFang SC", Menlo, sans-serif`;
    L.forEach((m, i) => {
      const y = row(i) + fs * 0.1, on = i < s.ticks, bx = pad, bs = fs * 0.95;
      g.strokeStyle = on ? '#9dffb8' : '#3b6a4f'; g.lineWidth = Math.max(2, fs * 0.1); g.strokeRect(bx, y - bs * 0.85, bs, bs);
      if (on) { g.beginPath(); g.moveTo(bx + bs * 0.2, y - bs * 0.38); g.lineTo(bx + bs * 0.42, y - bs * 0.14); g.lineTo(bx + bs * 0.82, y - bs * 0.7); g.stroke(); }
      g.fillStyle = on ? '#eafff0' : '#5f8f70'; g.fillText(m, bx + bs * 1.6, y);
    });
  } else if (win.id === 'diff') {
    const L = [['#9dffb8', '+ export default room.compile();'], ['#d99a6a', '- room.render(); // 手动渲染'], ['#9dffb8', '+ room.light = lamp(.8);'], ['#6fa883', '  room.add(desk, chair);']];
    g.font = MONO(Math.round(fs * 0.92));
    L.forEach(([c, m], i) => { if (c !== '#6fa883') { g.fillStyle = c === '#9dffb8' ? '#0f2d1d' : '#2d1d12'; g.fillRect(0, row(i) - fs * 0.95, W, fs * 1.3); } g.fillStyle = c; g.fillText(m, pad, row(i)); });
    g.fillStyle = '#9dffb8'; g.fillText('+42', W - pad - fs * 4.3, H - pad); g.fillStyle = '#d99a6a'; g.fillText('−7', W - pad - fs * 1.6, H - pad);
  }
  // 边框：编译完成那一下亮一拍
  g.strokeStyle = s.glow > 0.05 ? `rgba(220,255,230,${0.55 + 0.45 * s.glow})` : '#3f8a5a';
  g.lineWidth = Math.max(2, H * (0.012 + 0.02 * s.glow)); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
}
// 机柜正面：8 台服务器，指示灯随扫描线自下而上被点亮，之后按各自节奏闪
function drawRack(g, W, H, seed, lit, now) {
  g.fillStyle = '#050d09'; g.fillRect(0, 0, W, H);
  const N = 8, uh = H / N;
  for (let i = 0; i < N; i++) {
    const y = H - (i + 1) * uh, on = lit[i];
    g.fillStyle = '#0c1f15'; g.fillRect(W * 0.04, y + uh * 0.06, W * 0.92, uh * 0.88);
    g.fillStyle = '#163526'; for (let v = 0; v < 6; v++) g.fillRect(W * 0.5 + v * W * 0.065, y + uh * 0.28, W * 0.03, uh * 0.44);
    g.font = MONO(Math.round(uh * 0.2)); g.fillStyle = on ? '#6fa883' : '#2a4a36'; g.textBaseline = 'middle';
    g.fillText(`gpu-${seed}${i}`, W * 0.1, y + uh * 0.32);
    for (let k = 0; k < 4; k++) {
      const h = Math.sin((i * 7 + k * 13 + seed * 31) * 12.9898 + Math.floor(now * (3 + k)) * 78.233) * 43758.5453, blink = h - Math.floor(h) > 0.35;
      g.fillStyle = !on ? (k === 0 ? '#5a3a1c' : '#13281c') : k === 3 ? (blink ? '#f0b27a' : '#4a3418') : blink ? '#9dffb8' : '#1f4a31';
      g.fillRect(W * 0.1 + k * W * 0.085, y + uh * 0.6, W * 0.05, uh * 0.14);
    }
  }
}

const rainVert = /* glsl */`
varying vec2 vUv; varying float vY;
void main(){ vUv = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const rainFrag = /* glsl */`
uniform sampler2D tGlyphs;
uniform float uGlyphCount, uLumCount, uTime, uTR, uRain, uDensity, uBottom, uTop, uBlock;
uniform vec2 uGrid;
varying vec2 vUv; varying float vY;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  if (uRain <= 0.0) discard;
  vec2 g = vUv * uGrid, cell = floor(g), local = fract(g);
  float row = uGrid.y - 1.0 - cell.y;                    // 自上而下
  float h1 = hash(vec2(cell.x, 1.7)), h2 = hash(vec2(cell.x, 9.1)), h3 = hash(vec2(cell.x, 4.3));
  if (h3 > uDensity) discard;
  float tt = uTR - h2 * 1.1;                              // 每列错开出发：帘子是一点点垂下来的
  if (tt < 0.0) discard;
  float speed = 7.0 + h1 * 9.0, L = 8.0 + h2 * 10.0, period = uGrid.y + L + h1 * 6.0;
  float head = mod(tt * speed, period);
  if (tt * speed < period) head = tt * speed;
  float d = head - row;
  if (d < 0.0 || d > L) discard;
  float I = 1.0 - d / L, isHead = step(d, 1.0);
  float scrN = uGlyphCount - uLumCount - 4.0;
  float gi = uLumCount + 4.0 + floor(hash(cell + floor(uTime * mix(4.0, 22.0, isHead) + h1 * 9.0)) * scrN);
  float m = texture2D(tGlyphs, vec2((gi + clamp(local.x, 0.05, 0.95)) / uGlyphCount, local.y)).r;
  vec3 fg = mix(vec3(0.10, 0.85, 0.36), vec3(1.4, 1.75, 1.5), isHead) * (0.55 + 0.9 * I);
  vec3 bg = vec3(0.004, 0.02, 0.012);
  float fade = smoothstep(uBottom, uBottom + 0.6, vY) * smoothstep(uTop + 0.05, uTop - 0.25, vY);
  float a = max(uBlock * (0.35 + 0.5 * I), m) * uRain * fade;   // uBlock=0：楼下是空的，只留字本身
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(bg, fg, m), a);
}`;

export const compile = {
  screens: [], t: null, frozen: false, compiled: store.get('apt-201') === '1', group: null, cursor: null, rain: null,
  _blink: -1,
  // rooms.js 在家具阶段调用：屏幕面板（合批后贴图仍可更新）
  screen(p, x, y, z, w, h, kind) {
    const ppu = 560, c = document.createElement('canvas');
    c.width = Math.round(w * ppu); c.height = Math.round(h * ppu);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, ...EXEMPT });
    mat.userData.noShadow = true;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); p.add(m);
    this.screens.push({ kind, g: c.getContext('2d'), W: c.width, H: c.height, tex });
    return m;
  },
  // 合批之后：光标和字符雨单独挂在 201 上（不参与合批、不参与点选）
  attach(room, glyphTex) {
    this.group = room;
    const cur = new T.Mesh(new T.PlaneGeometry(0.11, 0.34), new T.MeshBasicMaterial({ color: '#b9ffcb', side: T.DoubleSide, ...EXEMPT }));
    cur.position.set(0.4, 1.5, 0); cur.raycast = () => {}; room.add(cur); this.cursor = cur;
    // 字符雨：贴着 201 剖切边外侧的一块竖直面板，从楼板下沿落到 101 楼面
    const top = -0.16, bottom = -H + 0.04, w = ROOM.x1 - ROOM.x0 - 0.1, h = top - bottom;
    const cols = Math.round(w / 0.27), rows = Math.round(h / 0.36);
    const geo = new T.PlaneGeometry(w, h); geo.translate(ROOM.cx, (top + bottom) / 2, 0);
    const mat = new T.ShaderMaterial({
      vertexShader: rainVert, fragmentShader: rainFrag, transparent: true, depthWrite: false, side: T.DoubleSide,
      uniforms: {
        tGlyphs: { value: glyphTex }, uGlyphCount: { value: GLYPHS.all.length }, uLumCount: { value: GLYPHS.lum.length },
        uTime: { value: 0 }, uTR: { value: 0 }, uRain: { value: 0 }, uDensity: { value: 0 }, uBottom: { value: bottom }, uTop: { value: top }, uBlock: { value: 1 },
        uGrid: { value: new T.Vector2(cols, rows) },
      },
    });
    const rain = new T.Mesh(geo, mat); rain.position.z = ROOM.z1 + 0.14; rain.raycast = () => {}; rain.frustumCulled = false; rain.renderOrder = 2;
    room.add(rain); this.rain = rain;
    // 悬浮窗：独立网格，写 alpha=0（和屏幕一样跳过字符化，字保持清晰）
    this.wins = WINS.map((win) => {
      const c = document.createElement('canvas'); c.width = Math.round(win.w * WIN_PPU); c.height = Math.round(win.h * WIN_PPU);
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const m = new T.Mesh(new T.PlaneGeometry(win.w, win.h), new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, ...EXEMPT }));
      m.visible = false; room.add(m);
      // 飞行轨迹：一条从屏幕拉出来的细线，落位后淡掉
      const lg = new T.BufferGeometry().setFromPoints([SRC, SRC]);
      const trail = new T.Line(lg, new T.LineBasicMaterial({ color: '#c9ffd8', transparent: true, opacity: 0 }));
      trail.visible = false; trail.frustumCulled = false; trail.raycast = () => {}; room.add(trail);
      const to = new T.Vector3(win.x, win.y, win.z), ctrl = SRC.clone().lerp(to, 0.5).add(new T.Vector3(0, 0.75, 0.35));
      return { win, m, g: c.getContext('2d'), W: c.width, H: c.height, tex, trail, to, ctrl, key: '' };
    });
    // 机柜指示灯面板
    this.racks = [1.25, 2.15].map((x, i) => {
      const c = document.createElement('canvas'); c.width = 280; c.height = 760;
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const m = new T.Mesh(new T.PlaneGeometry(0.66, 1.9), new T.MeshBasicMaterial({ map: tex, ...EXEMPT }));
      m.position.set(x, 1.05, -2.835); room.add(m);
      return { m, g: c.getContext('2d'), W: c.width, H: c.height, tex, seed: i, key: '' };
    });
    // 点选区：两块屏幕（合批后原网格不在了，用不可见的面片代替）
    const hitMat = new T.MeshBasicMaterial({ visible: false });
    this.hits = [[-3, 1.44, 0.82], [-1.4, 0.66, 1.24]].map(([x, w, h]) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), hitMat); m.position.set(x, 1.35, -2.08); room.add(m); return m; });
    this._tmp = new T.Vector3();
    this.redraw(0, true);
  },
  play(delay = 0) { this.pre = this.compiled; this.t = -delay; this.frozen = false; },
  freeze(t) { this.t = t; this.frozen = true; this.pre = false; },
  reset(compiled) { this.t = null; this.frozen = false; this.pre = false; this.compiled = compiled; },
  get playing() { return this.t != null && !this.frozen; },
  // 镜头交还之后（字符雨还在落）就可以再点
  get ready() { return !!this.group && !(this.playing && this.t < CAM_END); },
  // 镜头接管（w=权重）：推到两块屏幕前看那一行代码 → build success 时随窗口弹出拉开成整间房 → 播完交还
  cam(aspect, mobile) {
    const t = this.t; if (t == null || t < 0) return null;
    const w = ease(sm(0, 1.0, t)) * (1 - ease(sm(6.6, CAM_END, t)));
    if (w <= 0) return null;
    const close = { target: new T.Vector3(-2.25, 1.36, -2.08), dir: new T.Vector3(0.1, 0.16, 1).normalize(), half: mobile ? 1.5 / aspect : Math.max(0.62, 1.75 / aspect) };
    const drift = sm(4.4, 6.8, t);
    const hero = { target: new T.Vector3(-2.2, 1.35, -0.6), dir: new T.Vector3(0.12 + 0.14 * drift, 0.32 + 0.06 * drift, 1).normalize(), half: mobile ? Math.max(3.8, 6.4 / aspect) : Math.max(3.4, 7.6 / aspect) };
    const k = ease(sm(2.62, 4.5, t));
    return { w, target: close.target.lerp(hero.target, k), dir: close.dir.lerp(hero.dir, k).normalize(), half: close.half + (hero.half - close.half) * k };
  },
  // 点屏幕 / 悬浮窗 → 重新编译（编译进行中不响应）
  pick(ray) {
    if (!this.ready) return false;
    return ray.intersectObjects([...this.hits, ...this.wins.filter((w) => w.m.visible).map((w) => w.m)], false).length > 0;
  },
  hover(ray) { return this.ready && ray.intersectObjects([...this.hits, ...this.wins.filter((w) => w.m.visible).map((w) => w.m)], false).length > 0; },
  // 编译线（房间局部高度）
  line() {
    const t = this.t;
    if (t == null) return this.compiled ? 99 : -99;
    if (t < TL.scanStart) return -99;
    if (t > TL.scanStart + TL.scanDur) return 99;
    return LINE_FROM + (LINE_TO - LINE_FROM) * ease((t - TL.scanStart) / TL.scanDur);
  },
  glow() {
    const t = this.t;
    if (t == null) return this.compiled ? 1 : 0.7;
    if (t < TL.flash) return 0.8 + 0.2 * clamp01((t - TL.scanStart) / TL.scanDur);
    return 1 + 0.9 * Math.exp(-(t - TL.flash) * 2.2);
  },
  rainState() {
    const t = this.t;
    if (t == null || t < TL.rainStart) return { a: 0, d: 0, tr: 0 };
    const tr = t - TL.rainStart;
    const d = t < TL.rainPeak ? 0.35 + 0.65 * clamp01((t - TL.rainStart) / (TL.rainPeak - TL.rainStart))
      : t < TL.rainHold ? 1 : 1 - 0.85 * clamp01((t - TL.rainHold) / (TL.rainThin - TL.rainHold));
    const a = 1 - clamp01((t - TL.rainThin) / (TL.end - TL.rainThin));
    return { a, d, tr };
  },
  update(dt, now, { rainBottom = null, block = 1 } = {}) {
    if (!this.group) return;
    if (this.playing) {
      this.t += dt;
      if (this.t >= TL.scanStart + TL.scanDur && !this.compiled) { this.compiled = true; store.set('apt-201', '1'); }
      if (this.t >= TL.end) this.t = null;
    }
    const t = this.t;
    // 光标：只在开场出现——从房间前沿飞进宽屏并缩没（待机时不再悬在房间中央）
    const cur = this.cursor, home = new T.Vector3(0.4, 1.5, ROOM.z1 - 0.6), dest = new T.Vector3(-3, 1.35, -2.06);
    if (t != null && t >= 0 && t < TL.fly) {
      const e = ease(t / TL.fly);
      cur.position.lerpVectors(home, dest, e); cur.position.y += Math.sin(Math.PI * e) * 0.5;
      cur.scale.setScalar(1 - 0.85 * e); cur.visible = true;
    } else cur.visible = false;
    const r = this.rainState(), u = this.rain.material.uniforms;
    u.uTime.value = now; u.uTR.value = r.tr; u.uRain.value = r.a; u.uDensity.value = r.d; u.uBottom.value = rainBottom ?? 0; u.uBlock.value = block;
    // rainBottom=null：楼下没东西可落（单间视图），不放字符雨，免得字悬在纸面上
    this.rain.visible = r.a > 0 && rainBottom != null;
    this.poseWins(now);
    this.redraw(now);
  },
  // 由时间算出每扇窗的位置：待机（未编译）藏在屏幕里；重播时先被吸回屏幕；build success 后依次弹出、落位、轻轻浮动
  poseWins(now) {
    const t = this.t, line = this.line(), glow = this.glow() - 1;
    this.wins.forEach((o, i) => {
      let u;
      if (t == null) u = this.compiled ? 1 : 0;
      else if (t < 0) u = this.pre ? 1 : 0;
      else if (this.pre && t < RETRACT) u = 1 - ease(t / RETRACT);
      else u = sm(WIN_AT + i * WIN_GAP, WIN_AT + i * WIN_GAP + WIN_FLY, t);
      const m = o.m, vis = u > 0.002;
      m.visible = vis;
      const flying = vis && u < 1 && t != null && t >= 0;
      o.trail.visible = flying;
      if (!vis) return;
      // 二次贝塞尔：从屏幕向观众一侧拱出去再落到停靠点
      const e = ease(u), a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e;
      m.position.set(SRC.x * a + o.ctrl.x * b + o.to.x * c, SRC.y * a + o.ctrl.y * b + o.to.y * c, SRC.z * a + o.ctrl.z * b + o.to.z * c);
      m.position.y += u >= 1 ? Math.sin(now * 1.1 + i * 1.7) * 0.025 : 0;
      m.scale.setScalar(Math.max(0.04, Math.min(1.08, backOut(u))));
      m.rotation.set(0, o.win.ry * e, (1 - e) * 0.5 * (i % 2 ? 1 : -1));
      if (flying) {
        const p = o.trail.geometry.attributes.position; p.setXYZ(1, m.position.x, m.position.y, m.position.z); p.needsUpdate = true;
        o.trail.material.opacity = 0.75 * Math.sin(Math.PI * u);
      }
      // 内容：勾选进度跟着扫描线走，LIVE 跟着编译完成
      const ticks = t == null ? (this.compiled ? 3 : 0) : t < 0 ? (this.pre ? 3 : 0) : line > 2.2 ? 3 : line > 1.0 ? 2 : line > -0.2 ? 1 : 0;
      const live = t == null ? this.compiled : t < 0 ? this.pre : t >= TL.scanStart + TL.scanDur;
      const gl = t != null && t >= TL.flash ? Math.round(Math.max(0, glow / 0.9) * 8) / 8 : 0;
      const key = `${ticks}${live}${gl}`;
      if (key !== o.key) { o.key = key; drawWin(o.g, o.W, o.H, o.win, { ticks, live, glow: gl }); o.tex.needsUpdate = true; }
    });
    // 机柜：扫描线经过哪一台，哪一台亮；指示灯 8Hz 刷新
    const tick = Math.floor(now * 8);
    for (const r of this.racks) {
      const lit = []; for (let i = 0; i < 8; i++) lit.push(line > 0.1 + (i + 0.5) * 1.9 / 8);
      const key = lit.join('') + (lit.some(Boolean) ? tick : '');
      if (key !== r.key) { r.key = key; drawRack(r.g, r.W, r.H, r.seed, lit, now); r.tex.needsUpdate = true; }
    }
  },
  redraw(now, force = false) {
    const t = this.t, caretOn = (now % 1.06) < 0.6;
    const blinkKey = (t != null && t >= 0 && t < TL.scanStart + 0.3) ? Math.floor(now * 30) : caretOn ? 1 : 0;
    if (!force && blinkKey === this._blink) return;
    this._blink = blinkKey;
    let typed, done, k;
    if (t == null || t < 0) {
      const ready = this.compiled && t == null;
      typed = ready ? TOTAL : PRE; done = ready; k = ready ? 2 : -1;
    } else {
      // 只打最后一行：export default room.compile(); —— 一行代码，编译整个房间
      typed = t < TL.fly ? PRE : Math.round(PRE + (TOTAL - PRE) * clamp01((t - TL.fly) / (TL.typeEnd - TL.fly - 0.6)));
      done = t >= TL.typeEnd; k = t < TL.fly + 0.4 ? -1 : t < TL.typeEnd ? clamp01((t - TL.fly - 0.4) / (TL.typeEnd - TL.fly - 0.6)) : 2;
    }
    for (const s of this.screens) {
      if (s.kind === 'wide') drawEditor(s.g, s.W, s.H, Math.min(typed, TOTAL), done, caretOn || (t != null && t > 0 && t < TL.typeEnd));
      else drawTerminal(s.g, s.W, s.H, k, caretOn);
      s.tex.needsUpdate = true;
    }
  },
};
