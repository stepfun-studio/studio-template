// 101 作家 · 画布贴图：方格稿纸、汉字块、稿纸内容、书脊图集、窗景纸层、花 / 风 / 燕、墨晕、墨洼
// 全部程序化绘制；颜色只用纸白、墨绿黑、淡绿格、一点桃红与赭石。
import * as T from 'three';

export const INK = '#2b322a', PAPER = '#f5f2e6', GRID = '#9fb89a', PEACH = '#d98b8f', LEAF = '#9db48a';
export const SERIF = '"Songti SC","STSong","Noto Serif SC","Source Han Serif SC",serif';
export const MONO = 'ui-monospace,"SF Mono",Menlo,monospace';

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, repeat = false) {
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export function paint(w, h, draw, repeat = false) { const c = canvas(w, h); draw(c.getContext('2d'), w, h); return tex(c, repeat); }
// 确定性伪随机
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ——— 方格稿纸（1 m 一块，4×4 格；行与行之间留一道窄行距，像真正的稿纸）———
export function gridTex(bg = '#ebe6d3', line = '#8eab88') {
  return paint(512, 512, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    // 纸纤维
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(120,110,80,${0.025 + hash(i) * 0.03})`; c.fillRect(hash(i + 1) * w, hash(i + 2) * h, 1 + hash(i + 3) * 2, 1); }
    const cell = 128, gap = 14;
    c.fillStyle = 'rgba(142,171,136,.22)';
    for (let j = 0; j < 4; j++) c.fillRect(0, j * cell, w, gap);
    c.strokeStyle = line; c.lineWidth = 3;
    for (let j = 0; j < 4; j++) for (const y of [j * cell + 1, j * cell + gap]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(i * cell + 1, 0); c.lineTo(i * cell + 1, h); c.stroke(); }
  }, true);
}

// ——— 汉字块：一个字一张，贴在小立方体的每个面上 ———
export function glyphTex(ch) {
  return paint(128, 128, (c, w, h) => {
    c.fillStyle = '#fbf9f1'; c.fillRect(0, 0, w, h);
    c.strokeStyle = INK; c.lineWidth = 7; c.strokeRect(3.5, 3.5, w - 7, h - 7);
    c.fillStyle = INK; c.font = `600 84px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ch, w / 2, h / 2 + 5);
  });
}

// ——— 地上铺的一大张稿纸（11 × 6 大格；春天的花从格子里长出来）———
export const RUG = { cols: 11, rows: 6 };
export function rugTex() {
  return paint(1408, 832, (c, w, h) => {
    const pad = 64, cw = (w - pad * 2) / RUG.cols, gap = 18, chh = (h - pad * 2 - gap * (RUG.rows - 1)) / RUG.rows;
    c.fillStyle = '#fbf9f1'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(120,110,80,${0.02 + hash(i + 400) * 0.03})`; c.fillRect(hash(i + 401) * w, hash(i + 402) * h, 2, 1); }
    c.strokeStyle = '#7fa07a'; c.lineWidth = 4;
    for (let r = 0; r < RUG.rows; r++) {
      const y = pad + r * (chh + gap);
      c.strokeRect(pad, y, w - pad * 2, chh);
      for (let k = 1; k < RUG.cols; k++) { c.beginPath(); c.moveTo(pad + k * cw, y); c.lineTo(pad + k * cw, y + chh); c.stroke(); }
    }
    c.lineWidth = 8; c.strokeRect(pad - 16, pad - 16, w - pad * 2 + 32, h - pad * 2 + 32);
    c.fillStyle = '#7fa07a'; c.font = `500 26px ${SERIF}`; c.textBaseline = 'middle';
    c.fillText('第 1 页', pad, h - 22); c.textAlign = 'right'; c.fillText('11 × 6', w - pad, h - 22);
    // 卷起的纸角
    c.fillStyle = 'rgba(43,50,42,.12)'; c.beginPath(); c.moveTo(w, h - 90); c.lineTo(w - 90, h); c.lineTo(w, h); c.fill();
  });
}
// 稿纸格中心（地毯局部坐标，单位：地毯宽高的比例，原点在左上）
export function rugCell(col, row) {
  const W = 1408, Hh = 832, pad = 64, cw = (W - pad * 2) / RUG.cols, gap = 18, chh = (Hh - pad * 2 - gap * (RUG.rows - 1)) / RUG.rows;
  return [(pad + (col + 0.5) * cw) / W, (pad + row * (chh + gap) + chh / 2) / Hh];
}

// ——— 台侧的纸板树（片层布景）：空白版只有墨线轮廓；春天版填上柳绿与桃红 ———
export function treeTex(spring) {
  return paint(640, 1024, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const trunk = () => { c.beginPath(); c.moveTo(280, h - 8); c.bezierCurveTo(300, 760, 250, 620, 300, 470); c.lineTo(350, 470); c.bezierCurveTo(330, 620, 380, 760, 380, h - 8); c.closePath(); };
    const crown = () => {
      c.beginPath();
      const blobs = [[320, 330, 200], [180, 410, 130], [460, 410, 130], [230, 220, 130], [420, 230, 130], [320, 140, 120]];
      for (const [x, y, r] of blobs) { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); }
    };
    c.lineJoin = c.lineCap = 'round';
    // 纸板底色（两层：先描一圈粗的纸白当剪纸边）
    crown(); c.fillStyle = spring ? '#b9cf9c' : '#f7f4ea'; c.fill();
    trunk(); c.fillStyle = spring ? '#b79e7e' : '#f7f4ea'; c.fill();
    crown(); c.strokeStyle = INK; c.lineWidth = 7; c.stroke();
    trunk(); c.stroke();
    // 枝
    c.lineWidth = 6;
    for (const [x0, y0, x1, y1] of [[320, 480, 200, 360], [330, 470, 450, 340], [320, 460, 320, 230]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + 20, (y0 + y1) / 2, x1, y1); c.stroke(); }
    if (spring) {
      for (let i = 0; i < 46; i++) {
        const a = hash(i + 500) * 6.28, r = hash(i + 501) * 230, x = 320 + Math.cos(a) * r, y = 300 + Math.sin(a) * r * 0.75;
        for (let k = 0; k < 5; k++) { c.save(); c.translate(x, y); c.rotate(k * 1.2566 + i); c.beginPath(); c.ellipse(0, -9, 6, 10, 0, 0, 7); c.fillStyle = '#f1bfc0'; c.fill(); c.lineWidth = 1.8; c.stroke(); c.restore(); }
        c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fillStyle = '#c45f62'; c.fill();
      }
    } else {
      // 空白版：只有铅笔样的虚线提示"这里会长出东西"
      c.setLineDash([10, 14]); c.lineWidth = 2.5; c.strokeStyle = 'rgba(43,50,42,.4)';
      for (const [x, y, r] of [[320, 330, 140], [200, 400, 70], [440, 400, 70]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
      c.setLineDash([]);
      c.fillStyle = 'rgba(43,50,42,.55)'; c.font = `600 60px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('树', 320, 330);
    }
    // 底部折起的纸脚
    c.fillStyle = '#efeadb'; c.fillRect(220, h - 40, 220, 32); c.lineWidth = 4; c.strokeStyle = INK; c.strokeRect(220, h - 40, 220, 32);
  });
}

// ——— 稿纸（16 × 9 格）———
export const MS = { cols: 16, rows: 9, cell: 56, gap: 14, pad: 40 };
MS.w = MS.cols * MS.cell + MS.pad * 2;
MS.h = MS.rows * MS.cell + (MS.rows - 1) * MS.gap + MS.pad * 2;
// 第一行空两格起笔；「——」占两格；后半句接在同一行，「信里。」换到第二行
export const LINE1 = '我想把整个春天', DASH = '——', LINE2 = '都折进一封信里。';
export const CELLS = (() => {
  const out = []; let col = 2, row = 0;
  const put = (ch, kind) => { out.push({ ch, kind, col, row }); col++; if (col >= MS.cols) { col = 0; row++; } };
  for (const ch of LINE1) put(ch, 'a');
  put('—', 'dash'); put('—', 'dash');
  for (const ch of LINE2) put(ch, ch === '。' ? 'stop' : 'b');
  return out;
})();
// 格子中心的 uv（0…1，v 从下往上）
export function cellUV(col, row) {
  const x = MS.pad + col * MS.cell + MS.cell / 2, y = MS.pad + row * (MS.cell + MS.gap) + MS.cell / 2;
  return [x / MS.w, 1 - y / MS.h];
}
// state：written 0…8（后半句写到第几个字，小数表示正在写的那个字的进度）· lift[i] 0…1（第 i 个飞走字的离纸程度）
export function drawManuscript(c, state) {
  const g = c.getContext('2d'), { cell, gap, pad } = MS;
  g.fillStyle = '#fffdf4'; g.fillRect(0, 0, MS.w, MS.h);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(120,110,80,${0.02 + hash(i + 40) * 0.03})`; g.fillRect(hash(i + 41) * MS.w, hash(i + 42) * MS.h, 2, 1); }
  g.strokeStyle = '#8fae8a'; g.lineWidth = 2;
  for (let r = 0; r < MS.rows; r++) {
    const y = pad + r * (cell + gap);
    g.strokeRect(pad, y, MS.cols * cell, cell);
    for (let k = 1; k < MS.cols; k++) { g.beginPath(); g.moveTo(pad + k * cell, y); g.lineTo(pad + k * cell, y + cell); g.stroke(); }
  }
  g.lineWidth = 3; g.strokeRect(pad - 8, pad - 8, MS.cols * cell + 16, MS.h - pad * 2 + 16);
  g.fillStyle = '#8fae8a'; g.font = `500 15px ${SERIF}`; g.textAlign = 'right'; g.fillText('16 × 9 = 144', MS.w - pad, MS.h - 14);
  g.textAlign = 'left'; g.fillText('101 · 纸上春天', pad, MS.h - 14);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let fly = 0, b = 0;
  for (const C of CELLS) {
    const x = pad + C.col * cell + cell / 2, y = pad + C.row * (cell + gap) + cell / 2;
    let a = 1, reveal = 1;
    if (C.kind === 'b' || C.kind === 'stop') { reveal = Math.min(1, Math.max(0, state.written - b)); b++; }
    if (C.kind === 'a' || C.kind === 'b') { const l = state.lift ? state.lift[fly] || 0 : 0; a = 1 - l * 0.9; fly++; }
    if (reveal <= 0) continue;
    g.save();
    // 正在写的字：从左上往右下一笔笔露出来
    if (reveal < 1) { g.beginPath(); g.rect(x - cell / 2, y - cell / 2, cell * Math.min(1, reveal * 1.25), cell * Math.min(1, 0.35 + reveal)); g.clip(); }
    g.globalAlpha = a; g.fillStyle = INK; g.font = `600 ${C.kind === 'stop' ? 40 : 42}px ${SERIF}`;
    if (C.kind === 'dash') g.fillRect(x - cell / 2, y - 1.5, cell, 3);
    else if (C.kind === 'stop') g.fillText('。', x - 12, y + 10);
    else g.fillText(C.ch, x, y + 2);
    g.restore();
  }
}

// ——— 飘在空中的字（Sprite）：墨字 + 一圈纸白描边，像剪下来的纸字 ———
export function glyphSprite(ch, color = INK) {
  return paint(256, 256, (c, w, h) => {
    c.font = `700 196px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.strokeStyle = '#fffdf3'; c.lineWidth = 26; c.strokeText(ch, w / 2, h / 2 + 10);
    c.fillStyle = color; c.fillText(ch, w / 2, h / 2 + 10);
  });
}

// ——— 墨线 + 淡彩的剪纸花（三种）———
function inkStroke(c, w = 4) { c.strokeStyle = INK; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); }
function petal(c, x, y, r, a, fill) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(r * 0.55, -r * 0.35, r * 0.75, -r * 1.05, 0, -r * 1.2); c.bezierCurveTo(-r * 0.75, -r * 1.05, -r * 0.55, -r * 0.35, 0, 0);
  c.fillStyle = fill; c.fill(); inkStroke(c, 3.2); c.restore();
}
function leaf(c, x, y, len, a) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0); c.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0);
  c.fillStyle = LEAF; c.fill(); inkStroke(c, 3); c.beginPath(); c.moveTo(4, 0); c.lineTo(len * 0.8, 0); inkStroke(c, 1.6); c.restore();
}
export function flowerTex(kind) {
  return paint(256, 384, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const bx = w / 2, by = h - 10;
    // 底座：一道折起来的纸脚
    c.beginPath(); c.moveTo(bx - 46, by); c.lineTo(bx + 46, by); c.lineTo(bx + 34, by - 14); c.lineTo(bx - 34, by - 14); c.closePath(); c.fillStyle = '#f1ecdc'; c.fill(); inkStroke(c, 3);
    if (kind === 0) {           // 桃花枝：一根弯枝，三朵五瓣花
      c.beginPath(); c.moveTo(bx, by - 14); c.bezierCurveTo(bx - 10, by - 120, bx + 40, by - 200, bx + 10, by - 300); inkStroke(c, 6);
      c.beginPath(); c.moveTo(bx + 18, by - 190); c.quadraticCurveTo(bx - 40, by - 220, bx - 70, by - 250); inkStroke(c, 4);
      leaf(c, bx - 2, by - 110, 54, -0.5); leaf(c, bx + 26, by - 160, 48, -2.6);
      for (const [x, y, r] of [[bx + 10, by - 300, 30], [bx - 70, by - 252, 26], [bx + 46, by - 228, 22]]) {
        for (let k = 0; k < 5; k++) petal(c, x, y, r, (k / 5) * Math.PI * 2, '#f2c6c4');
        c.beginPath(); c.arc(x, y, r * 0.22, 0, 7); c.fillStyle = '#c9706f'; c.fill();
        for (let k = 0; k < 6; k++) { const a = k * 1.05; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); inkStroke(c, 1.4); }
      }
    } else if (kind === 1) {    // 郁金香样的花苞
      c.beginPath(); c.moveTo(bx, by - 14); c.quadraticCurveTo(bx + 14, by - 160, bx, by - 260); inkStroke(c, 6);
      leaf(c, bx + 2, by - 60, 96, -1.1); leaf(c, bx + 4, by - 90, 84, -2.1);
      c.beginPath(); c.moveTo(bx, by - 250); c.bezierCurveTo(bx - 56, by - 262, bx - 52, by - 330, bx - 34, by - 352); c.lineTo(bx - 14, by - 318); c.lineTo(bx, by - 356); c.lineTo(bx + 14, by - 318); c.lineTo(bx + 34, by - 352); c.bezierCurveTo(bx + 52, by - 330, bx + 56, by - 262, bx, by - 250);
      c.fillStyle = '#eeb7b1'; c.fill(); inkStroke(c, 3.6);
      c.beginPath(); c.moveTo(bx, by - 256); c.lineTo(bx, by - 330); inkStroke(c, 1.6);
    } else {                    // 雏菊：细长瓣
      c.beginPath(); c.moveTo(bx, by - 14); c.bezierCurveTo(bx + 20, by - 110, bx - 22, by - 190, bx - 4, by - 270); inkStroke(c, 5);
      leaf(c, bx + 4, by - 80, 62, -0.4); leaf(c, bx - 6, by - 150, 56, -2.8);
      const x = bx - 4, y = by - 290;
      for (let k = 0; k < 12; k++) {
        c.save(); c.translate(x, y); c.rotate(k * Math.PI / 6);
        c.beginPath(); c.ellipse(0, -30, 9, 26, 0, 0, 7); c.fillStyle = '#fbf6ea'; c.fill(); inkStroke(c, 2.6); c.restore();
      }
      c.beginPath(); c.arc(x, y, 15, 0, 7); c.fillStyle = '#e2b55c'; c.fill(); inkStroke(c, 3);
    }
  });
}

// ——— 风：墨线卷云 ———
export function windTex(seed) {
  return paint(512, 200, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const curl = (x, y, r, dir) => {
      c.beginPath();
      for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 3.2 * dir, rr = r * (1 - i / 75); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8; i ? c.lineTo(px, py) : c.moveTo(px, py); }
      inkStroke(c, 5);
    };
    c.beginPath(); c.moveTo(20, 120); c.bezierCurveTo(140, 70 + seed * 20, 260, 160, 470, 96); inkStroke(c, 5);
    c.beginPath(); c.moveTo(60, 150); c.bezierCurveTo(180, 120, 300, 190, 420, 140); inkStroke(c, 3.5);
    c.beginPath(); c.moveTo(120, 60); c.bezierCurveTo(220, 30, 330, 90, 440, 54); inkStroke(c, 3);
    curl(470, 70, 34, -1); curl(60, 92, 26, 1);
    c.fillStyle = 'rgba(159,184,154,.25)'; c.beginPath(); c.ellipse(260, 110, 190, 30, -0.06, 0, 7); c.fill();
  });
}

// ——— 燕子（侧面身体 + 一对翅膀）———
export function swallowBody() {
  return paint(256, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.beginPath();
    c.moveTo(232, 60); c.quadraticCurveTo(206, 42, 170, 48); c.quadraticCurveTo(110, 52, 70, 62);
    c.lineTo(14, 44); c.lineTo(56, 70); c.lineTo(10, 92); c.lineTo(78, 76); c.quadraticCurveTo(140, 86, 190, 74); c.quadraticCurveTo(220, 70, 232, 60); c.closePath();
    c.fillStyle = INK; c.fill();
    c.beginPath(); c.moveTo(214, 64); c.quadraticCurveTo(170, 84, 120, 78); c.quadraticCurveTo(170, 70, 214, 64); c.fillStyle = '#f2ead8'; c.fill();
    c.beginPath(); c.arc(212, 56, 3.5, 0, 7); c.fillStyle = '#f5f2e6'; c.fill();
    c.beginPath(); c.moveTo(232, 60); c.lineTo(246, 62); c.lineTo(232, 64); c.fillStyle = '#b5524f'; c.fill();
  });
}
export function swallowWing() {
  return paint(256, 96, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    // 翅根在左（x=0），翅尖在右；前缘在上
    c.beginPath(); c.moveTo(4, 30); c.quadraticCurveTo(120, 8, 250, 40); c.quadraticCurveTo(140, 48, 4, 70); c.closePath();
    c.fillStyle = INK; c.fill();
    c.strokeStyle = 'rgba(245,242,230,.5)'; c.lineWidth = 2;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(30 + i * 40, 52 - i * 3); c.lineTo(70 + i * 44, 40 - i * 1); c.stroke(); }
  });
}

// ——— 窗景纸层（每层四周留透明边：贴图平移时露出的是透明，等于被窗洞裁掉）———
const WV = { w: 1024, h: 732 };
function layer(draw) { return paint(WV.w, WV.h, (c, w, h) => { c.clearRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(4, 4, w - 8, h - 8); c.clip(); draw(c, w, h); c.restore(); }); }
export function windowBlank() {
  return paint(256, 180, (c, w, h) => {
    c.fillStyle = '#fbf9f0'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) { c.fillStyle = `rgba(120,110,80,${0.02 + hash(i + 7) * 0.025})`; c.fillRect(hash(i + 8) * w, hash(i + 9) * h, 2, 1); }
  });
}
function ridgePath(c, w, base, amp, seed, freq) {
  c.beginPath(); c.moveTo(0, c.canvas.height);
  for (let x = 0; x <= w; x += 8) c.lineTo(x, base - amp * (0.55 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 2) + 0.15 * Math.sin(x * freq * 5.1 + seed)));
  c.lineTo(w, c.canvas.height); c.closePath();
}
export const WINDOW_LAYERS = {
  sky: () => layer((c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#cfe0e0'); g.addColorStop(0.7, '#f3efdc'); g.addColorStop(1, '#f8f2df');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(43,50,42,.35)'; c.lineWidth = 3; c.lineCap = 'round';
    for (const [x, y, s] of [[220, 150, 1], [700, 110, 0.8], [520, 230, 0.6]]) { c.beginPath(); c.arc(x, y, 40 * s, Math.PI, 0); c.arc(x + 60 * s, y + 4, 30 * s, Math.PI, 0); c.stroke(); }
    c.beginPath(); c.arc(820, 190, 46, 0, 7); c.fillStyle = 'rgba(232,170,120,.45)'; c.fill();
  }),
  far: () => layer((c, w, h) => {
    ridgePath(c, w, h * 0.56, 110, 1.3, 0.008); c.fillStyle = 'rgba(122,146,152,.55)'; c.fill(); c.strokeStyle = 'rgba(43,50,42,.45)'; c.lineWidth = 3; c.stroke();
  }),
  near: () => layer((c, w, h) => {
    ridgePath(c, w, h * 0.7, 80, 4.1, 0.011); c.fillStyle = 'rgba(126,154,110,.8)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
    for (let i = 0; i < 26; i++) { const x = 40 + hash(i + 3) * (w - 80), y = h * 0.66 + hash(i + 4) * 90; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y - 16); c.lineTo(x + 16, y); c.strokeStyle = 'rgba(43,50,42,.4)'; c.lineWidth = 2; c.stroke(); }
  }),
  willow: () => layer((c, w, h) => {
    c.strokeStyle = INK; c.lineCap = 'round';
    c.lineWidth = 9; c.beginPath(); c.moveTo(-10, 40); c.quadraticCurveTo(160, 20, 300, 70); c.stroke();
    for (let i = 0; i < 9; i++) {
      const x0 = 30 + i * 32, y0 = 36 + Math.sin(i) * 8 + i * 3, len = 240 + hash(i) * 260, sway = 30 + hash(i + 2) * 40;
      c.lineWidth = 2.4; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + sway, y0 + len * 0.5, x0 + sway * 0.6, y0 + len); c.stroke();
      for (let k = 1; k < 14; k++) {
        const u = k / 14, px = x0 + sway * (2 * u * (1 - u)) + sway * 0.6 * u * u, py = y0 + len * u;
        for (const s of [-1, 1]) { c.beginPath(); c.ellipse(px + s * 7, py + 4, 3, 9, s * 0.5, 0, 7); c.fillStyle = '#8fae78'; c.fill(); c.lineWidth = 1.2; c.stroke(); }
      }
    }
  }),
  peach: () => layer((c, w, h) => {
    c.strokeStyle = INK; c.lineCap = 'round';
    c.lineWidth = 12; c.beginPath(); c.moveTo(w + 10, 200); c.bezierCurveTo(880, 230, 790, 170, 650, 250); c.stroke();
    c.lineWidth = 6; c.beginPath(); c.moveTo(820, 210); c.quadraticCurveTo(760, 120, 690, 110); c.stroke();
    c.beginPath(); c.moveTo(740, 205); c.quadraticCurveTo(700, 300, 610, 330); c.stroke();
    const flowers = [[650, 250, 24], [690, 110, 22], [610, 330, 22], [760, 150, 18], [720, 270, 20], [860, 215, 18], [800, 250, 16], [660, 180, 14]];
    for (const [x, y, r] of flowers) {
      for (let k = 0; k < 5; k++) petal(c, x, y, r, (k / 5) * Math.PI * 2 + x, '#f0bdbd');
      c.beginPath(); c.arc(x, y, r * 0.24, 0, 7); c.fillStyle = '#c45f62'; c.fill();
    }
    for (const [x, y] of [[700, 230], [770, 190], [630, 300]]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = '#f0bdbd'; c.fill(); c.lineWidth = 2; c.stroke(); }
  }),
  grass: () => layer((c, w, h) => {
    ridgePath(c, w, h * 0.86, 24, 2.2, 0.02); c.fillStyle = '#a9c08f'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke();
    c.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x = hash(i + 10) * w, y = h * 0.86 + hash(i + 11) * 80 - 10, hh = 18 + hash(i + 12) * 26;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 4, y - hh * 0.6, x + (hash(i) - 0.5) * 16, y - hh); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    }
    for (let i = 0; i < 14; i++) { const x = 30 + hash(i + 50) * (w - 60), y = h * 0.86 + hash(i + 51) * 60; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = i % 3 ? '#f4e9c8' : '#f0bdbd'; c.fill(); c.lineWidth = 1.6; c.stroke(); }
  }),
};
// 朱红印章：「春」阴文（字留白）
export function sealTex() {
  return paint(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#b8342e'; c.beginPath(); c.roundRect(18, 18, w - 36, h - 36, 14); c.fill();
    // 印泥不匀：随机磨掉一些
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(0,0,0,${0.15 + hash(i + 90) * 0.5})`; c.beginPath(); c.arc(18 + hash(i + 91) * (w - 36), 18 + hash(i + 92) * (h - 36), 1 + hash(i + 93) * 3, 0, 7); c.fill(); }
    c.font = `700 170px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText('春', w / 2, h / 2 + 10);
    c.globalCompositeOperation = 'source-over';
  });
}

// ——— 墨晕（台灯的光：一圈淡墨，中间留白）———
export function inkHalo() {
  return paint(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, 'rgba(43,50,42,0)'); g.addColorStop(0.55, 'rgba(43,50,42,.05)'); g.addColorStop(0.8, 'rgba(43,50,42,.24)'); g.addColorStop(0.9, 'rgba(43,50,42,.12)'); g.addColorStop(1, 'rgba(43,50,42,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(43,50,42,.32)'; c.lineWidth = 2.5;
    c.beginPath(); for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2, r = w * (0.4 + 0.012 * Math.sin(a * 7)); i ? c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r) : c.moveTo(w / 2 + r, h / 2); } c.stroke();
  });
}
// ——— 墨洼：不规则的一摊墨 + 几点溅开的墨滴 ———
export function inkPuddle() {
  return paint(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = INK; c.beginPath();
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, r = 84 + 14 * Math.sin(a * 3 + 1) + 9 * Math.sin(a * 7) + 5 * hash(i); i ? c.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.9) : c.moveTo(w / 2 + r, h / 2); }
    c.fill();
    for (let i = 0; i < 12; i++) { const a = hash(i + 70) * 6.28, r = 100 + hash(i + 71) * 22; c.beginPath(); c.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.9, 2 + hash(i + 72) * 5, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(w / 2 - 22, h / 2 - 26, 30, 10, -0.4, 0, 7); c.fill();
  });
}
export function glowTex(color = '255,246,220') {
  return paint(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(0.25, `rgba(${color},.55)`); g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

// ——— 书脊图集：32 × 4 格（每格 64 × 256），书名竖排 ———
export const SPINE = { cols: 32, rows: 4, w: 64, h: 256 };
const TITLES = ['春日信札', '纸上山河', '雨巷', '草木记', '夜航', '海边书', '旧信', '风物志', '花间', '燕归', '小城', '长河', '白纸', '墨痕', '半句话', '春天备忘', '山居', '南方', '惊蛰', '清明', '谷雨', '立夏', '晚风', '一封信', '折纸', '窗前', '柳色', '桃夭', '远山', '归鸟', '空白页', '稿纸'];
const SPINE_BG = ['#efe9d6', '#dfe2cf', '#c9d3be', '#e8dcc2', '#b8c6b0', '#4a5546', '#d4cbb0', '#f4f1e6', '#a9b89f', '#e6d3c6'];
export function spineAtlas() {
  return paint(SPINE.cols * SPINE.w, SPINE.rows * SPINE.h, (c) => {
    for (let r = 0; r < SPINE.rows; r++) for (let k = 0; k < SPINE.cols; k++) {
      const i = r * SPINE.cols + k, x = k * SPINE.w, y = r * SPINE.h, bg = SPINE_BG[Math.floor(hash(i + 3) * SPINE_BG.length)];
      const dark = bg === '#4a5546', fg = dark ? '#f1ecdc' : INK;
      c.fillStyle = bg; c.fillRect(x, y, SPINE.w, SPINE.h);
      c.fillStyle = fg; c.globalAlpha = 0.75;
      c.fillRect(x + 6, y + 14, SPINE.w - 12, 3); c.fillRect(x + 6, y + SPINE.h - 30, SPINE.w - 12, 3);
      c.globalAlpha = 1;
      const title = TITLES[i % TITLES.length], n = title.length, size = Math.min(40, 170 / n);
      c.font = `600 ${size}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      [...title].forEach((ch, j) => c.fillText(ch, x + SPINE.w / 2, y + 44 + j * (size + 6) + size / 2));
      c.strokeStyle = 'rgba(43,50,42,.6)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, SPINE.w - 2, SPINE.h - 2);
    }
  });
}
// 书页：一页竖排的小字（翻开后字会流下来）
export function pageTex() {
  return paint(256, 320, (c, w, h) => {
    c.fillStyle = '#fbf8ee'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(43,50,42,.82)'; c.font = `500 22px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const text = '春风又绿江南岸明月何时照我还草长莺飞二月天拂堤杨柳醉春烟纸短情长见字如面一封信里折着整个春天';
    let n = 0;
    for (let col = 0; col < 8; col++) for (let row = 0; row < 11; row++) c.fillText(text[n++ % text.length], w - 30 - col * 28, 26 + row * 26);
    c.strokeStyle = 'rgba(43,50,42,.35)'; c.lineWidth = 2; c.strokeRect(10, 10, w - 20, h - 20);
  });
}
export function coverTex(i) {
  return paint(256, 320, (c, w, h) => {
    const bg = SPINE_BG[Math.floor(hash(i + 3) * SPINE_BG.length)], dark = bg === '#4a5546';
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = dark ? '#f1ecdc' : INK; c.lineWidth = 3; c.strokeRect(16, 16, w - 32, h - 32);
    c.fillStyle = dark ? '#f1ecdc' : INK; c.font = `600 34px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const title = TITLES[i % TITLES.length];
    [...title].forEach((ch, j) => c.fillText(ch, w - 60, 70 + j * 42));
  });
}

// ——— 门缝漏进来的绿色字符 ———
export function codeChar(ch) {
  return paint(64, 64, (c, w, h) => {
    c.font = `700 44px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = 'rgba(110,255,150,.9)'; c.shadowBlur = 10; c.fillStyle = '#8dffa9'; c.fillText(ch, w / 2, h / 2 + 2);
  });
}

// ——— 台前的纸板地排（舞台的 ground row）：波浪顶边的纸条；春天版是一抹草色 ———
export function groundRow(spring) {
  return paint(2048, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) c.lineTo(x, 40 + 18 * Math.sin(x * 0.011) + 10 * Math.sin(x * 0.037 + 1));
    c.lineTo(w, h); c.closePath();
    c.fillStyle = spring ? '#b9cc9f' : '#f3efe1'; c.fill();
    c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
    if (spring) {
      c.lineCap = 'round';
      for (let i = 0; i < 120; i++) { const x = hash(i + 200) * w, y = 60 + hash(i + 201) * 50; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y - 14, x + (hash(i) - 0.5) * 12, y - 24); c.lineWidth = 2; c.stroke(); }
      for (let i = 0; i < 26; i++) { const x = hash(i + 300) * w, y = 70 + hash(i + 301) * 40; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = i % 2 ? '#f0bdbd' : '#f6eccc'; c.fill(); c.lineWidth = 1.6; c.stroke(); }
    } else {
      c.fillStyle = 'rgba(43,50,42,.35)'; c.font = `500 26px ${SERIF}`; c.textBaseline = 'middle';
      for (let i = 0; i < 9; i++) c.fillText('草', 120 + i * 220, 96);
    }
  });
}
// 墙上钉着的几张稿纸便签
export function noteTex(lines) {
  return paint(256, 340, (c, w, h) => {
    c.fillStyle = '#fbf9f0'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a9c2a0'; c.lineWidth = 1.5;
    for (let y = 40; y < h - 20; y += 34) { c.beginPath(); c.moveTo(18, y); c.lineTo(w - 18, y); c.stroke(); }
    c.fillStyle = INK; c.font = `500 24px ${SERIF}`; c.textBaseline = 'bottom';
    lines.forEach((l, i) => c.fillText(l, 22, 70 + i * 34));
    c.strokeStyle = 'rgba(43,50,42,.5)'; c.lineWidth = 2; c.strokeRect(2, 2, w - 4, h - 4);
    c.beginPath(); c.arc(w / 2, 14, 7, 0, 7); c.fillStyle = '#b8342e'; c.fill();
  });
}
