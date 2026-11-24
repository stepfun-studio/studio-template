// 法式铁艺栏杆（窗前的 garde-corps）：canvas 画一片镂空花格，贴在透明平面上（alphaTest，进不透明队列）。
// 同一张贴图给各楼层的落地窗和顶楼的法式门共用。
import * as T from 'three';

let cached = null;
function railTex() {
  if (cached) return cached;
  const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  // 上下横杆
  g.fillRect(0, 10, W, 26); g.fillRect(0, H - 40, W, 22); g.fillRect(0, H - 120, W, 10);
  // 竖杆
  const n = 3, step = W / n;
  g.lineWidth = 14;
  for (let i = 0; i <= n; i++) { const x = i * step; g.beginPath(); g.moveTo(x, 30); g.lineTo(x, H - 30); g.stroke(); }
  // 每格一对对称的 C 形卷草 + 中间一颗小圆
  g.lineWidth = 11;
  for (let i = 0; i < n; i++) {
    const x0 = i * step, cx = x0 + step / 2, top = 60, bot = H - 140;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, top + 10);
      g.bezierCurveTo(cx + s * step * 0.48, top + 30, cx + s * step * 0.48, (top + bot) / 2 - 30, cx + s * step * 0.12, (top + bot) / 2);
      g.bezierCurveTo(cx + s * step * 0.48, (top + bot) / 2 + 30, cx + s * step * 0.48, bot - 30, cx, bot - 8);
      g.stroke();
      g.beginPath(); g.arc(cx + s * step * 0.2, top + 52, 10, 0, 7); g.stroke();
      g.beginPath(); g.arc(cx + s * step * 0.2, bot - 52, 10, 0, 7); g.stroke();
    }
    g.beginPath(); g.arc(cx, (top + bot) / 2, 12, 0, 7); g.fill();
    // 底部一排小拱
    g.beginPath(); g.arc(cx, H - 40, step * 0.36, Math.PI, 0); g.stroke();
  }
  const t = new T.CanvasTexture(c); t.anisotropy = 8; t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace;
  cached = t; return t;
}

// 宽 w、高 h 的一片栏杆（底边在 y=0，面朝 +z / -z 都可见）。格子数随宽度走，花格比例不被拉伸。
export function railing(w, h = 0.95, color = '#2a3231') {
  const tex = railTex().clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, Math.round(w / (h * 0.85))), 1);   // 一张贴图三格，每格约 0.28 宽
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, color, alphaTest: 0.5, side: T.DoubleSide, alphaToCoverage: true }));
  m.geometry.translate(0, h / 2, 0);
  m.castShadow = false; m.receiveShadow = false;
  return m;
}
