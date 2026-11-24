// ——— 拍照 / 录像 ———
// 只取三维画面（WebGL 画布），界面不会进画面；左下角压一行小水印（公寓名 · 房间 · 日期）。
// 渲染完同一帧里立刻把画布拷到 2D 画布（不用 preserveDrawingBuffer，不拖慢平时的渲染）。
// 照片：整幅分辨率 JPEG。录像：长边 ≤1920、30fps、约 12Mbps，优先 MP4（iPhone 相册认），不支持再退 WebM；最长 60 秒。
// 存到手机：预览层里「保存到手机」直接在点击里调系统分享面板（iOS / 安卓可选"存储图像 / 存到相册"）；
// 不支持分享文件的浏览器（桌面）给下载链接；微信内置浏览器提示长按保存。

const MAX_SEC = 60;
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

  // 水印：左下角，字号随画幅走；半透明白字 + 柔和投影，浅色、深色画面上都读得出
  // 底色亮（纸色背景、白墙）用墨色字，暗（夜景、深色家具）用白字：取水印那一块的平均亮度
  function inkFor(g, x, y, w, h) {
    try {
      const d = g.getImageData(x, y, w, h).data; let L = 0, n = 0;
      for (let i = 0; i < d.length; i += 64) { L += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
      return L / n / 255 > 0.62;
    } catch { return false; }
  }
  function watermark(g, W, H, dark) {
    const s = Math.min(W, H), m = Math.round(s * 0.035), f1 = Math.max(12, Math.round(s * 0.026)), f2 = Math.max(10, Math.round(s * 0.018));
    const d = new Date(), date = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
    if (dark == null) dark = inkFor(g, m, Math.max(0, H - m - f2 * 3.2), Math.min(W, f2 * 22), Math.round(f2 * 3.2));
    g.save();
    g.textBaseline = 'alphabetic';
    if (dark) g.fillStyle = 'rgba(40,50,46,.78)';
    else { g.shadowColor = 'rgba(20,24,22,.45)'; g.shadowBlur = Math.round(s * 0.012); g.fillStyle = 'rgba(255,252,244,.92)'; }
    g.font = `italic ${f1}px Georgia,"Times New Roman",serif`;
    g.fillText('L’Appartement', m, H - m - f2 * 1.6);
    g.font = `${f2}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`;
    g.fillText(`开发者公寓 · ${label()} · ${date}`, m, H - m);
    g.restore();
    return dark;
  }
  // r：画布上要取的矩形（设备像素），默认整幅
  function copy(target, W, H, r, dark) {
    const g = target.getContext('2d', { willReadFrequently: false });
    if (r) g.drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, W, H); else g.drawImage(canvas, 0, 0, W, H);
    return watermark(g, W, H, dark);
  }
  // crop() 给的是 CSS 像素矩形（顶楼单间：只取阁楼本身，去掉被家具库挡住的下半屏）；换算成画布像素并夹在画面内
  function region() {
    const c = crop?.(); if (!c) return null;
    const k = canvas.width / canvas.clientWidth, x = Math.max(0, c.x * k), y = Math.max(0, c.y * k);
    const w = Math.min(canvas.width - x, c.w * k), h = Math.min(canvas.height - y, c.h * k);
    return w > 64 && h > 64 ? { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) } : null;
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
    const r = region(), W = r ? r.w : canvas.width, H = r ? r.h : canvas.height, c = document.createElement('canvas'); c.width = W; c.height = H;
    copy(c, W, H, r);
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    c.toBlob((b) => b && openPreview(b, 'photo'), 'image/jpeg', 0.92);
  }

  // ——— 录像 ———
  function start() {
    const r = region(), sw = r ? r.w : canvas.width, sh = r ? r.h : canvas.height;
    const k = Math.min(1, 1920 / Math.max(sw, sh));
    const W = Math.round(sw * k / 2) * 2, H = Math.round(sh * k / 2) * 2;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    // 水印颜色录像开始时定一次（逐帧判断会闪）
    const dark = copy(c, W, H, r);
    const stream = c.captureStream(30);
    let mr;
    try { mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 12e6 }); }
    catch { mr = new MediaRecorder(stream); }
    const chunks = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); const type = (mr.mimeType || mime || 'video/webm').split(';')[0]; openPreview(new Blob(chunks, { type }), 'video'); };
    mr.start(500);
    rec = { mr, c, W, H, r, dark, t0: performance.now() };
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
      if (rec) copy(rec.c, rec.W, rec.H, rec.r, rec.dark);
    },
    shoot() { wantPhoto = true; },
  };
}
