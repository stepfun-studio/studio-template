// ——— 拍照 / 录像 ———
// 只取三维画面（WebGL 画布），界面不会进画面；成片统一 3:4 竖幅。
// 左下角浮一枚深色磨砂玻璃胶囊：白色 StepFun 标志 │ 开发者公寓 · 房间 / 日期。
// 渲染完同一帧里立刻把画布拷到 2D 画布（不用 preserveDrawingBuffer，不拖慢平时的渲染）。
// 照片：原分辨率 JPEG。录像：1440×1920 以内、30fps、约 12Mbps，优先 MP4（iPhone 相册认），不支持再退 WebM；最长 60 秒。
// 存到手机：预览层里「保存到手机」直接在点击里调系统分享面板（iOS / 安卓可选"存储图像 / 存到相册"）；
// 不支持分享文件的浏览器（桌面）给下载链接；微信内置浏览器提示长按保存。

import { drawLogo, drawMark, LOGO_W, LOGO_H, MARK_W } from './stepfun-logo.js';

const MAX_SEC = 60;
// 2D 画布滤镜（磨砂用）：老 Safari 没有，就把胶囊底色调实一点
const BLUR = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
const pad = (n) => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const m of ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'])
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  return '';
}

export function createCapture({ canvas, $, label, crop, beforeShot, afterShot, onOpen, onClose }) {
  const bar = $('cap'), photoBtn = $('cap-photo'), recBtn = $('cap-rec'), recTxt = $('cap-rec-t');
  const dlg = $('shot'), media = $('shot-media'), shareBtn = $('shot-share'), dl = $('shot-dl'), tip = $('shot-tip'), flash = $('flash');
  const mime = pickMime(), canRec = mime !== null && typeof canvas.captureStream === 'function';
  if (!canRec) { recBtn.disabled = true; recBtn.title = '这个浏览器不支持录屏'; }
  let wantPhoto = false, rec = null, file = null, url = null;

  const pill = (g, x, y, w, h) => { const r = h / 2; g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + r, y + h); g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); };
  const SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  // 水印：左下角一枚深色磨砂玻璃胶囊——白色 StepFun 标志 │ 公寓 · 房间 / 日期。
  // 背后画面先模糊再压一层墨色，白字在纸色白墙、夜景、屏幕特写上都清楚；外圈柔和落影 + 发丝高光，像浮在照片上而不是印上去的。
  // 画幅太窄（手机小视频）放不下横版标志时，换成单独图形。
  function watermark(g, W, H) {
    const s = Math.min(W, H), lh = Math.max(18, Math.round(s * 0.032));
    const f1 = Math.max(12, Math.round(lh * 0.44)), f2 = Math.max(10, Math.round(lh * 0.34));
    const d = new Date(), date = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`, name = `开发者公寓 · ${label()}`;
    g.save();
    g.font = `500 ${f1}px ${SANS}`; const t1 = g.measureText(name).width;
    g.font = `${f2}px ${SANS}`; const t2 = g.measureText(date).width;
    const px = Math.round(lh * 0.6), py = Math.round(lh * 0.42), gap = Math.round(lh * 0.5), tw = Math.max(t1, t2);
    let full = true, lw = lh * LOGO_W / LOGO_H, pw = px * 2 + lw + gap * 2 + 1 + tw;
    if (pw > W * 0.72) { full = false; lw = lh * MARK_W / LOGO_H; pw = px * 2 + lw + gap * 2 + 1 + tw; }
    pw = Math.round(pw); const ph = Math.round(lh + py * 2), m = Math.round(s * 0.045), x = m, y = H - m - ph;
    // 落影：只画在胶囊外（里面半透明，落影透上来会发脏）
    g.save();
    g.beginPath(); g.rect(0, 0, W, H); pill(g, x, y, pw, ph); g.clip("evenodd");
    g.shadowColor = "rgba(12,16,14,.22)"; g.shadowBlur = lh * 0.9; g.shadowOffsetY = lh * 0.2; g.shadowOffsetX = W + 100;
    g.beginPath(); pill(g, x - W - 100, y, pw, ph); g.fillStyle = "#000"; g.fill();
    g.restore();
    // 玻璃：背后模糊 + 墨色 + 顶部一层很淡的光
    g.save();
    g.beginPath(); pill(g, x, y, pw, ph); g.clip();
    if (BLUR) { const b = Math.ceil(lh * 0.6); g.filter = `blur(${Math.round(lh * 0.36)}px)`; g.drawImage(g.canvas, x - b, y - b, pw + b * 2, ph + b * 2, x - b, y - b, pw + b * 2, ph + b * 2); g.filter = "none"; }
    g.fillStyle = BLUR ? "rgba(24,29,27,.56)" : "rgba(24,29,27,.7)"; g.fillRect(x, y, pw, ph);
    const sh = g.createLinearGradient(0, y, 0, y + ph); sh.addColorStop(0, "rgba(255,255,255,.12)"); sh.addColorStop(0.5, "rgba(255,255,255,0)");
    g.fillStyle = sh; g.fillRect(x, y, pw, ph);
    g.restore();
    g.beginPath(); pill(g, x + 0.5, y + 0.5, pw - 1, ph - 1);
    g.lineWidth = Math.max(1, lh * 0.03); g.strokeStyle = "rgba(255,255,255,.18)"; g.stroke();
    // 标志（白）
    g.fillStyle = "#fff";
    (full ? drawLogo : drawMark)(g, x + px, y + py, lh);
    // 细分隔线
    const dx = Math.round(x + px + lw + gap);
    g.fillStyle = "rgba(255,255,255,.26)"; g.fillRect(dx, Math.round(y + ph * 0.28), Math.max(1, Math.round(lh * 0.025)), Math.round(ph * 0.44));
    // 两行字：公寓 · 房间（白）/ 日期（淡）
    const tx = dx + gap, lead = f2 * 0.32, top = y + (ph - (f1 + lead + f2)) / 2;
    g.textBaseline = "top"; g.textAlign = "left";
    g.font = `500 ${f1}px ${SANS}`; g.fillStyle = "rgba(255,255,255,.95)"; g.fillText(name, tx, top);
    g.font = `${f2}px ${SANS}`; g.fillStyle = "rgba(255,255,255,.7)"; g.fillText(date, tx, top + f1 + lead);
    g.restore();
  }
  // 出画的部分（3:4 竖幅比画布高 / 宽时）：把贴边那一条压成几十个色块再拉开，接上画面边缘的底色，不留硬边
  const tiny = document.createElement('canvas'), tg = tiny.getContext('2d');
  const dot = document.createElement('canvas'), dg = dot.getContext('2d', { willReadFrequently: true }); dot.width = dot.height = 1;
  function extend(g, sx, sy, sw, sh, dx, dy, dw, dh, horiz, side) {
    if (dw < 1 || dh < 1 || sw < 1 || sh < 1) return;
    tiny.width = horiz ? 10 : 1; tiny.height = horiz ? 1 : 10;
    tg.imageSmoothingQuality = 'high'; tg.drawImage(canvas, sx, sy, sw, sh, 0, 0, tiny.width, tiny.height);
    g.imageSmoothingEnabled = true; g.drawImage(tiny, 0, 0, tiny.width, tiny.height, dx, dy, dw, dh);
    // 离接缝越远越收成一个平均色：桌腿、椅子贴边时，拉长的色块不会变成一道道竖条
    dg.clearRect(0, 0, 1, 1); dg.drawImage(tiny, 0, 0, tiny.width, tiny.height, 0, 0, 1, 1);
    const [r, gg, b] = dg.getImageData(0, 0, 1, 1).data, c = `${r},${gg},${b}`;
    const gr = side === 't' ? g.createLinearGradient(0, dy + dh, 0, dy) : side === 'b' ? g.createLinearGradient(0, dy, 0, dy + dh)
      : side === 'l' ? g.createLinearGradient(dx + dw, 0, dx, 0) : g.createLinearGradient(dx, 0, dx + dw, 0);
    gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.55, `rgba(${c},.85)`); gr.addColorStop(1, `rgba(${c},1)`);
    g.fillStyle = gr; g.fillRect(dx, dy, dw, dh);
  }
  // 接缝羽化：把同一条色带再往画面里渐隐地铺一段（纸纹、暗角、速写排线在边上都不会露出一条硬线）
  // side：色带在画面的哪一边（'t' 'b' 'l' 'r'），(dx,dy,dw,dh) 是羽化区
  const fc = document.createElement('canvas'), fg = fc.getContext('2d');
  function feather(g, side, dx, dy, dw, dh) {
    const w = Math.max(1, Math.ceil(dw)), h = Math.max(1, Math.ceil(dh));
    if (fc.width !== w || fc.height !== h) { fc.width = w; fc.height = h; } else fg.clearRect(0, 0, w, h);
    fg.globalCompositeOperation = 'source-over'; fg.imageSmoothingEnabled = true;
    fg.drawImage(tiny, 0, 0, tiny.width, tiny.height, 0, 0, w, h);
    const v = side === 't' || side === 'b', a = side === 't' || side === 'l';
    const gr = v ? fg.createLinearGradient(0, a ? 0 : h, 0, a ? h : 0) : fg.createLinearGradient(a ? 0 : w, 0, a ? w : 0, 0);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.35, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    fg.globalCompositeOperation = 'destination-in'; fg.fillStyle = gr; fg.fillRect(0, 0, w, h);
    g.drawImage(fc, dx, dy);
  }
  // f：画布上要取的 3:4 矩形（设备像素，可以超出画布）；画到 W×H 的目标画布上
  function copy(target, W, H, f) {
    const g = target.getContext('2d', { willReadFrequently: false });
    const cw = canvas.width, ch = canvas.height, k = W / f.w;
    const x0 = Math.max(0, f.x), y0 = Math.max(0, f.y), x1 = Math.min(cw, f.x + f.w), y1 = Math.min(ch, f.y + f.h);
    const dx = (x0 - f.x) * k, dy = (y0 - f.y) * k, dw = (x1 - x0) * k, dh = (y1 - y0) * k;
    const e = Math.max(4, Math.round(ch * 0.03)), fe = Math.round(Math.min(W, H) * 0.09);   // 取色条厚度 / 羽化长度
    const T = dy > 0.5, B = dy + dh < H - 0.5, L = dx > 0.5, R = dx + dw < W - 0.5;
    if (T || B || L || R) { g.fillStyle = '#eeeae1'; g.fillRect(0, 0, W, H); }
    g.drawImage(canvas, x0, y0, x1 - x0, y1 - y0, dx, dy, dw, dh);
    if (T) { extend(g, x0, y0, x1 - x0, e, dx, 0, dw, dy + 1, true, 't'); feather(g, 't', dx, dy, dw, Math.min(fe, dh / 3)); }
    if (B) { extend(g, x0, y1 - e, x1 - x0, e, dx, dy + dh - 1, dw, H - dy - dh + 1, true, 'b'); const fh = Math.min(fe, dh / 3); feather(g, 'b', dx, dy + dh - fh, dw, fh); }
    if (L) { extend(g, x0, y0, e, y1 - y0, 0, dy, dx + 1, dh, false, 'l'); feather(g, 'l', dx, dy, Math.min(fe, dw / 3), dh); }
    if (R) { extend(g, x1 - e, y0, e, y1 - y0, dx + dw - 1, dy, W - dx - dw + 1, dh, false, 'r'); const fw = Math.min(fe, dw / 3); feather(g, 'r', dx + dw - fw, dy, fw, dh); }
    watermark(g, W, H);
  }
  // crop() 给的是 CSS 像素矩形（单间：只取房间本身）；换算成画布像素并夹在画面内
  function region() {
    const c = crop?.(); if (!c) return null;
    const k = canvas.width / canvas.clientWidth, x = Math.max(0, c.x * k), y = Math.max(0, c.y * k);
    const w = Math.min(canvas.width - x, c.w * k), h = Math.min(canvas.height - y, c.h * k);
    return w > 64 && h > 64 ? { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) } : null;
  }
  // 成片一律 3:4 竖幅（小红书 / 朋友圈 / 手机相册都顺手）。
  // 有框（单间 / 开场演出的整幅）：取恰好装下框的 3:4（框是横的，上下会出画，用 extend 接底色）；
  // 没有框（第一人称漫游）：在画面里裁出最大的 3:4，居中——像手机竖着拍
  function frame() {
    const cw = canvas.width, ch = canvas.height, r = region();
    let w, h, cx, cy;
    if (r) { w = Math.max(r.w, r.h * 3 / 4); h = w * 4 / 3; cx = r.x + r.w / 2; cy = r.y + r.h / 2; }
    else { h = Math.min(ch, cw * 4 / 3); w = h * 3 / 4; cx = cw / 2; cy = ch / 2; }
    const x = w <= cw ? Math.min(Math.max(cx - w / 2, 0), cw - w) : cx - w / 2;
    const y = h <= ch ? Math.min(Math.max(cy - h / 2, 0), ch - h) : cy - h / 2;
    return { x, y, w, h };
  }

  // ——— 预览层 ———
  function openPreview(blob, kind) {
    const ext = kind === 'photo' ? 'jpg' : (blob.type.includes('mp4') ? 'mp4' : 'webm');
    const name = `开发者公寓-${label().replace(/\s|·/g, '')}-${stamp()}.${ext}`;
    file = new File([blob], name, { type: blob.type });
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    media.replaceChildren();
    const el = kind === 'photo' ? Object.assign(new Image(), { src: url, alt: '刚拍的照片' })
      : Object.assign(document.createElement('video'), { src: url, controls: true, loop: true, muted: true, playsInline: true, autoplay: true });
    if (kind !== 'photo') el.setAttribute('playsinline', '');
    media.append(el);
    dl.href = url; dl.download = name;
    const canShare = !!navigator.canShare?.({ files: [file] });
    shareBtn.hidden = !canShare;
    dl.classList.toggle('primary', !canShare);
    dl.textContent = kind === 'photo' ? '下载照片' : '下载视频';
    tip.textContent = inWeChat ? (kind === 'photo' ? '微信里：长按图片 →「保存图片」。' : '微信里不能直接存视频：点右上角 ··· 用浏览器打开后再录。')
      : canShare ? '「保存到手机」会打开系统分享面板，选「存储图像 / 保存视频」即可存进相册。'
      : kind === 'photo' ? '照片已拍好，下载后可以发到手机。' : `已录好 ${ext.toUpperCase()} 视频，下载后可以发到手机。`;
    dlg.dataset.kind = kind;
    dlg.hidden = false; onOpen?.();
    requestAnimationFrame(() => (shareBtn.hidden ? dl : shareBtn).focus());
  }
  function close() {
    if (dlg.hidden) return;
    dlg.hidden = true; media.replaceChildren(); onClose?.();
  }
  shareBtn.onclick = async () => {
    try { await navigator.share({ files: [file], title: '开发者公寓' }); }
    catch (e) { if (e?.name !== 'AbortError') { tip.textContent = '系统分享没打开，换成下载：'; dl.classList.add('primary'); } }
  };
  $('shot-close').onclick = close;
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  // ——— 拍照 ———
  photoBtn.onclick = () => { if (!rec) wantPhoto = true; };
  function shoot() {
    const f = frame(), W = Math.round(f.w), H = Math.round(W * 4 / 3), c = document.createElement('canvas'); c.width = W; c.height = H;
    copy(c, W, H, f);
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    c.toBlob((b) => b && openPreview(b, 'photo'), 'image/jpeg', 0.92);
  }

  // ——— 录像 ———
  function start() {
    // 3:4 竖幅，长边 ≤1920（1440×1920）；宽取 6 的倍数 → 高正好是 8 的倍数，宽高都是偶数、比例严格 3:4
    const f = frame(), k = Math.min(1, 1920 / f.h);
    const W = Math.max(240, Math.round(f.w * k / 6) * 6), H = W * 4 / 3;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    // 取景框录像开始时定住（房间框随镜头转动会变，逐帧跟着会晃）
    const r = f;
    copy(c, W, H, r);
    const stream = c.captureStream(30);
    let mr;
    try { mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 12e6 }); }
    catch { mr = new MediaRecorder(stream); }
    const chunks = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); const type = (mr.mimeType || mime || 'video/webm').split(';')[0]; openPreview(new Blob(chunks, { type }), 'video'); };
    mr.start(500);
    rec = { mr, c, W, H, r, t0: performance.now() };
    bar.dataset.rec = ''; recBtn.setAttribute('aria-pressed', 'true'); recBtn.title = '停止录像'; tick();
  }
  function stop() {
    if (!rec) return;
    const r = rec; rec = null;
    delete bar.dataset.rec; recBtn.setAttribute('aria-pressed', 'false'); recBtn.title = `录一段视频（最长 ${MAX_SEC} 秒）`; recTxt.textContent = '录像';
    if (r.mr.state !== 'inactive') r.mr.stop();
  }
  function tick() {
    if (!rec) return;
    const s = Math.floor((performance.now() - rec.t0) / 1000);
    recTxt.textContent = `停止 ${Math.floor(s / 60)}:${pad(s % 60)}`;
    if (s >= MAX_SEC) stop(); else setTimeout(tick, 250);
  }
  recBtn.onclick = () => (rec ? stop() : start());
  recBtn.title = `录一段视频（最长 ${MAX_SEC} 秒）`;

  return {
    get open() { return !dlg.hidden; },
    get recording() { return !!rec; },
    get pending() { return wantPhoto; },
    close, stop,
    // main 每帧调用：show 控制工具栏显隐（录像中始终显示，好停下来）
    show(on) { const v = on || !!rec; if (bar.hidden === v) bar.hidden = !v; },
    // 渲染前：拍照那一帧先把场景里的操作标记收掉
    before() { if (wantPhoto) beforeShot?.(); },
    // 渲染后同一帧：拷贝画面
    after() {
      if (wantPhoto) { wantPhoto = false; shoot(); afterShot?.(); }
      if (rec) copy(rec.c, rec.W, rec.H, rec.r);
    },
    shoot() { wantPhoto = true; },
  };
}
