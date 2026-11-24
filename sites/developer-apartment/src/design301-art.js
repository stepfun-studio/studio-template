// 301「设计师」的全部平面画面：手机界面稿、手稿、Figma 界面、情绪板、便利贴、样式板、工具栏地毯，
// 以及叠加层用的光标、标签、评论气泡。全部 Canvas 程序化绘制，确定性随机。
export const FIG = {
  BLUE: '#0d99ff', PURPLE: '#9747ff', RED: '#f24822', YELLOW: '#ffcd29', GREEN: '#14ae5c',
  ORANGE: '#ff8a00', INK: '#1e1e1e', GRAY: '#8a8a8a', LINE: '#e6e6e6', CANVAS: '#f5f5f5',
};
export const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const HAND = '"Kaiti SC","STKaiti","KaiTi","PingFang SC",cursive';

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
export function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function seeded(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function txt(g, s, x, y, size, color, { weight = 400, align = 'left', base = 'middle', font = FONT } = {}) {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = base; g.fillText(s, x, y);
}
function circle(g, x, y, r, fill, stroke, lw = 2) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

// ——— 小插画：沙发 / 台灯 / 椅子 / 植物（界面稿里的商品图，和房间里的真家具同色） ———
export function drawSofa(g, cx, cy, w) {
  const u = w / 100;
  g.fillStyle = 'rgba(80,60,30,.13)'; g.beginPath(); g.ellipse(cx, cy + 25 * u, 50 * u, 5 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#d8d0c2'; rr(g, cx - 42 * u, cy - 24 * u, 84 * u, 28 * u, 9 * u); g.fill();
  g.fillStyle = '#ebe5da'; rr(g, cx - 38 * u, cy - 1 * u, 76 * u, 18 * u, 6 * u); g.fill();
  g.fillStyle = '#e1d9cc'; rr(g, cx - 50 * u, cy - 9 * u, 15 * u, 31 * u, 7 * u); g.fill(); rr(g, cx + 35 * u, cy - 9 * u, 15 * u, 31 * u, 7 * u); g.fill();
  g.fillStyle = FIG.BLUE; rr(g, cx - 31 * u, cy - 18 * u, 18 * u, 17 * u, 5 * u); g.fill();
  g.fillStyle = FIG.YELLOW; rr(g, cx + 13 * u, cy - 18 * u, 18 * u, 17 * u, 5 * u); g.fill();
  g.fillStyle = '#7a6148'; g.fillRect(cx - 42 * u, cy + 21 * u, 4 * u, 5 * u); g.fillRect(cx + 38 * u, cy + 21 * u, 4 * u, 5 * u);
}
function drawLamp(g, cx, cy, w) {
  const u = w / 100; g.strokeStyle = '#2b2b2b'; g.lineWidth = 3 * u; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - 20 * u, cy + 34 * u); g.quadraticCurveTo(cx - 22 * u, cy - 40 * u, cx + 18 * u, cy - 22 * u); g.stroke();
  g.fillStyle = '#f2efe8'; g.beginPath(); g.moveTo(cx + 6 * u, cy - 20 * u); g.lineTo(cx + 32 * u, cy - 20 * u); g.lineTo(cx + 26 * u, cy - 6 * u); g.lineTo(cx + 12 * u, cy - 6 * u); g.closePath(); g.fill();
  g.fillStyle = '#d9d4ca'; g.beginPath(); g.ellipse(cx - 20 * u, cy + 35 * u, 14 * u, 4 * u, 0, 0, 7); g.fill();
}
function drawChair(g, cx, cy, w) {
  const u = w / 100; g.fillStyle = '#c98b5e'; rr(g, cx - 20 * u, cy - 30 * u, 40 * u, 34 * u, 10 * u); g.fill();
  g.fillStyle = '#b97a4e'; rr(g, cx - 24 * u, cy + 2 * u, 48 * u, 12 * u, 5 * u); g.fill();
  g.strokeStyle = '#3b3b3b'; g.lineWidth = 3 * u; g.beginPath();
  g.moveTo(cx - 18 * u, cy + 14 * u); g.lineTo(cx - 24 * u, cy + 36 * u); g.moveTo(cx + 18 * u, cy + 14 * u); g.lineTo(cx + 24 * u, cy + 36 * u); g.stroke();
}
function drawPlantIcon(g, cx, cy, w) {
  const u = w / 100; g.fillStyle = '#f0ece4'; rr(g, cx - 16 * u, cy + 6 * u, 32 * u, 28 * u, 5 * u); g.fill();
  g.fillStyle = '#4f9a62';
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42; g.save(); g.translate(cx, cy + 6 * u); g.rotate(a + Math.PI / 2); g.beginPath(); g.ellipse(0, -22 * u, 7 * u, 18 * u, 0, 0, 7); g.fill(); g.restore(); }
}

// ——— 手机界面稿（375pt 宽，画布 540×960） ———
export const PHONE = { W: 540, H: 960 };
const U = PHONE.W / 375;
function phoneClip(g, W, H, bg) { rr(g, 0, 0, W, H, 44 * U); g.clip(); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } }
function statusBar(g, W, ink = FIG.INK) {
  txt(g, '9:41', 28 * U, 24 * U, 15 * U, ink, { weight: 600 });
  g.strokeStyle = ink; g.lineWidth = 1.4 * U; rr(g, W - 52 * U, 18 * U, 24 * U, 12 * U, 3.5 * U); g.stroke();
  g.fillStyle = ink; rr(g, W - 50 * U, 20 * U, 17 * U, 8 * U, 2 * U); g.fill();
  for (let i = 0; i < 4; i++) g.fillRect(W - 88 * U + i * 5 * U, (28 - 3 * i) * U, 3 * U, (3 + 3 * i) * U);
}
function button(g, x, y, w, h, label, fill = FIG.BLUE, ink = '#fff', r = 14) {
  g.fillStyle = fill; rr(g, x, y, w, h, r * U); g.fill();
  txt(g, label, x + w / 2, y + h / 2, 17 * U, ink, { weight: 600, align: 'center' });
}
export function screenLogin() {
  return canvas(PHONE.W, PHONE.H, (g, W, H) => {
    phoneClip(g, W, H, '#ffffff'); statusBar(g, W);
    const grd = g.createLinearGradient(W / 2 - 40 * U, 110 * U, W / 2 + 40 * U, 190 * U); grd.addColorStop(0, FIG.BLUE); grd.addColorStop(1, FIG.PURPLE);
    g.fillStyle = grd; rr(g, W / 2 - 38 * U, 108 * U, 76 * U, 76 * U, 22 * U); g.fill();
    txt(g, '栖', W / 2, 147 * U, 40 * U, '#fff', { weight: 600, align: 'center' });
    txt(g, '欢迎回来', 28 * U, 240 * U, 28 * U, FIG.INK, { weight: 700 });
    txt(g, '登录后同步你的收藏与订单', 28 * U, 274 * U, 14 * U, FIG.GRAY);
    for (const [y, s] of [[312, '手机号'], [376, '验证码']]) { g.fillStyle = '#f3f3f4'; rr(g, 24 * U, y * U, W - 48 * U, 52 * U, 12 * U); g.fill(); txt(g, s, 42 * U, (y + 26) * U, 15 * U, '#a8a8a8'); }
    txt(g, '获取验证码', W - 42 * U, 402 * U, 14 * U, FIG.BLUE, { weight: 600, align: 'right' });
    button(g, 24 * U, 458 * U, W - 48 * U, 54 * U, '登录');
    g.strokeStyle = FIG.LINE; g.lineWidth = 1 * U; g.beginPath(); g.moveTo(40 * U, 580 * U); g.lineTo(130 * U, 580 * U); g.moveTo(W - 130 * U, 580 * U); g.lineTo(W - 40 * U, 580 * U); g.stroke();
    txt(g, '其他方式登录', W / 2, 580 * U, 13 * U, '#a8a8a8', { align: 'center' });
    for (let i = -1; i <= 1; i++) circle(g, W / 2 + i * 64 * U, 636 * U, 22 * U, null, '#d9d9d9', 1.4 * U);
    txt(g, '登录即同意《用户协议》与《隐私政策》', W / 2, H - 46 * U, 11 * U, '#b0b0b0', { align: 'center' });
  });
}
export function screenHome() {
  return canvas(PHONE.W, PHONE.H, (g, W, H) => {
    phoneClip(g, W, H, '#f6f5f2'); statusBar(g, W);
    txt(g, '栖居', 24 * U, 78 * U, 26 * U, FIG.INK, { weight: 700 });
    circle(g, W - 40 * U, 78 * U, 17 * U, '#fff'); circle(g, W - 40 * U, 78 * U, 6 * U, null, FIG.INK, 1.6 * U);
    g.fillStyle = '#fff'; rr(g, 24 * U, 108 * U, W - 48 * U, 44 * U, 22 * U); g.fill();
    circle(g, 46 * U, 130 * U, 7 * U, null, '#9a9a9a', 1.8 * U); txt(g, '搜索沙发、灯具、绿植', 62 * U, 130 * U, 14 * U, '#a8a8a8');
    let x = 24 * U;
    ['全部', '沙发', '灯具', '桌椅', '绿植'].forEach((s, i) => {
      g.font = `500 ${14 * U}px ${FONT}`; const w = g.measureText(s).width + 28 * U;
      g.fillStyle = i ? '#fff' : FIG.INK; rr(g, x, 168 * U, w, 32 * U, 16 * U); g.fill();
      txt(g, s, x + w / 2, 184 * U, 14 * U, i ? '#555' : '#fff', { weight: 500, align: 'center' }); x += w + 8 * U;
    });
    const cw = (W - 60 * U) / 2, items = [['云朵沙发', '¥4,299', '#efe7da', drawSofa], ['弧光落地灯', '¥1,180', '#e6eef7', drawLamp], ['焦糖单椅', '¥899', '#f4e6df', drawChair], ['龟背竹', '¥168', '#e4efe6', drawPlantIcon]];
    items.forEach(([name, price, bg, art], i) => {
      const cx = 24 * U + (i % 2) * (cw + 12 * U), cy = 220 * U + Math.floor(i / 2) * 262 * U;
      g.fillStyle = '#fff'; rr(g, cx, cy, cw, 248 * U, 18 * U); g.fill();
      g.save(); rr(g, cx, cy, cw, 168 * U, 18 * U); g.clip(); g.fillStyle = bg; g.fillRect(cx, cy, cw, 168 * U); art(g, cx + cw / 2, cy + 84 * U, cw * 0.7); g.restore();
      txt(g, name, cx + 14 * U, cy + 194 * U, 15 * U, FIG.INK, { weight: 600 });
      txt(g, price, cx + 14 * U, cy + 222 * U, 15 * U, FIG.RED, { weight: 700 });
      circle(g, cx + cw - 24 * U, cy + 222 * U, 12 * U, FIG.INK); txt(g, '+', cx + cw - 24 * U, cy + 221 * U, 16 * U, '#fff', { align: 'center' });
    });
    g.fillStyle = '#fff'; g.fillRect(0, H - 84 * U, W, 84 * U);
    ['首页', '分类', '购物车', '我的'].forEach((s, i) => {
      const cx = W * (i + 0.5) / 4, c = i ? '#9a9a9a' : FIG.BLUE;
      g.fillStyle = c; rr(g, cx - 10 * U, H - 70 * U, 20 * U, 20 * U, 6 * U); g.fill();
      txt(g, s, cx, H - 36 * U, 11 * U, c, { align: 'center', weight: i ? 400 : 600 });
    });
  });
}
// 03 详情：五个图层分开画（共创时刻里它们先炸开、再对齐合成一张稿）
export const LAYER_NAMES = ['背景', '商品图', '标题', '价格 · 选项', '按钮'];
const detailLayers = [
  (g, W, H) => {
    phoneClip(g, W, H, '#ffffff'); statusBar(g, W);
    circle(g, 40 * U, 72 * U, 17 * U, '#f3f3f4'); txt(g, '‹', 39 * U, 70 * U, 26 * U, FIG.INK, { align: 'center' });
    txt(g, '商品详情', W / 2, 72 * U, 17 * U, FIG.INK, { weight: 600, align: 'center' });
    circle(g, W - 40 * U, 72 * U, 17 * U, '#f3f3f4'); txt(g, '♡', W - 40 * U, 73 * U, 18 * U, FIG.INK, { align: 'center' });
  },
  (g, W) => {
    g.fillStyle = '#efe7da'; rr(g, 16 * U, 102 * U, W - 32 * U, 300 * U, 24 * U); g.fill();
    drawSofa(g, W / 2, 244 * U, W * 0.62);
    for (let i = 0; i < 4; i++) { g.fillStyle = i ? 'rgba(0,0,0,.18)' : FIG.INK; rr(g, W / 2 - 30 * U + i * 16 * U - (i ? 0 : 0), 380 * U, i ? 6 * U : 16 * U, 6 * U, 3 * U); g.fill(); }
  },
  (g, W) => {
    txt(g, '云朵沙发 · 三人位', 24 * U, 436 * U, 24 * U, FIG.INK, { weight: 700 });
    txt(g, '羊羔绒面料 · 220 cm · 可拆洗', 24 * U, 468 * U, 14 * U, FIG.GRAY);
    txt(g, '★', 24 * U, 498 * U, 15 * U, FIG.YELLOW); txt(g, '4.9', 42 * U, 498 * U, 14 * U, FIG.INK, { weight: 600 }); txt(g, '2,316 条评价', 70 * U, 498 * U, 13 * U, FIG.GRAY);
    g.fillStyle = '#ececec'; for (let i = 0; i < 3; i++) { rr(g, 24 * U, (664 + i * 22) * U, (i === 2 ? 200 : 327) * U, 10 * U, 5 * U); g.fill(); }
  },
  (g, W) => {
    txt(g, '¥', 24 * U, 556 * U, 18 * U, FIG.RED, { weight: 700 }); txt(g, '4,299', 38 * U, 552 * U, 32 * U, FIG.RED, { weight: 700 });
    txt(g, '¥5,199', 140 * U, 556 * U, 14 * U, '#b0b0b0'); g.fillStyle = '#b0b0b0'; g.fillRect(140 * U, 556 * U, 46 * U, 1.4 * U);
    txt(g, '颜色', 24 * U, 610 * U, 14 * U, FIG.GRAY);
    ['#ebe5da', '#9aa0a6', '#3d6fb6'].forEach((c, i) => { circle(g, (86 + i * 40) * U, 610 * U, 13 * U, c); if (!i) circle(g, 86 * U, 610 * U, 18 * U, null, FIG.BLUE, 2.4 * U); });
  },
  (g, W, H) => {
    g.save(); phoneClip(g, W, H, null);
    g.fillStyle = '#fff'; g.fillRect(0, H - 100 * U, W, 100 * U); g.fillStyle = FIG.LINE; g.fillRect(0, H - 100 * U, W, 1 * U);
    for (let i = 0; i < 2; i++) { g.fillStyle = '#555'; rr(g, (30 + i * 52) * U, H - 82 * U, 20 * U, 20 * U, 5 * U); g.fill(); txt(g, i ? '收藏' : '店铺', (40 + i * 52) * U, H - 50 * U, 10 * U, '#777', { align: 'center' }); }
    button(g, 140 * U, H - 86 * U, W - 164 * U, 52 * U, '加入购物车', FIG.BLUE, '#fff', 26);
    g.restore();
  },
];
// 炸开时每层带一层极淡的白底，空中也读得出是"一张屏"
export function screenDetailLayers() {
  return detailLayers.map((d, i) => canvas(PHONE.W, PHONE.H, (g, W, H) => {
    if (i) { g.fillStyle = 'rgba(13,153,255,.07)'; rr(g, 0, 0, W, H, 44 * U); g.fill(); }
    g.save(); d(g, W, H); g.restore();
  }));
}
export function screenDetail() { return canvas(PHONE.W, PHONE.H, (g, W, H) => { for (const d of detailLayers) { g.save(); d(g, W, H); g.restore(); } }); }
export function screenCart() {
  return canvas(PHONE.W, PHONE.H, (g, W, H) => {
    phoneClip(g, W, H, '#f6f5f2'); statusBar(g, W);
    txt(g, '购物车', 24 * U, 80 * U, 26 * U, FIG.INK, { weight: 700 }); txt(g, '(2)', 112 * U, 82 * U, 18 * U, FIG.GRAY);
    [['云朵沙发 · 三人位', '奶油白 · 220 cm', '¥4,299', '#efe7da', drawSofa], ['弧光落地灯', '哑光黑', '¥729', '#e6eef7', drawLamp]].forEach(([n, s, p, bg, art], i) => {
      const y = (124 + i * 132) * U;
      g.fillStyle = '#fff'; rr(g, 16 * U, y, W - 32 * U, 120 * U, 18 * U); g.fill();
      circle(g, 40 * U, y + 60 * U, 10 * U, FIG.BLUE); txt(g, '✓', 40 * U, y + 60 * U, 12 * U, '#fff', { align: 'center', weight: 700 });
      g.save(); rr(g, 62 * U, y + 14 * U, 92 * U, 92 * U, 12 * U); g.clip(); g.fillStyle = bg; g.fillRect(62 * U, y + 14 * U, 92 * U, 92 * U); art(g, 108 * U, y + 60 * U, 76 * U); g.restore();
      txt(g, n, 168 * U, y + 32 * U, 15 * U, FIG.INK, { weight: 600 }); txt(g, s, 168 * U, y + 56 * U, 12 * U, FIG.GRAY);
      txt(g, p, 168 * U, y + 92 * U, 16 * U, FIG.RED, { weight: 700 });
      g.strokeStyle = '#ddd'; g.lineWidth = 1.2 * U; rr(g, W - 120 * U, y + 78 * U, 84 * U, 28 * U, 14 * U); g.stroke();
      txt(g, '−   1   +', W - 78 * U, y + 92 * U, 13 * U, '#555', { align: 'center' });
    });
    g.fillStyle = '#fff'; g.fillRect(0, H - 100 * U, W, 100 * U);
    txt(g, '合计', 24 * U, H - 60 * U, 14 * U, FIG.GRAY); txt(g, '¥5,028', 62 * U, H - 62 * U, 22 * U, FIG.RED, { weight: 700 });
    button(g, W - 184 * U, H - 86 * U, 160 * U, 52 * U, '去结算 (2)', FIG.BLUE, '#fff', 26);
  });
}
export function screenDone() {
  return canvas(PHONE.W, PHONE.H, (g, W, H) => {
    phoneClip(g, W, H, '#ffffff'); statusBar(g, W);
    circle(g, W / 2, 300 * U, 62 * U, 'rgba(20,174,92,.12)'); circle(g, W / 2, 300 * U, 44 * U, FIG.GREEN);
    g.strokeStyle = '#fff'; g.lineWidth = 8 * U; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(W / 2 - 19 * U, 300 * U); g.lineTo(W / 2 - 4 * U, 315 * U); g.lineTo(W / 2 + 21 * U, 288 * U); g.stroke();
    txt(g, '下单成功', W / 2, 410 * U, 26 * U, FIG.INK, { weight: 700, align: 'center' });
    txt(g, '预计 3 天内送达 · 免费上门安装', W / 2, 446 * U, 14 * U, FIG.GRAY, { align: 'center' });
    g.strokeStyle = '#d9d9d9'; g.lineWidth = 1.4 * U; rr(g, 40 * U, 520 * U, W - 80 * U, 52 * U, 26 * U); g.stroke();
    txt(g, '查看订单', W / 2, 546 * U, 16 * U, FIG.INK, { weight: 600, align: 'center' });
    button(g, 40 * U, 588 * U, W - 80 * U, 52 * U, '继续逛逛', FIG.BLUE, '#fff', 26);
  });
}
// 空着的 03：虚线占位
export function screenSlot() {
  return canvas(PHONE.W, PHONE.H, (g, W, H) => {
    g.fillStyle = 'rgba(13,153,255,.06)'; rr(g, 4, 4, W - 8, H - 8, 44 * U); g.fill();
    g.setLineDash([22, 14]); g.strokeStyle = FIG.BLUE; g.lineWidth = 5; rr(g, 4, 4, W - 8, H - 8, 44 * U); g.stroke(); g.setLineDash([]);
    circle(g, W / 2, H / 2 - 40, 44, null, FIG.BLUE, 5);
    g.fillStyle = FIG.BLUE; g.fillRect(W / 2 - 20, H / 2 - 42, 40, 5); g.fillRect(W / 2 - 2.5, H / 2 - 60, 5, 40);
    txt(g, '03 详情 · 待设计', W / 2, H / 2 + 50, 34, FIG.BLUE, { weight: 600, align: 'center' });
  });
}
// 原型稿背后的柔和投影
export function frameShadow() {
  return canvas(256, 420, (g, W, H) => {
    g.shadowColor = 'rgba(40,40,60,.38)'; g.shadowBlur = 26; g.shadowOffsetY = 10; g.fillStyle = '#fff'; rr(g, 34, 34, W - 68, H - 68, 26); g.fill();
  });
}

// ——— 灯台上的手稿：铅笔线框 + 红笔批注 ———
export const SKETCH = { W: 600, H: 840, phone: [150, 80, 300, 600] };
export function sketch() {
  return canvas(SKETCH.W, SKETCH.H, (g, W, H) => {
    const r = seeded(301);
    g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120,120,140,.18)'; for (let x = 20; x < W; x += 24) for (let y = 20; y < H; y += 24) g.fillRect(x, y, 2, 2);
    const wob = (pts, close = false) => {
      for (let pass = 0; pass < 2; pass++) {
        g.beginPath();
        const all = close ? [...pts, pts[0]] : pts;
        for (let i = 0; i < all.length - 1; i++) {
          const [ax, ay] = all[i], [bx, by] = all[i + 1], n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 30));
          for (let k = 0; k <= n; k++) { const f = k / n, x = ax + (bx - ax) * f + (r() - 0.5) * 2.4, y = ay + (by - ay) * f + (r() - 0.5) * 2.4; (i === 0 && k === 0) ? g.moveTo(x, y) : g.lineTo(x, y); }
        }
        g.stroke();
      }
    };
    const rect = (x, y, w, h) => wob([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
    g.strokeStyle = 'rgba(55,55,60,.78)'; g.lineWidth = 2.2; g.lineCap = 'round';
    const [px, py, pw, ph] = SKETCH.phone;
    rect(px, py, pw, ph);
    rect(px + 14, py + 50, pw - 28, 190); wob([[px + 14, py + 50], [px + pw - 14, py + 240]]); wob([[px + pw - 14, py + 50], [px + 14, py + 240]]);
    g.lineWidth = 3.2; wob([[px + 16, py + 276], [px + 200, py + 276]]); g.lineWidth = 2; wob([[px + 16, py + 300], [px + 150, py + 300]]);
    g.font = `600 30px ${HAND}`; g.fillStyle = 'rgba(55,55,60,.85)'; g.fillText('¥ ????', px + 16, py + 352);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(px + 40 + i * 34, py + 392, 11, 0, 7); g.stroke(); }
    for (let i = 0; i < 3; i++) wob([[px + 16, py + 440 + i * 18], [px + (i === 2 ? 180 : 270), py + 440 + i * 18]]);
    rect(px + 110, py + ph - 70, pw - 126, 48); g.font = `500 22px ${HAND}`; g.fillText('加入购物车', px + 150, py + ph - 39);
    // 红笔批注
    g.strokeStyle = 'rgba(214,52,40,.9)'; g.fillStyle = 'rgba(214,52,40,.92)'; g.lineWidth = 2.6; g.font = `600 28px ${HAND}`;
    wob([[px + pw + 8, py + 130], [px + pw + 60, py + 100]]); g.fillText('大图!', px + pw + 34, py + 92);
    wob([[px - 8, py + 345], [px - 48, py + 330]]); g.fillText('醒目', 20, py + 318);
    g.beginPath(); g.ellipse(px + pw / 2 + 50, py + ph - 46, 120, 40, -0.04, 0, 7); g.stroke();
    wob([[px + pw - 10, py + ph + 6], [px + pw + 30, py + ph + 70]]); g.fillText('主按钮 → 品牌蓝', 250, py + ph + 104);
    g.font = `500 24px ${HAND}`; g.fillStyle = 'rgba(55,55,60,.7)'; g.fillText('03 详情页  v0.1', 28, 46);
  });
}

// ——— 显示器里的 Figma（UI3 浮动面板） ———
export function figmaUI(frames) {
  return canvas(1600, 900, (g, W, H) => {
    g.fillStyle = FIG.CANVAS; g.fillRect(0, 0, W, H);
    // 画布上的五张稿 + 原型连线
    const fw = 150, fh = 266, y0 = 300, xs = [360, 560, 760, 960, 1160];
    g.strokeStyle = FIG.BLUE; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(xs[i] + fw, y0 + 120); g.bezierCurveTo(xs[i] + fw + 30, y0 + 120, xs[i + 1] - 30, y0 + fh / 2, xs[i + 1], y0 + fh / 2); g.stroke(); circle(g, xs[i] + fw, y0 + 120, 5, FIG.BLUE); }
    frames.forEach((c, i) => {
      txt(g, ['01 登录', '02 首页', '03 详情', '04 购物车', '05 完成'][i], xs[i], y0 - 16, 15, i === 2 ? FIG.BLUE : '#777', { weight: 500 });
      g.save(); g.shadowColor = 'rgba(0,0,0,.12)'; g.shadowBlur = 12; g.drawImage(c, xs[i], y0, fw, fh); g.restore();
    });
    g.strokeStyle = FIG.BLUE; g.lineWidth = 2.5; g.strokeRect(xs[2], y0, fw, fh);
    for (const [x, y] of [[0, 0], [fw, 0], [0, fh], [fw, fh]]) { g.fillStyle = '#fff'; g.fillRect(xs[2] + x - 6, y0 + y - 6, 12, 12); g.strokeRect(xs[2] + x - 6, y0 + y - 6, 12, 12); }
    g.fillStyle = FIG.BLUE; rr(g, xs[2] + fw / 2 - 52, y0 + fh + 12, 104, 26, 5); g.fill(); txt(g, '375 × 812', xs[2] + fw / 2, y0 + fh + 25, 15, '#fff', { weight: 600, align: 'center' });
    // 左：图层面板
    const panel = (x, y, w, h) => { g.save(); g.shadowColor = 'rgba(0,0,0,.14)'; g.shadowBlur = 18; g.fillStyle = '#fff'; rr(g, x, y, w, h, 14); g.fill(); g.restore(); };
    panel(14, 14, 270, H - 28);
    txt(g, '栖居 App', 34, 46, 18, FIG.INK, { weight: 700 }); txt(g, 'Drafts', 34, 72, 14, FIG.GRAY);
    g.fillStyle = FIG.LINE; g.fillRect(14, 92, 270, 1); txt(g, '文件     资源', 34, 116, 14, FIG.INK, { weight: 600 });
    const rows = [['#', '01 登录', 0], ['#', '02 首页', 0], ['#', '03 详情', 0, true], ['▢', '按钮', 1], ['T', '价格 · 选项', 1], ['T', '标题', 1], ['▣', '商品图', 1], ['▭', '背景', 1], ['#', '04 购物车', 0], ['#', '05 完成', 0]];
    rows.forEach(([ic, s, ind, sel], i) => {
      const y = 152 + i * 34;
      if (sel) { g.fillStyle = '#e5f4ff'; g.fillRect(14, y - 16, 270, 32); }
      txt(g, ic, 36 + ind * 22, y, 15, sel ? FIG.BLUE : '#888', { weight: 600 }); txt(g, s, 60 + ind * 22, y, 15, sel ? FIG.BLUE : FIG.INK, { weight: sel ? 600 : 400 });
    });
    // 右：属性面板
    panel(W - 284, 14, 270, H - 28);
    txt(g, '设计', W - 262, 46, 15, FIG.INK, { weight: 700 }); txt(g, '原型', W - 212, 46, 15, FIG.GRAY); txt(g, '检查', W - 162, 46, 15, FIG.GRAY);
    g.fillStyle = FIG.LINE; g.fillRect(W - 284, 68, 270, 1);
    const prop = (y, title) => { txt(g, title, W - 262, y, 14, FIG.INK, { weight: 600 }); };
    prop(98, 'Frame');
    for (const [i, s] of [[0, 'W  375'], [1, 'H  812']]) { g.fillStyle = '#f3f3f3'; rr(g, W - 262 + i * 122, 116, 112, 32, 6); g.fill(); txt(g, s, W - 250 + i * 122, 132, 14, FIG.INK); }
    prop(186, '自动布局'); for (let i = 0; i < 3; i++) { g.fillStyle = i === 1 ? '#e5f4ff' : '#f3f3f3'; rr(g, W - 262 + i * 44, 204, 36, 32, 6); g.fill(); }
    txt(g, '间距  24', W - 120, 220, 14, FIG.INK);
    prop(274, '填充'); g.fillStyle = '#fff'; g.strokeStyle = '#ccc'; g.lineWidth = 1; g.fillRect(W - 262, 292, 22, 22); g.strokeRect(W - 262, 292, 22, 22); txt(g, 'FFFFFF   100%', W - 230, 303, 14, FIG.INK);
    prop(350, '颜色样式'); [FIG.BLUE, FIG.PURPLE, FIG.RED, FIG.YELLOW, FIG.GREEN, FIG.INK].forEach((c, i) => circle(g, W - 250 + i * 36, 384, 12, c));
    prop(430, '文字样式'); [['Aa', '标题 / 24 Bold'], ['Aa', '正文 / 15 Regular'], ['Aa', '注释 / 12 Medium']].forEach(([a, s], i) => { txt(g, a, W - 262, 466 + i * 34, 16, FIG.INK, { weight: 700 }); txt(g, s, W - 222, 466 + i * 34, 14, '#555'); });
    // 底部工具栏
    g.save(); g.shadowColor = 'rgba(0,0,0,.16)'; g.shadowBlur = 16; g.fillStyle = '#fff'; rr(g, W / 2 - 190, H - 84, 380, 56, 14); g.fill(); g.restore();
    g.fillStyle = FIG.BLUE; rr(g, W / 2 - 180, H - 76, 40, 40, 8); g.fill();
    ['↖', '#', '▢', '✒', 'T', '◯', '✦', '</>'].forEach((s, i) => txt(g, s, W / 2 - 160 + i * 46, H - 56, 20, i ? (s === '✦' ? FIG.PURPLE : FIG.INK) : '#fff', { align: 'center', weight: 600 }));
    // 协作者
    const cur = (x, y, c, name) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y + 26); g.lineTo(x + 12, y + 15); g.lineTo(x + 24, y + 13); g.closePath(); g.fill(); g.font = `600 14px ${FONT}`; const w = g.measureText(name).width + 16; rr(g, x + 16, y + 24, w, 24, 6); g.fill(); txt(g, name, x + 24, y + 36, 14, '#fff', { weight: 600 }); };
    cur(640, 470, FIG.ORANGE, '产品 · 小林'); cur(860, 250, FIG.PURPLE, 'AI');
  });
}

// ——— 墙上的东西 ———
export function moodboard() {
  return canvas(1100, 520, (g, W, H) => {
    const r = seeded(7);
    g.fillStyle = '#caa478'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '90,60,30' : '255,240,210'},${0.08 + r() * 0.12})`; g.fillRect(r() * W, r() * H, 2 + r() * 3, 2 + r() * 3); }
    const card = (x, y, w, h, rot, draw, pin = FIG.RED) => {
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot);
      g.shadowColor = 'rgba(40,25,10,.35)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.fillStyle = '#fff'; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent';
      g.save(); g.translate(-w / 2, -h / 2); draw(w, h); g.restore();
      circle(g, 0, -h / 2 + 12, 9, pin); circle(g, -3, -h / 2 + 9, 3, 'rgba(255,255,255,.7)');
      g.restore();
    };
    // 建筑：拱门
    card(30, 40, 230, 290, -0.04, (w, h) => { g.fillStyle = '#e8c3a0'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#f6e7d6'; for (let i = 0; i < 3; i++) { const x = 30 + i * 62; g.fillRect(x, 120, 46, 150); g.beginPath(); g.arc(x + 23, 120, 23, Math.PI, 0); g.fill(); } g.fillStyle = '#b8765a'; g.fillRect(10, h - 40, w - 20, 30); });
    // 渐变：黄昏
    card(290, 30, 210, 210, 0.05, (w, h) => { const gr = g.createLinearGradient(0, 10, 0, h - 10); gr.addColorStop(0, '#ffb98a'); gr.addColorStop(1, '#8b7fe0'); g.fillStyle = gr; g.fillRect(10, 10, w - 20, h - 20); circle(g, w / 2, h * 0.62, 34, '#ffe6b3'); }, FIG.BLUE);
    // 色卡条
    card(530, 50, 120, 330, -0.02, (w, h) => { [FIG.BLUE, FIG.PURPLE, FIG.RED, FIG.YELLOW].forEach((c, i) => { g.fillStyle = c; g.fillRect(10, 10 + i * 78, w - 20, 54); txt(g, ['2925 C', '2577 C', '172 C', '7406 C'][i], 14, 76 + i * 78, 13, '#333', { weight: 600 }); }); }, FIG.GREEN);
    // 字体卡
    card(680, 40, 200, 200, 0.03, (w, h) => { txt(g, 'Aa', 24, 92, 90, FIG.INK, { weight: 700, font: '"Songti SC","STSong",serif' }); txt(g, '思源宋体 / Bold', 24, 160, 16, '#666'); txt(g, '天地玄黄 宇宙洪荒', 24, 184, 14, '#999'); });
    // 宝丽来：绿植
    card(900, 60, 170, 210, -0.06, (w, h) => { g.fillStyle = '#dfeadf'; g.fillRect(12, 12, w - 24, w - 24); g.save(); g.translate(w / 2, w - 30); for (let i = 0; i < 7; i++) { g.save(); g.rotate((i - 3) * 0.38); g.fillStyle = i % 2 ? '#3f8a52' : '#5f9e6e'; g.beginPath(); g.ellipse(0, -48, 13, 40, 0, 0, 7); g.fill(); g.restore(); } g.restore(); txt(g, '自然 · 留白', 16, h - 24, 15, '#555', { font: HAND }); });
    // 截图 + 红圈
    card(300, 270, 260, 200, 0.02, (w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#ddd'; for (let i = 0; i < 4; i++) g.fillRect(24, 30 + i * 30, 120 + (i % 2) * 60, 12); g.fillStyle = FIG.BLUE; rr(g, 24, 150, 110, 30, 8); g.fill(); g.strokeStyle = FIG.RED; g.lineWidth = 4; g.beginPath(); g.ellipse(80, 165, 76, 30, 0, 0, 7); g.stroke(); }, FIG.YELLOW);
    // 面料小样
    card(690, 280, 170, 170, -0.03, (w, h) => { g.fillStyle = '#ebe5da'; g.fillRect(10, 10, w - 20, h - 20); for (let i = 0; i < 260; i++) circle(g, 14 + r() * (w - 28), 14 + r() * (h - 28), 2 + r() * 2.5, 'rgba(255,255,255,.75)'); });
    card(890, 300, 180, 160, 0.04, (w, h) => { g.fillStyle = FIG.INK; g.fillRect(10, 10, w - 20, h - 20); txt(g, 'Less,', 24, 56, 30, '#fff', { weight: 700 }); txt(g, 'but better.', 24, 96, 26, '#fff', { weight: 700 }); txt(g, '— D. Rams', 24, 132, 14, '#aaa'); }, FIG.BLUE);
    // 便签胶带
    g.fillStyle = 'rgba(255,205,41,.7)'; g.save(); g.translate(150, 26); g.rotate(-0.2); g.fillRect(-40, -10, 80, 22); g.restore();
  });
}
export function poster() {
  return canvas(500, 700, (g, W, H) => {
    g.fillStyle = '#f2ede3'; g.fillRect(0, 0, W, H);
    circle(g, 300, 250, 150, FIG.BLUE);
    g.fillStyle = FIG.INK; g.save(); g.translate(150, 330); g.rotate(-0.5); g.fillRect(-160, -18, 320, 36); g.restore();
    g.fillStyle = FIG.YELLOW; g.beginPath(); g.moveTo(60, 120); g.lineTo(200, 120); g.lineTo(60, 260); g.closePath(); g.fill();
    g.fillStyle = FIG.RED; g.fillRect(360, 420, 70, 70);
    txt(g, 'FORM', 40, 560, 78, FIG.INK, { weight: 800, font: 'Helvetica, Arial, sans-serif' });
    txt(g, 'FOLLOWS FEELING', 42, 616, 26, FIG.INK, { weight: 700, font: 'Helvetica, Arial, sans-serif' });
    txt(g, 'Atelier 301 — 2026', 42, 656, 16, '#777', { font: 'Helvetica, Arial, sans-serif' });
  });
}
export const STICKY_COLORS = ['#ffd966', '#ffc7c2', '#b3efbd', '#bde3ff', '#e4ccff', '#ffc470'];
export function sticky(color, lines, who) {
  return canvas(256, 256, (g, W, H) => {
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, H - 40, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = gr; g.fillRect(0, H - 40, W, 40);
    lines.forEach((s, i) => txt(g, s, 22, 62 + i * 46, 36, '#2a2a2a', { weight: 600, font: HAND }));
    txt(g, who, W - 18, H - 22, 20, 'rgba(0,0,0,.45)', { align: 'right' });
  });
}
export function styleBoard() {
  return canvas(1000, 600, (g, W, H) => {
    g.fillStyle = '#ffffff'; rr(g, 0, 0, W, H, 24); g.fill();
    txt(g, '颜色样式', 50, 60, 30, FIG.INK, { weight: 700 });
    [['Brand / Blue', FIG.BLUE], ['Brand / Purple', FIG.PURPLE], ['Alert / Red', FIG.RED], ['Accent / Yellow', FIG.YELLOW], ['Success / Green', FIG.GREEN], ['Ink / 900', FIG.INK]].forEach(([n, c], i) => {
      const x = 50 + (i % 3) * 310, y = 100 + Math.floor(i / 3) * 110;
      g.fillStyle = c; rr(g, x, y, 80, 80, 16); g.fill(); txt(g, n, x + 98, y + 28, 22, FIG.INK, { weight: 600 }); txt(g, c.toUpperCase(), x + 98, y + 58, 20, FIG.GRAY);
    });
    txt(g, '文字样式', 50, 360, 30, FIG.INK, { weight: 700 });
    [['标题 / 32 Bold', 44, 700], ['正文 / 16 Regular', 28, 400], ['注释 / 12 Medium', 22, 500]].forEach(([s, size, w], i) => { txt(g, 'Aa', 50, 420 + i * 60, size, FIG.INK, { weight: w }); txt(g, s, 150, 420 + i * 60, 22, '#555'); });
  });
}
// 地毯 = Figma 底部工具栏
export function toolbar() {
  return canvas(1400, 320, (g, W, H) => {
    g.fillStyle = '#fbfbfa'; rr(g, 0, 0, W, H, 70); g.fill();
    g.strokeStyle = '#e4e2dd'; g.lineWidth = 6; rr(g, 6, 6, W - 12, H - 12, 66); g.stroke();
    const n = 9, step = (W - 160) / n, cy = H / 2;
    for (let i = 0; i < n; i++) {
      const cx = 80 + step * (i + 0.5);
      if (i === 0) { g.fillStyle = FIG.BLUE; rr(g, cx - 64, cy - 64, 128, 128, 26); g.fill(); }
      const ink = i === 0 ? '#fff' : i === 7 ? FIG.PURPLE : FIG.INK;
      g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      switch (i) {
        case 0: g.moveTo(cx - 22, cy - 34); g.lineTo(cx - 22, cy + 30); g.lineTo(cx - 6, cy + 14); g.lineTo(cx + 22, cy + 14); g.closePath(); g.fill(); break;
        case 1: g.moveTo(cx - 14, cy - 38); g.lineTo(cx - 14, cy + 38); g.moveTo(cx + 14, cy - 38); g.lineTo(cx + 14, cy + 38); g.moveTo(cx - 38, cy - 14); g.lineTo(cx + 38, cy - 14); g.moveTo(cx - 38, cy + 14); g.lineTo(cx + 38, cy + 14); g.stroke(); break;
        case 2: rr(g, cx - 32, cy - 32, 64, 64, 4); g.stroke(); break;
        case 3: g.moveTo(cx, cy - 38); g.lineTo(cx + 26, cy + 4); g.lineTo(cx, cy + 34); g.lineTo(cx - 26, cy + 4); g.closePath(); g.stroke(); g.beginPath(); g.arc(cx, cy + 2, 6, 0, 7); g.fill(); break;
        case 4: g.moveTo(cx - 30, cy - 32); g.lineTo(cx + 30, cy - 32); g.moveTo(cx, cy - 32); g.lineTo(cx, cy + 34); g.stroke(); break;
        case 5: g.arc(cx, cy - 4, 32, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(cx - 22, cy + 20); g.lineTo(cx - 32, cy + 38); g.lineTo(cx - 6, cy + 28); g.stroke(); break;
        case 6: g.fillStyle = '#e4e2dd'; g.fillRect(cx - 3, cy - 50, 6, 100); break;
        case 7: for (const [sx, sy, s] of [[0, 0, 1], [30, -28, 0.45]]) { g.beginPath(); g.moveTo(cx + sx, cy + sy - 40 * s); g.quadraticCurveTo(cx + sx, cy + sy, cx + sx + 40 * s, cy + sy); g.quadraticCurveTo(cx + sx, cy + sy, cx + sx, cy + sy + 40 * s); g.quadraticCurveTo(cx + sx, cy + sy, cx + sx - 40 * s, cy + sy); g.quadraticCurveTo(cx + sx, cy + sy, cx + sx, cy + sy - 40 * s); g.fill(); } break;
        case 8: g.moveTo(cx - 14, cy - 26); g.lineTo(cx - 40, cy); g.lineTo(cx - 14, cy + 26); g.moveTo(cx + 14, cy - 26); g.lineTo(cx + 40, cy); g.lineTo(cx + 14, cy + 26); g.stroke(); break;
      }
    }
  });
}
// 地面上的组件集虚线框
export function componentSet(xs, w) {
  return canvas(1120, 500, (g, W, H) => {
    g.setLineDash([26, 16]); g.strokeStyle = FIG.PURPLE; g.lineWidth = 7; rr(g, 6, 6, W - 12, H - 12, 22); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(151,71,255,.07)'; rr(g, 6, 6, W - 12, H - 12, 22); g.fill();
    txt(g, '◆ 植物', 34, 50, 42, FIG.PURPLE, { weight: 700 });
    xs.forEach((x, i) => { const cx = (x / w + 0.5) * W; txt(g, ['状态=默认', '状态=茂盛', '状态=缺水'][i], cx, H - 48, 40, FIG.PURPLE, { weight: 600, align: 'center' }); });
  });
}
export function label(s, { color = '#7a7a7a', size = 44, weight = 500, w = 640, h = 72, align = 'left', bg = null, icon = null } = {}) {
  return canvas(w, h, (g, W, H) => {
    let x = align === 'left' ? 4 : W / 2;
    if (bg) { g.fillStyle = bg; rr(g, 0, 0, W, H, H * 0.25); g.fill(); x = align === 'left' ? H * 0.35 : W / 2; }
    if (icon) { txt(g, icon, x, H / 2 + 2, size, color, { weight: 700 }); g.font = `700 ${size}px ${FONT}`; x += g.measureText(icon).width + size * 0.35; }
    txt(g, s, x, H / 2 + 2, size, color, { weight, align });
  });
}

// ——— 叠加层（屏幕空间大小） ———
// 返回 { c, center:[u,v] } —— center 是 Sprite 锚点
export function cursorArt(name, color) {
  const fs = 30, pad = 14;
  const c = canvas(10, 10, () => {});
  const g0 = c.getContext('2d'); g0.font = `600 ${fs}px ${FONT}`; const tw = g0.measureText(name).width;
  const W = Math.ceil(46 + tw + pad * 2 + 8), H = 104;
  c.width = W; c.height = H; const g = c.getContext('2d');
  g.save(); g.translate(6, 6); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
  g.fillStyle = color; g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(11, 40); g.lineTo(19, 24); g.lineTo(37, 21); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.fillStyle = color; rr(g, 30, 46, tw + pad * 2, 48, 12); g.fill();
  txt(g, name, 30 + pad, 71, fs, '#fff', { weight: 600 });
  return { c, center: [6 / W, 1 - 6 / H] };
}
export function pillArt(s, bg = FIG.BLUE, fg = '#fff', fs = 28) {
  const c = canvas(10, 10, () => {}); const g0 = c.getContext('2d'); g0.font = `600 ${fs}px ${FONT}`;
  const W = Math.ceil(g0.measureText(s).width + fs * 1.1), H = Math.ceil(fs * 1.7);
  c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = bg; rr(g, 0, 0, W, H, 8); g.fill(); txt(g, s, W / 2, H / 2 + 1, fs, fg, { weight: 600, align: 'center' });
  return { c };
}
export function commentArt(who, color, text) {
  const fs = 26; const c = canvas(10, 10, () => {}); const g0 = c.getContext('2d'); g0.font = `400 ${fs}px ${FONT}`;
  const tw = Math.max(g0.measureText(text).width, 120), W = Math.ceil(tw + 112), H = 118;
  c.width = W; c.height = H; const g = c.getContext('2d');
  // 头像气泡（左下角是尖的）
  g.fillStyle = color; g.beginPath(); g.moveTo(4, H - 4); g.lineTo(4, H - 34); g.arc(34, H - 34, 30, Math.PI, Math.PI * 1.5); g.arc(34, H - 34, 30, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
  txt(g, who[0], 34, H - 33, 26, '#fff', { weight: 700, align: 'center' });
  g.save(); g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 10; g.shadowOffsetY = 3; g.fillStyle = '#fff'; rr(g, 74, 4, W - 80, 86, 14); g.fill(); g.restore();
  txt(g, who, 92, 30, 22, FIG.INK, { weight: 700 }); txt(g, '刚刚', 92 + g.measureText(who).width + 14, 31, 18, '#999');
  txt(g, text, 92, 64, fs, '#333');
  return { c, center: [4 / W, 4 / H] };
}
export function handleArt() { return { c: canvas(32, 32, (g) => { g.fillStyle = '#fff'; g.fillRect(4, 4, 24, 24); g.strokeStyle = FIG.BLUE; g.lineWidth = 4; g.strokeRect(4, 4, 24, 24); }) }; }
export function ringArt(color = FIG.BLUE) { return { c: canvas(128, 128, (g) => { circle(g, 64, 64, 56, null, color, 6); }) }; }
