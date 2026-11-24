import * as T from 'three';
import { M, mat, bx, cy, ball, tor, rod, pl, canvasTex, printMat, screenMat, legs, monitor, rollingStand, tableLamp, books, FONT } from './attic-kit.js';

// ——— 顶楼家具库 · 职业件：金融 / 教师 / 产品经理 / 律师 / 医生 / 运营 / 研究员 ———
// 画面里的字和图表都是画布贴图：每件只在第一次被摆出来时画一次。

// ——— 贴图 ———
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function kline(c, x, y, w, h, n, seed, up = '#d9675a', dn = '#4fa37a') {
  const r = rnd(seed); let v = 0.5; const bw = w / n;
  for (let i = 0; i < n; i++) {
    const o = v, cl = Math.min(0.92, Math.max(0.08, v + (r() - 0.46) * 0.16)), hi = Math.max(o, cl) + r() * 0.05, lo = Math.min(o, cl) - r() * 0.05; v = cl;
    const X = x + i * bw + bw / 2, Y = (t) => y + h - t * h;
    c.strokeStyle = c.fillStyle = cl >= o ? up : dn; c.lineWidth = 1;
    c.beginPath(); c.moveTo(X, Y(hi)); c.lineTo(X, Y(lo)); c.stroke();
    c.fillRect(X - bw * 0.32, Y(Math.max(o, cl)), bw * 0.64, Math.max(1.5, Math.abs(cl - o) * h));
  }
}
function txt(c, s, x, y, size, color, w = 600, align = 'left') { c.font = `${w} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); }
const darkScreen = (c, W, H) => { c.fillStyle = '#18211f'; c.fillRect(0, 0, W, H); };

const TEX = {
  kline: (seed) => canvasTex(320, 190, (c, W, H) => { darkScreen(c, W, H); c.strokeStyle = 'rgba(255,255,255,.07)'; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(0, i * H / 5); c.lineTo(W, i * H / 5); c.stroke(); } kline(c, 10, 26, W - 20, H - 40, 26, seed); txt(c, ['沪深300', '纳指', 'BTC'][seed % 3], 12, 20, 13, '#e9dfc8'); txt(c, seed % 2 ? '+1.82%' : '-0.64%', W - 12, 20, 13, seed % 2 ? '#e07b6c' : '#63b98d', 600, 'right'); }),
  ticker: () => canvasTex(560, 340, (c, W, H) => {
    darkScreen(c, W, H); txt(c, '今日行情', 22, 38, 22, '#efe4cb'); txt(c, '14:32:07', W - 22, 38, 16, '#9fb0aa', 500, 'right');
    kline(c, 20, 60, W - 200, 190, 34, 7); c.strokeStyle = '#e3c27a'; c.lineWidth = 2; c.beginPath(); const r = rnd(3); for (let i = 0; i <= 34; i++) { const X = 20 + i * (W - 200) / 34, Y = 120 + Math.sin(i / 5) * 40 + r() * 10; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke();
    const L = [['贵州茅台', '+2.14%', 1], ['宁德时代', '-0.87%', 0], ['招商银行', '+0.56%', 1], ['腾讯控股', '+1.30%', 1], ['美元/人民币', '-0.12%', 0]];
    L.forEach(([n, v, u], i) => { txt(c, n, W - 162, 80 + i * 36, 15, '#d8d2c2', 500); txt(c, v, W - 22, 80 + i * 36, 15, u ? '#e07b6c' : '#63b98d', 600, 'right'); });
    c.fillStyle = '#b7924b'; c.fillRect(0, H - 52, W, 52); txt(c, 'AI 研报摘要 · 三家公司上调全年指引 · 风险偏好回升 · 关注成交量', 20, H - 20, 17, '#1d2421', 600);
  }),
  blackboard: () => canvasTex(520, 330, (c, W, H) => {
    c.fillStyle = '#36503f'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 40; i++) c.fillRect((i * 97) % W, (i * 53) % H, 60, 10);
    const ch = 'rgba(245,242,230,.92)'; txt(c, '今天：怎么向 AI 提一个好问题', 26, 48, 25, ch, 500);
    txt(c, '① 说清楚背景', 34, 104, 20, ch, 400); txt(c, '② 给出例子', 34, 142, 20, ch, 400); txt(c, '③ 让它先列思路', 34, 180, 20, ch, 400);
    txt(c, 'a² + b² = c²', 300, 120, 24, 'rgba(240,214,150,.95)', 400);
    c.strokeStyle = ch; c.lineWidth = 2.5; c.beginPath(); c.moveTo(310, 230); c.lineTo(310, 160); c.lineTo(420, 230); c.closePath(); c.stroke();
    txt(c, '作业：用自己的话复述一遍', 30, 290, 18, 'rgba(232,170,160,.95)', 400);
  }),
  kanban: () => canvasTex(520, 330, (c, W, H) => {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, W, H);
    const cols = [['需求池', '#f2d36b'], ['进行中', '#9cc8b2'], ['已上线', '#e9a99c']];
    cols.forEach(([n, col], k) => {
      const x = 16 + k * 168; txt(c, n, x + 4, 32, 19, '#36403c'); c.strokeStyle = '#d7d1c3'; c.lineWidth = 1.5; if (k) { c.beginPath(); c.moveTo(x - 6, 14); c.lineTo(x - 6, H - 14); c.stroke(); }
      const n2 = [5, 3, 4][k];
      for (let i = 0; i < n2; i++) { const xx = x + (i % 2) * 74, yy = 48 + Math.floor(i / 2) * 82; c.save(); c.translate(xx + 34, yy + 34); c.rotate(((i * 7 + k * 3) % 5 - 2) * 0.03); c.fillStyle = col; c.fillRect(-32, -32, 64, 64); c.fillStyle = 'rgba(40,50,46,.55)'; for (let l = 0; l < 3; l++) c.fillRect(-24, -18 + l * 13, 48 - l * 12, 4); c.restore(); }
    });
  }),
  roadmap: () => canvasTex(300, 420, (c, W, H) => {
    c.fillStyle = '#fbf7ec'; c.fillRect(0, 0, W, H); txt(c, '2027 路线图', 20, 44, 26, '#2e3a35'); txt(c, 'Roadmap · v3', 20, 68, 13, '#8a8474', 500);
    ['Q1', 'Q2', 'Q3', 'Q4'].forEach((q, i) => txt(c, q, 70 + i * 56, 98, 13, '#8a8474', 600));
    const R = [['AI 助手', '#9cc8b2', 0, 2.2], ['会员体系', '#f2d36b', 1, 2], ['国际化', '#e9a99c', 2, 1.8], ['数据看板', '#9fb6cf', 0.5, 1.5], ['开放平台', '#c9b7e0', 2.5, 1.5]];
    R.forEach(([n, col, s, l], i) => { const y = 120 + i * 56; txt(c, n, 20, y + 30, 13, '#36403c', 500); c.fillStyle = col; c.fillRect(70 + s * 56, y + 12, l * 56, 26); });
    c.strokeStyle = '#c0574a'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(70 + 1.4 * 56, 104); c.lineTo(70 + 1.4 * 56, H - 30); c.stroke();
  }),
  persona: () => canvasTex(260, 380, (c, W, H) => {
    c.fillStyle = '#fbf7ec'; c.fillRect(0, 0, W, H); c.fillStyle = '#e9dcc0'; c.beginPath(); c.arc(W / 2, 92, 54, 0, 7); c.fill();
    c.fillStyle = '#b98d6a'; c.beginPath(); c.arc(W / 2, 80, 24, 0, 7); c.fill(); c.beginPath(); c.ellipse(W / 2, 136, 38, 26, 0, Math.PI, 0); c.fill();
    txt(c, '小林 · 28 岁', W / 2, 180, 20, '#2e3a35', 600, 'center'); txt(c, '新手妈妈 / 下班后才有空', W / 2, 204, 13, '#8a8474', 500, 'center');
    ['想要：三分钟搞定', '痛点：选项太多', '场景：地铁上单手'].forEach((s, i) => { c.fillStyle = ['#f2d36b', '#e9a99c', '#9cc8b2'][i]; c.fillRect(22, 230 + i * 42, 8, 26); txt(c, s, 40, 250 + i * 42, 15, '#36403c', 500); });
  }),
  xray: () => canvasTex(300, 360, (c, W, H) => {
    const bg = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 220); bg.addColorStop(0, '#5d7f93'); bg.addColorStop(1, '#14232c'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(236,244,246,.82)'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(W / 2, 40); c.lineTo(W / 2, H - 50); c.stroke();
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const y = 80 + i * 28; c.lineWidth = 5; c.beginPath(); c.moveTo(W / 2 + s * 6, y); c.quadraticCurveTo(W / 2 + s * (90 - i * 2), y - 18, W / 2 + s * (104 - i * 4), y + 26); c.stroke(); }
    c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(W / 2 + s * 14, 62); c.lineTo(W / 2 + s * 112, 50); c.stroke(); }
    txt(c, 'L', 20, 34, 18, 'rgba(255,255,255,.8)'); txt(c, 'AI 辅助阅片 · 未见明显异常', W / 2, H - 16, 13, 'rgba(255,255,255,.85)', 500, 'center');
  }),
  dashboard: () => canvasTex(520, 320, (c, W, H) => {
    c.fillStyle = '#1b2326'; c.fillRect(0, 0, W, H); txt(c, '今日 GMV', 22, 36, 15, '#9fb0aa', 500); txt(c, '¥ 1,284,560', 22, 78, 34, '#f1e6cc', 700); txt(c, '较昨日 +18.4%', 22, 102, 14, '#e3a06a', 600);
    [['新增用户', '23,418'], ['转化率', '6.2%'], ['客单价', '¥ 187']].forEach(([a, b], i) => { const x = 270 + i * 82; txt(c, a, x, 36, 12, '#9fb0aa', 500); txt(c, b, x, 62, 17, '#f1e6cc', 700); });
    const r = rnd(11); c.fillStyle = '#e3a06a'; for (let i = 0; i < 12; i++) { const h = 30 + r() * 110; c.fillRect(24 + i * 20, H - 24 - h, 12, h); }
    c.strokeStyle = '#7fc2a2'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 20; i++) { const X = 280 + i * 11.5, Y = H - 50 - (i * 5 + Math.sin(i) * 14); i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke();
    c.fillStyle = 'rgba(127,194,162,.15)'; c.lineTo(510, H - 24); c.lineTo(280, H - 24); c.fill();
  }),
  poster: () => canvasTex(240, 560, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e98a5c'); g.addColorStop(1, '#c4503f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,240,210,.9)'; c.beginPath(); c.arc(W / 2, 180, 76, 0, 7); c.fill();
    txt(c, '周年庆', W / 2, 196, 40, '#c4503f', 800, 'center'); txt(c, '会员日', W / 2, 330, 46, '#fff3dc', 800, 'center'); txt(c, '全场满 199 减 30', W / 2, 372, 18, '#fff3dc', 500, 'center');
    c.fillStyle = '#fff3dc'; c.fillRect(40, 420, W - 80, 46); txt(c, '扫码进群', W / 2, 451, 20, '#c4503f', 700, 'center'); txt(c, '11.11 — 11.13', W / 2, 520, 16, 'rgba(255,243,220,.85)', 500, 'center');
  }),
  code: (seed) => canvasTex(320, 190, (c, W, H) => {
    darkScreen(c, W, H); const r = rnd(seed); const C = ['#e3c27a', '#86c2a8', '#d9998a', '#a9b8d6', '#cfc8b8'];
    for (let i = 0; i < 11; i++) { let x = 14 + (i % 4 > 1 ? 18 : 0); const y = 18 + i * 15.5; c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(4, y - 7, 5, 4); for (let k = 0; k < 2 + (r() * 4 | 0); k++) { const w = 14 + r() * 44; c.fillStyle = C[(r() * 5) | 0]; c.fillRect(x, y - 8, w, 6); x += w + 6; } }
  }),
  plot: () => canvasTex(320, 190, (c, W, H) => {
    c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, W, H); c.strokeStyle = '#b9b3a4'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(30, 16); c.lineTo(30, H - 26); c.lineTo(W - 12, H - 26); c.stroke();
    const r = rnd(5); c.fillStyle = '#6c8aa6'; for (let i = 0; i < 60; i++) { const x = r(), y = x * 0.75 + (r() - 0.5) * 0.3; c.beginPath(); c.arc(30 + x * (W - 50), H - 26 - y * (H - 50), 2.4, 0, 7); c.fill(); }
    c.strokeStyle = '#c0574a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(30, H - 30); c.lineTo(W - 20, 40); c.stroke(); txt(c, 'R² = 0.87', W - 20, 30, 14, '#c0574a', 600, 'right');
  }),
  label: (s, bg = '#f3ead7', fg = '#3b4541', w = 160, h = 60) => canvasTex(w, h, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); txt(c, s, W / 2, H / 2 + 8, 22, fg, 700, 'center'); }),
};

// 大屏：白框 + 屏幕
function bigScreen(g, w, h, y, t, k = 0.55, frame = M.black) { bx(g, 0, y, -0.01, w + 0.05, h + 0.05, 0.04, frame); pl(g, 0, y, 0.0105, w, h, screenMat(t, k)); }

export const JOBS = {
  // ——— 金融 ———
  tradingDesk(g) {
    bx(g, 0, 0.74, 0, 1.6, 0.05, 0.75, M.walnutDark); for (const s of [-1, 1]) bx(g, s * 0.76, 0.36, 0, 0.05, 0.72, 0.7, M.black);
    bx(g, 0, 0.45, -0.34, 1.5, 0.5, 0.02, M.black);
    rod(g, [0, 0.76, -0.25], [0, 1.0, -0.25], 0.02, M.steel); bx(g, 0, 1.0, -0.25, 1.3, 0.03, 0.03, M.steel);
    monitor(g, 0, 0.73, -0.24, 0.5, 0.3, screenMat(TEX.kline(1)));
    monitor(g, -0.54, 0.73, -0.16, 0.5, 0.3, screenMat(TEX.kline(2)), 0.35);
    monitor(g, 0.54, 0.73, -0.16, 0.5, 0.3, screenMat(TEX.kline(4)), -0.35);
    bx(g, 0, 0.775, 0.12, 0.44, 0.015, 0.14, M.black); bx(g, 0.34, 0.772, 0.14, 0.06, 0.012, 0.1, M.black);
    cy(g, -0.5, 0.82, 0.15, 0.045, 0.04, 0.11, M.white); bx(g, -0.28, 0.772, 0.16, 0.18, 0.01, 0.22, M.paper).rotation.y = 0.2;
  },
  tickerBoard(g) { rollingStand(g, 0.9, 1.75); bigScreen(g, 1.02, 0.62, 1.32, TEX.ticker(), 0.6); bx(g, 0, 0.9, 0, 0.9, 0.03, 0.04, M.steel); },
  safe(g) {
    bx(g, 0, 0.38, 0, 0.56, 0.72, 0.52, M.black); bx(g, 0, 0.38, 0.262, 0.48, 0.62, 0.01, mat('#3a403d', { roughness: 0.45, metalness: 0.3 }));
    const d = cy(g, -0.08, 0.46, 0.275, 0.07, 0.07, 0.03, M.gold, 32); d.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const h = cy(g, 0.14, 0.38, 0.28, 0.012, 0.012, 0.12, M.gold, 8); h.rotation.z = i * Math.PI / 3; }
    bx(g, 0, 0.04, 0, 0.6, 0.08, 0.56, M.black);
    for (const [x, z, y] of [[-0.12, 0, 0.77], [0.04, 0, 0.77], [-0.04, 0.02, 0.81]]) { const b = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 0.04, 4), M.gold); b.position.set(x, y, z); b.rotation.y = Math.PI / 4; b.scale.set(1, 1, 0.55); b.castShadow = true; g.add(b); }
  },
  piggy(g) {
    cy(g, 0, 0.3, 0, 0.16, 0.18, 0.6, M.white, 28); cy(g, 0, 0.61, 0, 0.2, 0.2, 0.03, M.oak, 28);
    const pk = mat('#e9b0a4');
    ball(g, 0, 0.76, 0, 0.14, pk, [1.25, 1, 1]); const sn = cy(g, 0.17, 0.76, 0, 0.05, 0.05, 0.04, pk, 18); sn.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { ball(g, 0.18, 0.765, s * 0.018, 0.009, M.ink); const e = new T.Mesh(new T.ConeGeometry(0.035, 0.06, 4), pk); e.position.set(0.09, 0.88, s * 0.07); g.add(e); ball(g, 0.12, 0.8, s * 0.07, 0.012, M.ink); }
    for (const x of [-0.08, 0.08]) for (const z of [-0.06, 0.06]) cy(g, x, 0.645, z, 0.025, 0.025, 0.04, pk, 10);
    bx(g, -0.02, 0.9, 0, 0.07, 0.006, 0.012, M.ink);
    for (let i = 0; i < 4; i++) cy(g, 0.12 - i * 0.012, 0.632 + i * 0.008, 0.12, 0.03, 0.03, 0.006, M.gold, 20);
  },
  // ——— 教师 ———
  blackboard(g) { rollingStand(g, 1.12, 1.8, M.oakDark); bx(g, 0, 1.2, -0.01, 1.24, 0.82, 0.04, M.oak); pl(g, 0, 1.2, 0.0105, 1.16, 0.74, printMat(TEX.blackboard())); bx(g, 0, 0.78, 0.04, 1.1, 0.025, 0.08, M.oak); for (const [x, m] of [[-0.3, M.paper], [-0.24, M.pink], [0.2, M.paper]]) cy(g, x, 0.8, 0.05, 0.007, 0.007, 0.06, m, 8).rotation.z = Math.PI / 2; bx(g, 0.36, 0.805, 0.05, 0.12, 0.03, 0.05, M.kraft); },
  lectern(g) {
    bx(g, 0, 0.5, 0, 0.56, 1.0, 0.42, M.oak); bx(g, 0, 0.5, 0.212, 0.46, 0.86, 0.01, M.oakDark);
    const top = bx(g, 0, 1.06, 0.02, 0.62, 0.04, 0.48, M.oak); top.rotation.x = 0.22; bx(g, 0, 1.03, 0.25, 0.6, 0.04, 0.03, M.oakDark);
    const bk = bx(g, 0, 1.09, 0.04, 0.36, 0.02, 0.26, M.paper); bk.rotation.x = 0.22; const sp = bx(g, 0, 1.1, 0.04, 0.005, 0.02, 0.25, M.ink); sp.rotation.x = 0.22;
    const lb = pl(g, 0, 0.62, 0.218, 0.3, 0.11, printMat(TEX.label('三年二班', '#a3845e', '#fbf7ec', 180, 66)));
  },
  schoolDesk(g) {
    bx(g, 0, 0.7, -0.15, 0.62, 0.03, 0.42, M.oak); bx(g, 0, 0.6, -0.15, 0.58, 0.12, 0.38, M.sage);
    for (const s of [-1, 1]) { rod(g, [s * 0.27, 0, -0.32], [s * 0.27, 0.6, -0.32], 0.012, M.steel); rod(g, [s * 0.27, 0, 0.02], [s * 0.27, 0.6, 0.02], 0.012, M.steel); }
    bx(g, 0, 0.43, 0.32, 0.4, 0.03, 0.36, M.oak); bx(g, 0, 0.7, 0.5, 0.4, 0.22, 0.02, M.oak);
    for (const s of [-1, 1]) { rod(g, [s * 0.18, 0, 0.17], [s * 0.18, 0.42, 0.17], 0.01, M.steel); rod(g, [s * 0.18, 0, 0.48], [s * 0.18, 0.8, 0.48], 0.01, M.steel); }
    bx(g, -0.1, 0.725, -0.12, 0.2, 0.02, 0.26, M.paper).rotation.y = -0.15; cy(g, 0.14, 0.722, -0.1, 0.006, 0.006, 0.16, M.yellow, 6).rotation.set(0, 0.6, Math.PI / 2);
    bx(g, 0.18, 0.735, -0.26, 0.16, 0.04, 0.12, M.red);
  },
  globe(g) {
    cy(g, 0, 0.02, 0, 0.16, 0.18, 0.04, M.walnut, 28);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; rod(g, [Math.cos(a) * 0.15, 0.03, Math.sin(a) * 0.15], [0, 0.55, 0], 0.012, M.walnut); }
    const t = canvasTex(256, 128, (c, W, H) => {
      c.fillStyle = '#8fb4c6'; c.fillRect(0, 0, W, H); c.fillStyle = '#d9c99a';
      for (const [x, y, rx, ry] of [[50, 40, 26, 18], [62, 78, 14, 24], [128, 38, 34, 16], [140, 70, 16, 24], [190, 44, 30, 20], [210, 92, 18, 10], [96, 112, 60, 8]]) { c.beginPath(); c.ellipse(x, y, rx, ry, 0.3, 0, 7); c.fill(); }
    }, 2);
    const s = new T.Mesh(new T.SphereGeometry(0.17, 32, 20), new T.MeshStandardMaterial({ map: t, roughness: 0.5 })); s.position.set(0, 0.74, 0); s.rotation.z = 0.41; s.castShadow = true; g.add(s);
    const ring = tor(g, 0, 0.74, 0, 0.19, 0.008, M.brass, Math.PI * 1.3, 40); ring.rotation.set(0, Math.PI / 2, 0.41 + Math.PI * 0.85);
    rod(g, [0, 0.55, 0], [0, 0.58, 0], 0.02, M.brass);
  },
  // ——— 产品经理 ———
  whiteboard(g) { rollingStand(g, 1.12, 1.8); bx(g, 0, 1.2, -0.01, 1.24, 0.82, 0.03, M.steel); pl(g, 0, 1.2, 0.006, 1.18, 0.76, printMat(TEX.kanban())); bx(g, 0, 0.78, 0.03, 1.0, 0.02, 0.06, M.steel); for (const [x, m] of [[-0.2, M.ink], [-0.12, M.red], [-0.04, M.blue]]) cy(g, x, 0.8, 0.04, 0.01, 0.01, 0.11, m, 8).rotation.z = Math.PI / 2; },
  standDesk(g) {
    bx(g, 0, 1.04, 0, 1.4, 0.04, 0.7, M.oak); for (const s of [-1, 1]) { bx(g, s * 0.6, 0.52, 0, 0.07, 1.02, 0.07, M.white); bx(g, s * 0.6, 0.02, 0, 0.08, 0.04, 0.62, M.white); }
    bx(g, 0, 0.94, -0.02, 1.1, 0.06, 0.05, M.white);
    monitor(g, -0.25, 1.06, -0.18, 0.56, 0.32, screenMat(TEX.roadmap(), 0.4));
    const lp = new T.Group(); lp.position.set(0.36, 1.06, 0.05); lp.rotation.y = -0.3; g.add(lp);
    bx(lp, 0, 0.008, 0, 0.32, 0.016, 0.22, M.steel); const sc = bx(lp, 0, 0.11, -0.11, 0.32, 0.21, 0.01, M.steel); sc.rotation.x = -0.25; const sf = pl(lp, 0, 0.11, -0.104, 0.29, 0.18, screenMat(TEX.kanban(), 0.45)); sf.rotation.x = -0.25;
    for (const [x, z, m] of [[0.1, 0.22, M.yellow], [0.0, 0.25, M.pink], [-0.1, 0.21, M.mint]]) bx(g, x, 1.065, z, 0.075, 0.004, 0.075, m).rotation.y = x * 2;
    cy(g, -0.55, 1.11, 0.15, 0.045, 0.04, 0.1, M.terracotta);
  },
  roadmap(g) {
    rod(g, [-0.3, 0, 0.16], [0, 1.66, 0], 0.014, M.black); rod(g, [0.3, 0, 0.16], [0, 1.66, 0], 0.014, M.black); rod(g, [0, 0, -0.34], [0, 1.55, 0], 0.014, M.black);
    bx(g, 0, 0.5, 0.11, 0.6, 0.025, 0.05, M.black);
    const b = bx(g, 0, 1.0, 0.1, 0.56, 0.78, 0.02, M.white); b.rotation.x = -0.1; const f = pl(g, 0, 1.0, 0.112, 0.54, 0.76, printMat(TEX.roadmap())); f.rotation.x = -0.1;
  },
  persona(g) {
    bx(g, 0, 0.02, 0, 0.5, 0.04, 0.3, M.oak); bx(g, 0, 0.75, -0.02, 0.05, 1.4, 0.03, M.oak);
    const t = TEX.persona(); bx(g, 0, 1.12, 0, 0.52, 0.76, 0.02, M.white); pl(g, 0, 1.12, 0.0105, 0.5, 0.73, printMat(t));
    for (const [x, y, m, r] of [[0.32, 0.6, M.yellow, 0.15], [-0.31, 0.75, M.pink, -0.12], [0.3, 0.86, M.mint, -0.08]]) { const s = bx(g, x, y, 0.005, 0.12, 0.12, 0.004, m); s.rotation.z = r; }
  },
  // ——— 律师 ———
  lawShelf(g) {
    const W = 1.08, H = 1.84, D = 0.38;
    bx(g, 0, H / 2, -D / 2 + 0.01, W, H, 0.02, M.walnutDark); for (const s of [-1, 1]) bx(g, s * (W / 2 - 0.02), H / 2, 0, 0.04, H, D, M.walnut);
    bx(g, 0, H - 0.02, 0.01, W + 0.06, 0.06, D + 0.04, M.walnut); bx(g, 0, 0.05, 0, W, 0.1, D, M.walnutDark);
    const lv = [0.1, 0.52, 0.94, 1.36];
    lv.forEach((y) => bx(g, 0, y, 0, W - 0.04, 0.03, D - 0.02, M.walnut));
    const C = [mat('#6e2f2a'), mat('#2f4a3c'), mat('#5a3a26'), mat('#3a3f52')];
    lv.forEach((y, k) => { const x1 = W / 2 - 0.06 - (k === 2 ? 0.28 : 0); books(g, -W / 2 + 0.05, x1, y + 0.015, 0.01, 0.26, C, k + 2, 0.34); });
    for (let k = 0; k < 4; k++) for (const dy of [0.07, 0.25]) bx(g, 0, lv[k] + 0.015 + dy, 0.142, W - 0.12, 0.008, 0.004, M.gold);
    // 半格放一尊小天平
    cy(g, 0.36, 1.13, 0, 0.05, 0.06, 0.02, M.gold); rod(g, [0.36, 1.13, 0], [0.36, 1.3, 0], 0.006, M.gold); rod(g, [0.28, 1.3, 0], [0.44, 1.3, 0], 0.005, M.gold);
    for (const s of [-1, 1]) cy(g, 0.36 + s * 0.08, 1.24, 0, 0.03, 0.02, 0.01, M.gold);
  },
  scales(g) {
    cy(g, 0, 0.42, 0, 0.13, 0.15, 0.84, M.bone, 28); cy(g, 0, 0.86, 0, 0.18, 0.18, 0.04, M.bone, 28); cy(g, 0, 0.02, 0, 0.18, 0.18, 0.04, M.bone, 28);
    cy(g, 0, 0.9, 0, 0.07, 0.08, 0.03, M.brass); rod(g, [0, 0.9, 0], [0, 1.28, 0], 0.01, M.brass); ball(g, 0, 1.3, 0, 0.02, M.brass);
    rod(g, [-0.2, 1.24, 0], [0.2, 1.24, 0], 0.007, M.brass);
    for (const s of [-1, 1]) { for (const dz of [-0.04, 0.04]) rod(g, [s * 0.2, 1.24, 0], [s * 0.2, 1.06, dz], 0.002, M.brass, 4); cy(g, s * 0.2, 1.05, 0, 0.07, 0.05, 0.015, M.brass); }
  },
  fileBoxes(g) {
    const box = (x, y, z, ry, s) => { const b = bx(g, x, y, z, 0.42, 0.28, 0.32, M.kraft); b.rotation.y = ry; const l = pl(g, 0, 0, 0.161, 0.2, 0.07, printMat(TEX.label(s, '#fbf7ec', '#3b4541', 140, 50))); b.add(l); bx(b, 0, 0.13, 0, 0.43, 0.035, 0.33, mat('#b8946a')); return b; };
    box(-0.12, 0.14, 0, 0.05, '合同 A'); box(0.14, 0.14, 0.05, -0.08, '证据 B'); box(0.0, 0.42, 0.02, 0.12, '卷宗 C');
    for (let i = 0; i < 3; i++) { const f = bx(g, -0.02, 0.585 + i * 0.012, 0.03, 0.3, 0.01, 0.22, [M.cream, M.yellow, M.cream][i]); f.rotation.y = 0.12 + i * 0.07; }
    bx(g, -0.02, 0.6, 0.03, 0.31, 0.012, 0.02, M.red).rotation.y = 0.2;
  },
  partnerDesk(g) {
    bx(g, 0, 0.74, 0, 1.7, 0.06, 0.8, M.walnut); pl(g, 0, 0.771, 0, 1.4, 0.55, M.leatherG).rotation.x = -Math.PI / 2;
    for (const s of [-1, 1]) { bx(g, s * 0.58, 0.36, 0, 0.5, 0.72, 0.74, M.walnutDark); for (let r = 0; r < 3; r++) { bx(g, s * 0.58, 0.14 + r * 0.22, 0.372, 0.44, 0.18, 0.01, M.walnut); ball(g, s * 0.58, 0.14 + r * 0.22, 0.38, 0.014, M.brass); } }
    bx(g, 0, 0.66, -0.36, 0.66, 0.1, 0.02, M.walnutDark);
    // 银行家台灯：绿玻璃灯罩
    cy(g, -0.55, 0.78, -0.18, 0.08, 0.09, 0.02, M.brass); rod(g, [-0.55, 0.78, -0.18], [-0.55, 1.0, -0.18], 0.01, M.brass);
    const sh = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.32, 24, 1, true, 0, Math.PI), mat('#2f6a4e', { roughness: 0.3, side: T.DoubleSide })); sh.rotation.z = Math.PI / 2; sh.position.set(-0.55, 1.02, -0.16); sh.castShadow = true; g.add(sh);
    const bulb = cy(g, -0.55, 0.995, -0.16, 0.02, 0.02, 0.26, M.bulb, 10); bulb.rotation.z = Math.PI / 2; bulb.castShadow = false; g.userData.bulb = new T.Vector3(-0.55, 0.99, -0.16);
    // 法槌 + 底座
    cy(g, 0.42, 0.79, 0.1, 0.07, 0.07, 0.03, M.walnutDark, 24); const hd = cy(g, 0.42, 0.85, 0.08, 0.035, 0.035, 0.14, M.walnutDark, 16); hd.rotation.z = Math.PI / 2; hd.rotation.y = 0.5; rod(g, [0.42, 0.85, 0.08], [0.32, 0.83, 0.28], 0.01, M.walnut);
    bx(g, -0.05, 0.785, 0.08, 0.32, 0.02, 0.24, M.paper).rotation.y = -0.1; rod(g, [0.08, 0.8, 0.0], [0.18, 0.8, 0.12], 0.006, M.gold);
  },
  // ——— 医生 ———
  xray(g) { rollingStand(g, 0.8, 1.72); bx(g, 0, 1.24, -0.02, 0.86, 0.9, 0.08, M.white); pl(g, 0, 1.24, 0.021, 0.62, 0.74, screenMat(TEX.xray(), 0.75)); bx(g, 0, 0.9, 0, 0.8, 0.03, 0.04, M.steel); },
  medCab(g) {
    const W = 0.86, H = 1.72, D = 0.38;
    bx(g, 0, H / 2, 0, W, H, D, M.white); bx(g, 0, 0.34, D / 2 + 0.003, W - 0.06, 0.58, 0.01, mat('#e9e6dc'));
    for (const s of [-1, 1]) ball(g, s * 0.04, 0.5, D / 2 + 0.02, 0.016, M.steel);
    for (const y of [0.78, 1.08, 1.38]) bx(g, 0, y, 0, W - 0.06, 0.02, D - 0.04, M.white);
    const C = [M.terracotta, M.blue, M.paper, M.mint, M.yellow, M.white];
    [0.79, 1.09, 1.39].forEach((y, k) => { for (let i = 0; i < 6; i++) { const r = 0.03 + ((i + k) % 3) * 0.008, h = 0.1 + ((i * 3 + k) % 3) * 0.04; cy(g, -0.34 + i * 0.13, y + 0.01 + h / 2, 0.02, r, r, h, C[(i + k) % 6], 14); cy(g, -0.34 + i * 0.13, y + 0.01 + h + 0.012, 0.02, r * 0.7, r * 0.7, 0.024, M.white, 10); } });
    pl(g, 0, 1.15, D / 2 + 0.004, W - 0.08, 1.06, M.glass); bx(g, 0, 0.68, D / 2 + 0.01, W - 0.04, 0.02, 0.02, M.white);
    bx(g, 0, H + 0.1, 0, 0.2, 0.2, 0.04, M.white); bx(g, 0, H + 0.1, 0.021, 0.14, 0.04, 0.004, M.red); bx(g, 0, H + 0.1, 0.021, 0.04, 0.14, 0.004, M.red);
  },
  skeleton(g) {
    cy(g, 0, 0.02, 0, 0.18, 0.2, 0.04, M.black, 24); rod(g, [0, 0.04, -0.08], [0, 1.02, -0.08], 0.012, M.steel);
    const b = M.bone;
    ball(g, 0, 1.6, 0, 0.1, b, [0.9, 1.05, 1.05]); ball(g, 0, 1.53, 0.04, 0.06, b, [0.9, 0.8, 0.8]);
    for (const s of [-1, 1]) ball(g, s * 0.035, 1.61, 0.085, 0.022, M.ink);
    for (let i = 0; i < 14; i++) cy(g, 0, 0.95 + i * 0.038, -0.03, 0.022, 0.022, 0.028, b, 10);
    for (let i = 0; i < 6; i++) { const r = tor(g, 0, 1.36 - i * 0.055, 0.0, 0.12 - Math.abs(i - 2) * 0.008, 0.01, b, Math.PI * 1.65, 24); r.rotation.set(Math.PI / 2, 0, -Math.PI * 0.32); r.scale.set(1, 0.75, 1); }
    rod(g, [-0.18, 1.44, -0.02], [0.18, 1.44, -0.02], 0.012, b);
    ball(g, 0, 0.92, -0.02, 0.13, b, [1.2, 0.6, 0.7]);
    for (const s of [-1, 1]) {
      rod(g, [s * 0.18, 1.44, -0.02], [s * 0.22, 1.16, 0], 0.016, b); rod(g, [s * 0.22, 1.16, 0], [s * 0.24, 0.92, 0.06], 0.013, b); ball(g, s * 0.245, 0.88, 0.07, 0.03, b, [0.8, 1.3, 0.6]);
      rod(g, [s * 0.09, 0.88, -0.02], [s * 0.1, 0.48, 0], 0.02, b); ball(g, s * 0.1, 0.48, 0.01, 0.028, b); rod(g, [s * 0.1, 0.48, 0], [s * 0.1, 0.1, -0.01], 0.016, b); bx(g, s * 0.1, 0.07, 0.03, 0.06, 0.03, 0.12, b);
    }
  },
  coatRack(g) {
    cy(g, 0, 0.015, 0, 0.2, 0.22, 0.03, M.walnutDark, 24); rod(g, [0, 0.03, 0], [0, 1.78, 0], 0.02, M.walnut); ball(g, 0, 1.8, 0, 0.03, M.walnut);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; rod(g, [0, 1.66, 0], [Math.cos(a) * 0.14, 1.74, Math.sin(a) * 0.14], 0.008, M.walnut); }
    // 白大褂：肩 + 衣身（下摆略张）+ 袖子 + 口袋 + 胸牌
    const coat = mat('#fbfaf5'); const c0 = new T.Group(); c0.position.set(0, 0, 0.08); g.add(c0);
    ball(c0, 0, 1.6, 0, 0.17, coat, [1.15, 0.45, 0.6]);
    cy(c0, 0, 1.17, 0, 0.18, 0.23, 0.86, coat, 20).scale.z = 0.55;
    for (const s of [-1, 1]) { const sl = cy(c0, s * 0.19, 1.3, 0.01, 0.045, 0.06, 0.6, coat, 12); sl.rotation.z = s * 0.1; bx(c0, s * 0.1, 1.0, 0.125, 0.1, 0.1, 0.006, mat('#ece8dc')); }
    bx(c0, 0, 1.2, 0.128, 0.006, 0.8, 0.004, mat('#e0dccf')); bx(c0, -0.1, 1.42, 0.12, 0.07, 0.035, 0.006, M.blue);
    // 听诊器
    const st = tor(c0, 0, 1.5, 0.1, 0.11, 0.008, M.black, Math.PI * 1.1, 24); st.rotation.set(0, 0, Math.PI * 1.45); st.scale.y = 1.4;
    rod(c0, [0.06, 1.38, 0.11], [0.05, 1.2, 0.13], 0.008, M.black); const ch = cy(c0, 0.05, 1.17, 0.135, 0.028, 0.028, 0.015, M.steel, 16); ch.rotation.x = Math.PI / 2;
  },
  // ——— 运营 ———
  ringLight(g) {
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; rod(g, [Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24], [0, 0.5, 0], 0.01, M.black); }
    rod(g, [0, 0.5, 0], [0, 1.48, 0], 0.014, M.black);
    tor(g, 0, 1.5, 0, 0.23, 0.028, M.black, Math.PI * 2, 48);
    const ring = tor(g, 0, 1.5, 0.012, 0.23, 0.02, M.bulb, Math.PI * 2, 48); ring.castShadow = false; g.userData.bulb = new T.Vector3(0, 1.5, 0.02);
    // 中间夹着手机，正在直播
    bx(g, 0, 1.5, 0.02, 0.08, 0.16, 0.012, M.black);
    pl(g, 0, 1.5, 0.027, 0.07, 0.145, screenMat(canvasTex(70, 145, (c, W, H) => { c.fillStyle = '#e8c9a8'; c.fillRect(0, 0, W, H); c.fillStyle = '#c4503f'; c.fillRect(6, 6, 22, 9); c.fillStyle = '#fff'; c.font = '700 7px sans-serif'; c.fillText('LIVE', 8, 13); c.fillStyle = '#9c6f4e'; c.beginPath(); c.arc(W / 2, 64, 16, 0, 7); c.fill(); c.fillRect(W / 2 - 22, 82, 44, 50); for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(6, 104 + i * 11, 34 - i * 6, 7); } }), 0.7));
  },
  dashboard(g) { for (const s of [-1, 1]) { rod(g, [s * 0.3, 0, 0], [s * 0.3, 1.7, 0], 0.025, M.black); bx(g, s * 0.3, 0.015, 0, 0.12, 0.03, 0.5, M.black); } bigScreen(g, 1.1, 0.68, 1.3, TEX.dashboard(), 0.6); bx(g, 0, 0.4, 0.01, 0.6, 0.03, 0.03, M.black); },
  posterStand(g) {
    bx(g, 0, 0.04, 0, 0.6, 0.08, 0.12, M.steel); for (const s of [-1, 1]) bx(g, s * 0.2, 0.02, 0.05, 0.04, 0.03, 0.4, M.steel);
    rod(g, [0, 0.08, -0.03], [0, 1.7, -0.03], 0.012, M.steel); bx(g, 0, 1.7, -0.02, 0.62, 0.025, 0.03, M.steel);
    pl(g, 0, 0.9, -0.002, 0.58, 1.6, printMat(TEX.poster()));
    const back = pl(g, 0, 0.9, -0.004, 0.58, 1.6, M.white); back.rotation.y = Math.PI;
  },
  parcels(g) {
    const P = [[-0.12, 0, 0.04, 0.46, 0.3, 0.36, 0.06], [0.2, 0, -0.04, 0.3, 0.26, 0.3, -0.1], [-0.08, 0.3, 0.02, 0.34, 0.22, 0.28, 0.2], [0.16, 0.26, -0.02, 0.22, 0.18, 0.22, -0.3]];
    for (const [x, y, z, w, h, d, ry] of P) { const b = bx(g, x, y + h / 2, z, w, h, d, M.kraft); b.rotation.y = ry; bx(b, 0, h / 2 + 0.002, 0, w + 0.004, 0.004, 0.06, M.tape); bx(b, 0, 0, d / 2 + 0.002, 0.06, h * 0.9, 0.004, M.tape); pl(b, w * 0.22, h * 0.15, d / 2 + 0.005, 0.1, 0.07, M.paper); }
  },
  // ——— 研究员 ———
  rack(g) {
    const W = 0.6, H = 1.6, D = 0.6;
    bx(g, 0, H / 2, 0, W, H, D, M.black); bx(g, 0, H / 2, D / 2 + 0.004, W - 0.06, H - 0.1, 0.006, mat('#262a29'));
    const led = [mat('#7fe0a8', { emissive: '#4fd18a', emissiveIntensity: 1.1 }), mat('#ffd27a', { emissive: '#ffbf4a', emissiveIntensity: 1.0 }), mat('#86b8ff', { emissive: '#5a9cff', emissiveIntensity: 1.0 })];
    for (let u = 0; u < 9; u++) {
      const y = 0.18 + u * 0.15; bx(g, 0, y, D / 2 + 0.01, W - 0.1, 0.11, 0.01, mat('#3a3f3d', { roughness: 0.5 }));
      for (let k = 0; k < 4; k++) bx(g, -0.18 + k * 0.05, y, D / 2 + 0.017, 0.016, 0.016, 0.006, led[(u + k * 2) % 3]);
      for (let k = 0; k < 6; k++) bx(g, 0.06 + k * 0.03, y, D / 2 + 0.016, 0.018, 0.07, 0.004, M.black);
    }
    for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) ball(g, x, 0.02, z, 0.025, M.steel);
    g.userData.leds = led;
  },
  microscope(g) {
    bx(g, 0, 0.74, 0, 0.8, 0.04, 0.55, M.white); legs(g, 0.76, 0.5, 0.72, 0.016, M.steel, 0.03);
    bx(g, 0, 0.2, 0, 0.7, 0.02, 0.45, M.white);
    // 显微镜：底座、镜臂、载物台、镜筒、目镜
    const mg = new T.Group(); mg.position.set(-0.12, 0.76, -0.05); g.add(mg);
    bx(mg, 0, 0.02, 0, 0.14, 0.04, 0.18, M.white); const arm = bx(mg, 0, 0.16, -0.06, 0.05, 0.26, 0.05, M.white); arm.rotation.x = 0.15;
    bx(mg, 0, 0.12, 0.02, 0.12, 0.012, 0.1, M.black); cy(mg, 0, 0.24, 0.03, 0.02, 0.016, 0.12, M.black, 14);
    const tube = cy(mg, 0, 0.33, 0.0, 0.022, 0.022, 0.16, M.white, 14); tube.rotation.x = -0.45; cy(mg, 0, 0.42, -0.04, 0.016, 0.016, 0.05, M.black, 12).rotation.x = -0.45;
    for (const s of [-1, 1]) { const k = cy(mg, s * 0.04, 0.12, -0.06, 0.022, 0.022, 0.02, M.black, 14); k.rotation.z = Math.PI / 2; }
    for (const [x, z, m] of [[0.15, 0.1, M.mint], [0.26, 0.04, M.pink], [0.22, 0.16, M.yellow]]) { cy(g, x, 0.77, z, 0.045, 0.045, 0.012, M.glass, 20); cy(g, x, 0.766, z, 0.04, 0.04, 0.004, m, 20); }
    for (let i = 0; i < 4; i++) { cy(g, 0.12 + i * 0.04, 0.82, -0.18, 0.012, 0.012, 0.11, M.glass, 8); cy(g, 0.12 + i * 0.04, 0.79, -0.18, 0.011, 0.011, 0.05, [M.blue, M.red, M.mint, M.yellow][i], 8); }
    bx(g, 0.18, 0.775, -0.18, 0.2, 0.03, 0.04, M.white);
    bx(g, 0.0, 0.25, 0, 0.3, 0.08, 0.3, M.kraft);
  },
  printer3d(g) {
    bx(g, 0, 0.4, 0, 0.56, 0.04, 0.5, M.oak); legs(g, 0.52, 0.46, 0.38, 0.015, M.oakDark, 0.03);
    const y0 = 0.42;
    for (const x of [-0.21, 0.21]) for (const z of [-0.19, 0.19]) bx(g, x, y0 + 0.24, z, 0.025, 0.48, 0.025, M.black);
    for (const y of [0.01, 0.47]) for (const [w, d, z] of [[0.44, 0.025, -0.19], [0.44, 0.025, 0.19]]) bx(g, 0, y0 + y, z, w, 0.025, d, M.black);
    for (const y of [0.01, 0.47]) for (const x of [-0.21, 0.21]) bx(g, x, y0 + y, 0, 0.025, 0.025, 0.38, M.black);
    bx(g, 0, y0 + 0.12, 0, 0.34, 0.012, 0.3, mat('#36403c', { roughness: 0.4 }));
    rod(g, [-0.21, y0 + 0.36, 0], [0.21, y0 + 0.36, 0], 0.008, M.steel); bx(g, 0.04, y0 + 0.33, 0, 0.07, 0.07, 0.06, M.terracotta); cy(g, 0.04, y0 + 0.28, 0, 0.008, 0.002, 0.03, M.brass, 8);
    // 打印到一半的小花瓶
    const v = new T.Mesh(new T.LatheGeometry([[0.0, 0], [0.05, 0], [0.06, 0.04], [0.04, 0.09], [0.035, 0.12]].map(([x, y]) => new T.Vector2(x, y)), 24), M.mint); v.position.set(0.04, y0 + 0.126, 0); v.castShadow = true; g.add(v);
    cy(g, -0.3, y0 + 0.08, 0, 0.07, 0.07, 0.05, M.terracotta, 20).rotation.z = Math.PI / 2;
  },
  dualDesk(g) {
    bx(g, 0, 0.74, 0, 1.6, 0.05, 0.75, M.white); for (const s of [-1, 1]) { bx(g, s * 0.74, 0.36, 0, 0.05, 0.72, 0.7, M.steel); }
    monitor(g, -0.3, 0.765, -0.2, 0.54, 0.31, screenMat(TEX.code(3)), 0.15);
    monitor(g, 0.32, 0.765, -0.2, 0.54, 0.31, screenMat(TEX.plot(), 0.45), -0.15);
    bx(g, 0, 0.775, 0.12, 0.42, 0.015, 0.14, M.white); bx(g, 0.32, 0.772, 0.14, 0.06, 0.012, 0.1, M.white);
    for (let i = 0; i < 4; i++) { const p = bx(g, -0.6, 0.775 + i * 0.006, 0.1, 0.21, 0.004, 0.29, M.paper); p.rotation.y = 0.1 * i - 0.1; }
    cy(g, 0.6, 0.82, 0.1, 0.045, 0.04, 0.11, M.blue);
    g.userData.bulb = tableLamp(g, 0.66, 0.765, -0.24);
  },
};
