// 101 作家 · 尺寸常量与缓动（静态层 writer101.js 与动态层 writer101-play.js 共用）
// 房间内皮 x -7.69…3.19 · z -3.69…3.9（前沿开口）· 墙高 3.2 · 右隔墙门洞 z 1.4…3.6，门扇在 x 3.25、z 1.975…3.025、高 2.2
export const R = { x0: -7.69, x1: 3.19, zb: -3.69, zf: 3.9, h: 3.2, cx: -2.25 };
export const DESK = { x: -2.0, z: -2.3, w: 2.8, d: 1.1, top: 0.8, t: 0.06 };
export const WIN = { x: -2.0, y0: 1.0, s: 0.12, cols: 23, rows: 17 };
WIN.w = WIN.cols * WIN.s; WIN.h = WIN.rows * WIN.s; WIN.y1 = WIN.y0 + WIN.h;
export const BED = { x0: 1.2, z0: R.zb, s: 0.12, nx: 16, nz: 21 };
export const CHAIR = { x: -2.5, z: -1.25, s: 0.09, ry: 0.38 };
export const SHELF = { x0: -7.6, x1: -4.4, z0: R.zb, d: 0.4, h: 2.9, tiers: 6, gap: 0.47 };
export const LAMP = { x: -0.95, z: -2.62 };
export const MSP = { x: -2.0, z: -2.12, w: 0.56, h: 0.4, ry: 0.05 };    // 桌上的稿纸
export const PEN = { x: -1.55, z: -2.08, ry: 0.5 };                     // 钢笔写完后搁下的位置（笔尖）
export const BASKET = { x: -3.85, z: -2.05 };
export const RUGP = { x: -2.0, z: 0.55, w: 4.4, d: 2.6, rot: 0.03 };    // 地上的大稿纸
export const TREE = { x: -6.5, z: 1.7, w: 1.6, h: 2.56 };
export const GAP = { x: R.x1 - 0.012, z: 2.5, len: 1.05 };              // 门缝（隔墙门扇底下）
export const READ = { x: -6.0, y: 1.4, z: -2.35 };                      // 书飞出来翻开的位置（书架正前方）
export const PUDDLE = { x: -6.0, z: -2.15 };
export const PAPER = '#fbfaf3', INKC = '#2b322a';

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const sm = (a, b, t) => clamp01((t - a) / (b - a));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const eOut = (t) => 1 - Math.pow(1 - t, 3);
export const eIn = (t) => t * t * t;
export const backOut = (u) => { const c = 1.7, k = u - 1; return 1 + (c + 1) * k * k * k + c * k * k; };
export const lerp = (a, b, k) => a + (b - a) * k;
export const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
