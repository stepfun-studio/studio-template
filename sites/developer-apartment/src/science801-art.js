// 801 科学家 · 画布与数据：粉笔公式墙（含 9 个星座符号的坐标）、地面网格、星图墙、光谱墙、蛋白质（折叠 / 展开两套坐标）、显示器画面
import * as T from 'three';
import { R, COL, canvas, tex, paint, hash, clamp01, ease, lerp } from './science801-kit.js';

const CHALK = '"Chalkboard SE","Chalkboard","Marker Felt","Comic Sans MS",cursive';
const MONO = 'ui-monospace,"SF Mono",Menlo,monospace';

// ——— 粉笔公式墙：整面后墙（10.88 × 3.2 m）———
export const BOARD = { w: 2560, h: 752 };
export const SYMBOLS = ['ψ', 'ℏ', '∇', 'Λ', 'π', 'λ', 'Ω', '∞', 'Σ'];
// 画布像素 → 房间坐标（墙面上）
export const boardToRoom = (px, py) => [R.x0 + (px / BOARD.w) * (R.x1 - R.x0), R.h * (1 - py / BOARD.h)];

function layout(g, mode) {
  const marks = {};
  const glowOn = mode === 'glow';
  const ink = glowOn ? '#bff6ff' : 'rgba(232,238,234,.9)';
  const w = (str, x, y, size, opt = {}) => {
    g.font = `${opt.weight || 400} ${size}px ${CHALK}`; g.fillStyle = opt.color || ink; g.textBaseline = 'alphabetic';
    g.save(); g.translate(x, y); g.rotate(opt.rot || 0);
    g.fillText(str, 0, 0);
    for (const s of opt.mark || []) {
      const i = str.indexOf(s); if (i < 0 || marks[s]) continue;
      const x0 = g.measureText(str.slice(0, i)).width, sw = g.measureText(s).width;
      const c = Math.cos(opt.rot || 0), sn = Math.sin(opt.rot || 0), lx = x0 + sw / 2, ly = -size * 0.34;
      marks[s] = { x: x + lx * c - ly * sn, y: y + lx * sn + ly * c, size };
    }
    g.restore();
    g.font = `${opt.weight || 400} ${size}px ${CHALK}`;
    return g.measureText(str).width;
  };
  const sup = (str, x, y, size) => w(str, x, y - size * 0.55, size * 0.6);
  const stroke = (fn, lw = 4) => { g.strokeStyle = ink; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); fn(); g.stroke(); };
  // 左上（桌子上方）
  w('F = G m₁m₂ / r²', 60, 110, 46);
  w('PV = nRT', 90, 205, 44);
  w('dN/dt = −λN', 70, 300, 42);
  // A 行
  let x = w('iℏ ∂ψ/∂t = Ĥψ', 820, 112, 66, { mark: ['ℏ', 'ψ'] });
  w('E = mc²', 1520, 120, 92, { weight: 600 });
  const ex = 1960 + w('e', 1960, 112, 66); sup('iπ', ex, 112, 66); w('+ 1 = 0', ex + 64, 112, 66);
  // B 行
  w('Rμν − ½R gμν + Λ gμν = 8πG/c⁴ Tμν', 760, 228, 50, { mark: ['Λ'] });
  w('λ = h / p', 2040, 236, 62, { mark: ['λ'] });
  // C 行
  w('∇ · E = ρ / ε₀', 900, 340, 54, { mark: ['∇'] });
  w('∇ × B = μ₀J + μ₀ε₀ ∂E/∂t', 1290, 340, 44);
  const gx = 1900; w('ΔG = ΔH − TΔS', gx, 352, 54);
  stroke(() => g.ellipse(gx + 175, 334, 210, 52, -0.03, 0, Math.PI * 2), 3.5);
  w('← 折叠 = 能量最低', gx + 60, 420, 34, { rot: 0.02 });
  // D 行
  w('Σ 1/n² = π²/6', 860, 462, 58, { mark: ['Σ', 'π'] });
  w('∫₀^∞ e^(−x²) dx = √π / 2', 1300, 470, 50, { mark: ['∞'] });
  // E 行
  w('Ω_m + Ω_Λ ≈ 1', 900, 580, 54, { mark: ['Ω'] });
  w('S = k_B ln W', 1340, 586, 50);
  w('5′–ATG CGT ACC TGA–3′', 1720, 590, 40);
  w('why?!', 2310, 520, 40, { rot: -0.12 });
  // 图：正弦波
  stroke(() => { for (let i = 0; i <= 120; i++) { const px = 2120 + i * 3.2, py = 410 + Math.sin(i * 0.16) * 30 * Math.exp(-i / 160); i ? g.lineTo(px, py) : g.moveTo(px, py); } });
  // 椭圆轨道 + 太阳
  stroke(() => g.ellipse(2270, 670, 150, 52, 0.12, 0, Math.PI * 2));
  stroke(() => g.arc(2210, 664, 12, 0, Math.PI * 2)); stroke(() => g.arc(2405, 690, 7, 0, Math.PI * 2));
  // 苯环
  stroke(() => { for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6, px = 780 + Math.cos(a) * 54, py = 676 + Math.sin(a) * 54; i ? g.lineTo(px, py) : g.moveTo(px, py); } });
  stroke(() => g.arc(780, 676, 32, 0, Math.PI * 2), 3);
  // 费曼图
  stroke(() => { g.moveTo(1180, 640); g.lineTo(1250, 680); g.moveTo(1180, 720); g.lineTo(1250, 680); g.moveTo(1390, 680); g.lineTo(1460, 640); g.moveTo(1390, 680); g.lineTo(1460, 720); });
  stroke(() => { for (let i = 0; i <= 40; i++) { const px = 1250 + i * 3.5, py = 680 + Math.sin(i * 0.9) * 9; i ? g.lineTo(px, py) : g.moveTo(px, py); } }, 3);
  w('γ', 1308, 660, 30);
  // 指数坐标
  stroke(() => { g.moveTo(1560, 610); g.lineTo(1560, 720); g.lineTo(1720, 720); });
  stroke(() => { for (let i = 0; i <= 40; i++) { const px = 1565 + i * 3.8, py = 715 - Math.exp(i / 10) * 1.8; i ? g.lineTo(px, py) : g.moveTo(px, py); } }, 3);
  // 双螺旋草图（右上）
  stroke(() => { for (let i = 0; i <= 60; i++) { const py = 60 + i * 4.2, px = 2440 + Math.sin(i * 0.2) * 40; i ? g.lineTo(px, py) : g.moveTo(px, py); } }, 3);
  stroke(() => { for (let i = 0; i <= 60; i++) { const py = 60 + i * 4.2, px = 2440 - Math.sin(i * 0.2) * 40; i ? g.lineTo(px, py) : g.moveTo(px, py); } }, 3);
  stroke(() => { for (let i = 2; i < 60; i += 5) { const py = 60 + i * 4.2, d = Math.sin(i * 0.2) * 40; g.moveTo(2440 + d, py); g.lineTo(2440 - d, py); } }, 2);
  // 散落的小记号
  w('0.34 nm', 2380, 350, 30); w('k_B T', 1080, 690, 30); w('?', 2010, 690, 60); w('c = 299 792 458', 2060, 478, 28);
  return marks;
}

export function boardTextures() {
  const { w, h } = BOARD;
  // 粉笔层：单独画，再用噪点擦出粉笔颗粒
  const ch = canvas(w, h), cg = ch.getContext('2d');
  const marks = layout(cg, 'chalk');
  cg.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 60000; i++) { cg.fillStyle = `rgba(0,0,0,${0.25 + hash(i) * 0.6})`; cg.fillRect(hash(i + 1) * w, hash(i + 2) * h, 1 + hash(i + 3) * 2.5, 1 + hash(i + 4) * 1.5); }
  const base = paint(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d171b'); gr.addColorStop(1, '#091115'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // 擦过的粉笔灰
    for (let i = 0; i < 26; i++) {
      const x = hash(i + 50) * w, y = hash(i + 51) * h, r = 120 + hash(i + 52) * 260;
      const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(200,220,220,.05)'); rg.addColorStop(1, 'rgba(200,220,220,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(210,225,225,${0.02 + hash(i + 70) * 0.03})`; g.lineWidth = 30 + hash(i + 71) * 40; g.beginPath(); const x = hash(i + 72) * w, y = hash(i + 73) * h; g.moveTo(x, y); g.lineTo(x + 200 + hash(i + 74) * 300, y + (hash(i + 75) - 0.5) * 60); g.stroke(); }
    g.drawImage(ch, 0, 0);
    // 粉笔槽
    g.fillStyle = '#152229'; g.fillRect(0, h - 14, w, 14);
  });
  // 发光层：同一份公式，青白色 + 光晕（透明底，叠加混合）
  const glowTex = paint(w, h, (g) => { g.shadowColor = '#5fe3f0'; g.shadowBlur = 22; layout(g, 'glow'); g.shadowBlur = 8; layout(g, 'glow'); });
  return { base, glow: glowTex, marks };
}

// ——— 地面：黑底青色网格（100 px / m）———
export function floorTex() {
  const W = R.x1 - R.x0, D = R.zf - R.zb, k = 100, S = 1.6; // 按 100px/m 作画，1.6 倍超采样
  return paint(Math.round(W * k * S), Math.round(D * k * S), (g, w, h) => {
    g.scale(S, S); w /= S; h /= S;
    g.fillStyle = '#060b10'; g.fillRect(0, 0, w, h);
    const rg = g.createRadialGradient(w * 0.45, h * 0.45, 0, w * 0.45, h * 0.45, w * 0.6); rg.addColorStop(0, 'rgba(40,110,140,.16)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    for (let i = 0; i * 25 <= w; i++) { g.strokeStyle = i % 4 === 0 ? 'rgba(95,227,240,.34)' : 'rgba(95,227,240,.12)'; g.lineWidth = i % 4 === 0 ? 2 : 1; g.beginPath(); g.moveTo(i * 25 + 0.5, 0); g.lineTo(i * 25 + 0.5, h); g.stroke(); }
    for (let j = 0; j * 25 <= h; j++) { g.strokeStyle = j % 4 === 0 ? 'rgba(95,227,240,.34)' : 'rgba(95,227,240,.12)'; g.lineWidth = j % 4 === 0 ? 2 : 1; g.beginPath(); g.moveTo(0, j * 25 + 0.5); g.lineTo(w, j * 25 + 0.5); g.stroke(); }
    g.fillStyle = 'rgba(158,219,222,.45)'; g.font = `14px ${MONO}`;
    for (let i = 0; i * 100 <= w; i++) g.fillText(`${(i - 5).toFixed(0)}m`, i * 100 + 4, h - 6);
  });
}

// ——— 左墙：星图（赤经赤纬网 + 星座连线）———
export function starChartTex() {
  const W = R.zf - R.zb, k = 200;
  return paint(Math.round(W * k), Math.round(R.h * k), (g, w, h) => {
    g.fillStyle = '#070d14'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(74,134,255,.22)'; g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) { g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = h * 0.9 - i * 70 - Math.sin(x / w * Math.PI) * 120 * (1 - i / 12); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    for (let i = 0; i < 12; i++) { g.beginPath(); const x0 = i * w / 11; g.moveTo(x0, h); g.quadraticCurveTo(w / 2 + (x0 - w / 2) * 0.5, h * 0.2, w / 2 + (x0 - w / 2) * 0.25, 0); g.stroke(); }
    for (let i = 0; i < 700; i++) { const r = hash(i) ** 6 * 3.2 + 0.6; g.fillStyle = `rgba(220,240,255,${0.3 + hash(i + 1) * 0.6})`; g.beginPath(); g.arc(hash(i + 2) * w, hash(i + 3) * h, r, 0, 7); g.fill(); }
    const cons = [[[220, 160], [300, 130], [390, 150], [460, 120], [520, 190], [610, 210], [600, 300]], [[900, 420], [960, 360], [1040, 380], [1100, 300], [1010, 260], [960, 360]], [[1200, 130], [1290, 180], [1360, 140], [1300, 250], [1250, 330]], [[300, 470], [360, 520], [450, 500], [520, 560]]];
    g.strokeStyle = 'rgba(95,227,240,.5)'; g.lineWidth = 2;
    for (const c of cons) { g.beginPath(); c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); for (const [x, y] of c) { g.fillStyle = '#e8f6ff'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }
    g.fillStyle = 'rgba(158,219,222,.75)'; g.font = `22px ${MONO}`;
    [['URSA MAJOR', 230, 110], ['CASSIOPEIA', 920, 470], ['ORION', 1210, 380], ['LYRA', 300, 600]].forEach(([s, x, y]) => g.fillText(s, x, y));
    g.font = `18px ${MONO}`; g.fillStyle = 'rgba(158,219,222,.45)';
    for (let i = 0; i < 8; i++) g.fillText(`${i * 3}h`, 30 + i * 190, h - 14);
    g.fillText('EPOCH J2000.0 · STAR CHART', 30, 30);
  });
}
// ——— 右墙实墙：光谱 + 哈勃图 ———
export function spectrumTex(wm, hm) {
  const k = 200;
  return paint(Math.round(wm * k), Math.round(hm * k), (g, w, h) => {
    g.fillStyle = '#070d14'; g.fillRect(0, 0, w, h);
    const y0 = h * 0.38, x0 = 80, x1 = w - 80;
    const sg = g.createLinearGradient(x0, 0, x1, 0);
    ['#3b1f7a', '#2346c9', '#21a7d8', '#3ad08a', '#e8e05a', '#f09a3e', '#d6413b', '#4a1414'].forEach((c, i, a) => sg.addColorStop(i / (a.length - 1), c));
    g.globalAlpha = 0.75; g.fillStyle = sg; g.fillRect(x0, y0 - 60, x1 - x0, 120); g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,.85)'; for (const f of [0.12, 0.31, 0.33, 0.52, 0.71, 0.86]) g.fillRect(x0 + (x1 - x0) * f, y0 - 60, 4, 120);
    g.fillStyle = 'rgba(158,219,222,.7)'; g.font = `22px ${MONO}`; g.fillText('H-α  656.3 nm   ·   Na D  589 nm   ·   Ca K  393 nm', x0, y0 - 80);
    g.strokeStyle = 'rgba(95,227,240,.6)'; g.lineWidth = 2; const gy = h - 80, gx = x0;
    g.beginPath(); g.moveTo(gx, h * 0.55); g.lineTo(gx, gy); g.lineTo(x1, gy); g.stroke();
    for (let i = 0; i < 40; i++) { const px = gx + 20 + hash(i) * (x1 - gx - 40), py = gy - ((px - gx) / (x1 - gx)) * (gy - h * 0.58) + (hash(i + 9) - 0.5) * 40; g.fillStyle = '#e8f6ff'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(240,196,99,.8)'; g.beginPath(); g.moveTo(gx, gy); g.lineTo(x1, h * 0.58); g.stroke();
    g.fillStyle = 'rgba(158,219,222,.7)'; g.fillText('v = H₀ d', x1 - 140, h * 0.58 - 14);
  });
}

// ——— 蛋白质：76 个残基（泛素 1UBQ 的拓扑：β 发夹 + α 螺旋 + 混合 β 片层）———
// fold：折叠态 Cα 坐标（Å 量级）；coil：展开的随机卷曲；ss：二级结构 'E' 片层 'H' 螺旋 'L' 环
export const PROTEIN = (() => {
  const N = 76, fold = new Array(N), ss = new Array(N).fill('L');
  const strand = (i0, n, slot, dir) => { for (let i = 0; i < n; i++) { fold[i0 + i] = new T.Vector3(dir * (i - (n - 1) / 2) * 3.3, (i % 2 ? 0.7 : -0.7), (slot - 2) * 4.8); ss[i0 + i] = 'E'; } };
  const helix = (i0, n, a0, ax, r = 2.3) => { const u = new T.Vector3(0, 1, 0).cross(ax).normalize(), v = ax.clone().cross(u); for (let i = 0; i < n; i++) { const a = i * (Math.PI * 2 / 3.6); fold[i0 + i] = a0.clone().addScaledVector(ax, i * 1.5).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r); ss[i0 + i] = 'H'; } };
  strand(0, 7, 1, 1); strand(9, 7, 0, -1);
  helix(22, 12, new T.Vector3(-8, 10, 4), new T.Vector3(1, 0, -0.45).normalize());
  strand(40, 5, 3, 1); strand(47, 3, 4, -1);
  helix(56, 4, new T.Vector3(7, 6.5, 9), new T.Vector3(-0.3, -0.2, 1).normalize(), 1.9);
  strand(66, 6, 2, 1);
  // 环：在两段之间用向外鼓的二次贝塞尔补齐
  const center = new T.Vector3(0, 3.5, 0);
  for (let i = 0; i < N; i++) {
    if (fold[i]) continue;
    let a = i - 1; while (a >= 0 && !fold[a]) a--;
    let b = i; while (b < N && !fold[b]) b++;
    const A = a >= 0 ? fold[a] : fold[b].clone().add(new T.Vector3(-3, -2, 2)), B = b < N ? fold[b] : fold[a].clone().add(new T.Vector3(4, -3, 3) );
    const n = (b < N ? b : N + 3) - a, mid = A.clone().add(B).multiplyScalar(0.5), out = mid.clone().sub(center).normalize().multiplyScalar(A.distanceTo(B) * 0.45 + 2);
    const C = mid.add(out);
    for (let k = i; k < Math.min(b, N); k++) { const t = (k - a) / n, s = 1 - t; fold[k] = A.clone().multiplyScalar(s * s).addScaledVector(C, 2 * s * t).addScaledVector(B, t * t); }
    i = b - 1;
  }
  const cf = new T.Vector3(); fold.forEach((p) => cf.add(p)); cf.divideScalar(N); fold.forEach((p) => p.sub(cf));
  // 展开态：有方向惯性的随机游走（步长 3.8 Å）
  const coil = []; let p = new T.Vector3(-55, 0, 0), d = new T.Vector3(1, 0, 0);
  for (let i = 0; i < N; i++) {
    coil.push(p.clone());
    d.add(new T.Vector3(hash(i * 3.1) - 0.5, (hash(i * 5.7) - 0.5) * 1.1, hash(i * 7.3) - 0.5).multiplyScalar(1.25)).normalize();
    d.x = Math.max(d.x, -0.2); d.normalize(); p.addScaledVector(d, 3.8);
  }
  const cc = new T.Vector3(); coil.forEach((q) => cc.add(q)); cc.divideScalar(N); coil.forEach((q) => q.sub(cc));
  // 每个残基的折叠先后：螺旋先成形，片层随后，环最后
  const delay = ss.map((s, i) => (s === 'H' ? 0.05 : s === 'E' ? 0.25 : 0.4) + hash(i + 17) * 0.3);
  return { N, fold, coil, ss, delay };
})();
// N 端 → C 端的颜色（蓝 → 青 → 白 → 金）
const RAMP = ['#4a86ff', '#5fe3f0', '#e8f6ff', '#f0c463'].map((c) => new T.Color(c));
export function rampColor(u, out = new T.Color()) { const x = clamp01(u) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(x)); return out.copy(RAMP[i]).lerp(RAMP[i + 1], x - i); }
// 残基 i 在折叠进度 p（0…1）时的位置
export function residueAt(i, p, time, out = new T.Vector3()) {
  const P = PROTEIN, k = ease(clamp01((p * 1.45 - P.delay[i]) / 0.55));
  out.copy(P.coil[i]).lerp(P.fold[i], k);
  const j = (1 - k) * 1.4 + 0.25;
  out.x += Math.sin(time * 3.1 + i * 1.7) * j; out.y += Math.sin(time * 2.7 + i * 2.3) * j; out.z += Math.sin(time * 3.7 + i * 0.9) * j;
  return out;
}

// ——— 显示器画面：蛋白质折叠可视化 + HUD ———
export const SCREEN = { w: 1024, h: 640 };
const _v = new T.Vector3(), _c = new T.Color();
export function drawScreen(c, { p = 0, time = 0, ripple = 0, idle = true }) {
  const g = c.getContext('2d'), { w, h } = SCREEN;
  g.fillStyle = '#03080d'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(95,227,240,.07)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // 投影：慢慢自转
  const P = PROTEIN, ang = time * 0.35 + 0.6, ca = Math.cos(ang), sa = Math.sin(ang), tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
  const scale = lerp(4.6, 9.2, ease(clamp01(p))), cx = w * 0.46, cy = h * 0.54;
  const pts = [];
  for (let i = 0; i < P.N; i++) {
    residueAt(i, p, time, _v);
    const x = _v.x * ca + _v.z * sa, z = -_v.x * sa + _v.z * ca, y = _v.y * ct - z * st, zz = _v.y * st + z * ct;
    pts.push([cx + x * scale, cy - y * scale, zz]);
  }
  g.lineCap = g.lineJoin = 'round';
  // 螺旋 / 片层成形后加一道宽光带
  const formed = (i) => ease(clamp01((p * 1.45 - P.delay[i]) / 0.55));
  for (let i = 0; i < P.N - 1; i++) {
    const a = pts[i], b = pts[i + 1], f = Math.min(formed(i), formed(i + 1)), sec = P.ss[i] !== 'L' && P.ss[i] === P.ss[i + 1];
    rampColor(i / (P.N - 1), _c);
    const depth = 0.55 + 0.45 * clamp01(0.5 + a[2] / 40);
    if (sec && f > 0.3) { g.strokeStyle = `rgba(${_c.r * 255 | 0},${_c.g * 255 | 0},${_c.b * 255 | 0},${0.22 * f})`; g.lineWidth = 20; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    // 辉光：两道宽而淡的描边代替 shadowBlur（每段一次高斯模糊在 GPU 画布上极贵，801 曾因此整楼掉到 15fps）
    const rgb = `${_c.r * 255 | 0},${_c.g * 255 | 0},${_c.b * 255 | 0}`;
    g.strokeStyle = `rgba(${rgb},.10)`; g.lineWidth = 17; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.strokeStyle = `rgba(${rgb},.22)`; g.lineWidth = 10; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.strokeStyle = `rgba(${rgb},${depth})`; g.lineWidth = 5;
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  g.shadowBlur = 0;
  for (let i = 0; i < P.N; i += 1) { rampColor(i / (P.N - 1), _c); g.fillStyle = `rgb(${_c.r * 255 | 0},${_c.g * 255 | 0},${_c.b * 255 | 0})`; g.beginPath(); g.arc(pts[i][0], pts[i][1], i % 5 ? 3 : 5, 0, 7); g.fill(); }
  // 光点钻进屏幕的涟漪
  if (ripple > 0 && ripple < 1) for (let k = 0; k < 3; k++) { const r = (ripple * 1.6 - k * 0.2) * 420; if (r <= 0) continue; g.strokeStyle = `rgba(232,246,255,${(1 - ripple) * 0.8})`; g.lineWidth = 6 - k * 1.5; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); }
  // HUD
  g.fillStyle = '#5fe3f0'; g.font = `600 30px ${MONO}`; g.fillText(idle ? 'UNFOLDED · 1UBQ' : p >= 1 ? 'FOLDED · 1UBQ' : 'FOLDING · 1UBQ', 34, 52);
  g.fillStyle = 'rgba(158,219,222,.75)'; g.font = `20px ${MONO}`; g.fillText('ubiquitin · 76 aa · Cα trace', 34, 84);
  const dG = lerp(12.4, -8.6, ease(clamp01(p)));
  g.fillStyle = dG < 0 ? '#f0c463' : '#e8f6ff'; g.font = `600 26px ${MONO}`; g.fillText(`ΔG = ${dG >= 0 ? '+' : ''}${dG.toFixed(1)} kcal/mol`, 34, h - 72);
  g.fillStyle = 'rgba(95,227,240,.18)'; g.fillRect(34, h - 50, 360, 10); g.fillStyle = '#5fe3f0'; g.fillRect(34, h - 50, 360 * clamp01(p), 10);
  g.fillStyle = 'rgba(158,219,222,.75)'; g.font = `20px ${MONO}`; g.fillText(`${Math.round(clamp01(p) * 100)}%   t = ${(clamp01(p) * 8.4).toFixed(1)} μs`, 410, h - 40);
  // 能量漏斗
  const fx = w - 210, fy = 120, fw = 170, fh = 220;
  g.strokeStyle = 'rgba(95,227,240,.55)'; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i <= 40; i++) { const u = i / 40 * 2 - 1, x = fx + fw / 2 + u * fw / 2, y = fy + fh - (1 - u * u) * fh + Math.sin(u * 19) * 6 * Math.abs(u); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  const u = lerp(-0.92, 0, ease(clamp01(p))), bx = fx + fw / 2 + u * fw / 2, by = fy + fh - (1 - u * u) * fh - 8;
  g.fillStyle = 'rgba(240,196,99,.22)'; g.beginPath(); g.arc(bx, by, 16, 0, 7); g.fill();
  g.fillStyle = '#f0c463'; g.beginPath(); g.arc(bx, by, 8, 0, 7); g.fill();
  g.fillStyle = 'rgba(158,219,222,.6)'; g.font = `16px ${MONO}`; g.fillText('energy landscape', fx, fy + fh + 26);
  // 边框
  g.strokeStyle = 'rgba(95,227,240,.5)'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20);
}

// ——— 行星环贴图（径向条纹）———
export function ringTex() {
  return paint(1024, 8, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) { const u = x / w, a = (0.25 + 0.75 * hash(Math.floor(u * 90))) * (u < 0.08 || u > 0.97 ? 0 : 1) * (Math.abs(u - 0.62) < 0.03 ? 0.1 : 1); const c = u < 0.5 ? [240, 196, 99] : [158, 219, 222]; g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a * 0.7})`; g.fillRect(x, 0, 1, h); }
  });
}
export { tex as canvasTex };
