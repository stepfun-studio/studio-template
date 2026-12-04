// ——— 拍照 / 录像 ———
// 只取三维画面（WebGL 画布），界面不会进画面；成片统一 3:4 竖幅。
// Vector StepFun watermark is composited at output resolution after all image scaling.
// 渲染完同一帧里立刻把画布拷到 2D 画布（不用 preserveDrawingBuffer，不拖慢平时的渲染）。
// Photos: high-resolution JPEG. Video: up to 1440×1920, requested 30fps / 12Mbps.
// Manual clips stop at 60s; guided clips use their planned duration, with a 240s watchdog.
// 存到手机：预览层里「保存到手机」直接在点击里调系统分享面板（iOS / 安卓可选"存储图像 / 存到相册"）；
// 不支持分享文件的浏览器（桌面）给下载链接；微信内置浏览器提示长按保存。

import { drawLogo, drawMark, LOGO_W, LOGO_H, MARK_W } from './stepfun-logo.js';
import { captureText as ct } from './capture-tour.js';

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

export function createCapture({ canvas, $, label, crop, beforeShot, afterShot, onOpen, onClose, stations, stationHint, selectFreeView, selectStation, releaseStation, prepareTour, beginTour, endTour, onRecording, canBuilding=false, canRoom=()=>true, overlay }) {
  const bar = $('cap'), photoBtn = $('cap-photo'), recBtn = $('cap-rec'), recTxt = $('cap-rec-t');
  const dlg = $('shot'), media = $('shot-media'), shareBtn = $('shot-share'), dl = $('shot-dl'), tip = $('shot-tip'), flash = $('flash');
  const mime = pickMime(), canRec = mime !== null && typeof canvas.captureStream === 'function';
  if (!canRec) { recBtn.disabled = true; recBtn.title = '这个浏览器不支持录屏'; }
  const options=$('cap-options'), progress=$('cap-progress'), status=$('cap-status');
  let wantPhoto = false, rec = null, file = null, url = null, pendingRecord=null, exporting=false;
  let station=-1, route=null, recordMode='auto', returnFocus=null, previewFocus=null, sessionLabel='', noticeTimer, marked=false;
  let tourScope=canBuilding?'building':'room';
  for(const b of [photoBtn,recBtn]){b.setAttribute('aria-controls','cap-options');b.setAttribute('aria-expanded','false');}
  photoBtn.querySelector('span').textContent=ct('拍照','Photo');
  const notice=text=>{status.textContent=text;status.hidden=!text;clearTimeout(noticeTimer);if(text)noticeTimer=setTimeout(()=>status.hidden=true,6500);};
  const busy=()=>!!rec||!!pendingRecord||exporting||wantPhoto;
  function closeOptions(restore=true){if(options.hidden)return;options.hidden=true;delete document.body.dataset.captureOptions;photoBtn.setAttribute('aria-expanded','false');recBtn.setAttribute('aria-expanded','false');releaseStation?.();if(restore)returnFocus?.focus({preventScroll:true});}
  function button(text,action,className=''){const b=document.createElement('button');b.type='button';b.textContent=text;b.className=className;b.onclick=action;return b;}
  function panel(title){
    options.replaceChildren();document.body.dataset.captureOptions=options.dataset.kind;const head=document.createElement('div');head.className='cap-panel-head';
    const h=document.createElement('h2');h.textContent=title;
    head.append(h,button(ct('关闭','Close'),()=>closeOptions(),'cap-dismiss'));options.append(head);options.hidden=false;
  }
  function openStations(){
    if(busy())return;if(!options.hidden&&options.dataset.kind==='photo'){closeOptions();return;}closeOptions(false);
    returnFocus=photoBtn;station=-1;options.dataset.kind='photo';panel(ct('自由取景与推荐机位','Free framing & photo spots'));
    photoBtn.setAttribute('aria-expanded','true');
    const list=document.createElement('div');list.className='cap-stations';list.setAttribute('role','group');list.setAttribute('aria-label',ct('拍照取景','Photo framing'));
    const hint=document.createElement('p');hint.className='cap-copy';hint.id='cap-station-hint';
    const take=button(ct('拍摄当前角度','Capture this view'),()=>{if(busy())return;if(station>=0)selectStation(station);sessionLabel=label();wantPhoto=true;take.disabled=true;},'cap-primary');take.id='cap-shutter';
    const choose=i=>{try{if(i<0)(selectFreeView||releaseStation)?.();else selectStation(i);station=i;for(const b of list.children)b.setAttribute('aria-pressed',Number(b.dataset.station)===i);hint.textContent=i<0?ct('保留当前角度，可拖动调整；模型视角还可缩放。构图满意后拍照。','Keep this angle and drag to adjust it. You can also zoom in model view. Capture when ready.'):stationHint(i);take.textContent=i<0?ct('拍摄当前角度','Capture this view'):ct('拍摄这个机位','Take this photo');take.disabled=false;}catch{take.disabled=true;notice(ct('这个机位暂时无法到达，请选择自由取景。','This viewpoint is unavailable. Switch to free framing.'));}};
    const add=(name,i)=>{const b=button(name,()=>choose(i));b.dataset.station=i;b.setAttribute('aria-pressed','false');list.append(b);};
    add(ct('自由取景 · 当前角度','Free framing · Current angle'),-1);
    if(canRoom())stations().forEach((name,i)=>add(`${String(i+1).padStart(2,'0')}  ${name}${i===0?ct(' · 推荐',' · Recommended'):''}`,i));
    options.append(list,hint,take);choose(-1);list.firstElementChild.focus({preventScroll:true});
  }
  function drawRoute(){
    if(route.scope==='building')return drawBuildingRoute();
    const box=document.createElement('div');box.className='cap-route';
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 280 150');svg.setAttribute('role','img');svg.setAttribute('aria-label',ct('当前房间巡游路线，数字对应下方四个停靠点','Room tour route with four numbered stops'));
    const {bounds:b}=route,px=x=>16+(x-b.x0)/(b.x1-b.x0)*248,py=z=>12+(z-b.z0)/(b.z1-b.z0)*126;
    const add=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n;};
    add('rect',{x:8,y:4,width:264,height:142,rx:5,class:'route-room'});
    for(const [x0,z0,x1,z1]of route.colliders){const l=Math.max(b.x0,x0),r=Math.min(b.x1,x1),t=Math.max(b.z0,z0),d=Math.min(b.z1,z1);if(r>l&&d>t)add('rect',{x:px(l),y:py(t),width:px(r)-px(l),height:py(d)-py(t),class:'route-furniture'});}
    const pts=[route.stops[0].at,...route.legs.flatMap(l=>l.points.slice(1))];
    add('polyline',{points:pts.map(p=>`${px(p[0])},${py(p[1])}`).join(' '),class:'route-line'});
    route.stops.forEach((s,i)=>{add('circle',{cx:px(s.at[0]),cy:py(s.at[1]),r:9,class:'route-stop'});add('text',{x:px(s.at[0]),y:py(s.at[1])+3.5,'text-anchor':'middle',class:'route-number'}).textContent=i+1;});box.append(svg);
    const list=document.createElement('ol');list.className='cap-route-stops';route.stops.forEach(s=>{const li=document.createElement('li');li.textContent=ct(...s.name);list.append(li);});box.append(list);return box;
  }
  function drawBuildingRoute(){
    const box=document.createElement('div');box.className='cap-route cap-building-map';
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 280 246');svg.setAttribute('role','img');svg.setAttribute('aria-label',ct('整栋公寓巡游路线，从 101 逐层到顶楼','Whole building route from 101 up to the attic'));
    const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=text;svg.append(n);return n;};
    add('path',{d:'M16 22 L52 4 H218 L264 22 Z',class:'route-room'});
    const pts=[];
    route.stops.forEach((s,i)=>{const y=220-i*24;add('rect',{x:16,y:y-11,width:248,height:23,rx:2,class:'route-room'});add('text',{x:28,y:y+4,class:'building-floor-label'},ct(...s.name));add('circle',{cx:232,cy:y,r:6,class:'route-stop'});pts.push(`232,${y}`);});
    add('polyline',{points:pts.join(' '),class:'route-line'});box.append(svg);
    const p=document.createElement('p');p.className='cap-copy';p.textContent=ct('街角启程 → 101–801 逐层上行 → 顶楼晚霞。每层均沿室内路线游览。','Start at the street → visit 101–801 in order → finish at the sunset attic. Follow an interior route on every floor.');box.append(p);return box;
  }
  function openRecording(){
    if(rec||pendingRecord){stop();return;}if(busy())return;if(!options.hidden&&options.dataset.kind==='record'){closeOptions();return;}closeOptions(false);
    returnFocus=recBtn;options.dataset.kind='record';panel(ct('选择录像方式','Choose how to record'));recBtn.setAttribute('aria-expanded','true');
    const tabs=document.createElement('div');tabs.className='cap-modes';tabs.setAttribute('role','group');tabs.setAttribute('aria-label',ct('录像方式','Recording mode'));
    const content=document.createElement('div');content.className='cap-mode-content';
    function choose(kind){recordMode=kind;for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.mode===kind);content.replaceChildren();
      const desc=document.createElement('p');desc.className='cap-copy';
      desc.textContent=kind==='manual'?ct('自己掌镜。拖动环顾，走进房间后可用 WASD 或摇杆移动，最长 60 秒。','You control the camera. Drag to look around; walk with WASD or the joystick inside a room. Up to 60 seconds.'):canBuilding?ct('自动掌镜。选择整栋公寓逐层游览，或保留当前房间的四站巡游。','Let the camera guide you through the whole building, or take the four-stop tour of this room.'):ct('自动掌镜。沿四站路线游览这间阁楼，最后停在晚霞窗前。','Follow a four-stop tour of the attic, ending at the sunset window.');content.append(desc);
      let ready=true;
      if(kind==='auto'){
        if(tourScope==='room'&&!canRoom()&&canBuilding)tourScope='building';
        if(canBuilding){const scopes=document.createElement('div');scopes.className='cap-modes cap-scopes';scopes.setAttribute('role','group');scopes.setAttribute('aria-label',ct('巡游范围','Tour scope'));
          for(const [scope,title]of [['building',ct('整栋公寓','Whole building')],['room',ct('当前房间','This room')]]){const b=button(title,()=>{tourScope=scope;choose('auto');});b.dataset.scope=scope;b.setAttribute('aria-pressed',scope===tourScope);b.disabled=scope==='room'&&!canRoom();scopes.append(b);}content.append(scopes);}
        try{route=prepareTour(tourScope);content.append(drawRoute());const time=document.createElement('p');time.className='cap-copy';const seconds=Math.ceil(route.duration),duration=seconds<60?`${seconds} ${ct('秒','s')}`:`${Math.floor(seconds/60)}:${pad(seconds%60)}`;time.textContent=ct(`约 ${duration} · 避开家具 · 结束后生成视频`,`About ${duration} · Furniture-aware · Video preview on completion`);content.append(time);}catch{ready=false;desc.textContent=ct('当前布置没有可用巡游路线。可选择自己录，或调整家具后重试。','No tour route is available for this layout. Record manually or rearrange furniture and try again.');}
      }
      const startBtn=button(kind==='manual'?ct('开始自己录','Start manual recording'):tourScope==='building'?ct('开始整栋巡游','Record the whole building'):ct('开始本层巡游','Record this room'),()=>queueRecord(kind),'cap-primary');startBtn.id='cap-start';startBtn.disabled=!ready||!canRec;content.append(startBtn);
    }
    for(const [kind,text]of [['manual',ct('自己录','Manual')],['auto',ct('自动巡游','Guided tour')]]){const b=button(text,()=>choose(kind));b.dataset.mode=kind;tabs.append(b);}
    options.append(tabs,content);choose(recordMode);tabs.querySelector(`[data-mode="${recordMode}"]`).focus({preventScroll:true});
  }

  const pill = (g, x, y, w, h) => { const r = h / 2; g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + r, y + h); g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); };
  // A nearly opaque ink plaque isolates the original vectors from busy / pale backgrounds.
  // Size is based on delivered pixels, never the current renderer DPR or CSS preview size.
  function watermark(g, W, H) {
    const s = Math.min(W, H), lh = Math.max(24, Math.round(s * 0.066));
    g.save();
    // 胶囊两端是半圆：左右留白比上下多一点，标志不会贴到弧线上
    const px = Math.round(lh * 0.6), py = Math.round(lh * 0.3);
    let full = true, lw = lh * LOGO_W / LOGO_H, pw = px * 2 + lw;
    if (pw > W * 0.6) { full = false; lw = lh * MARK_W / LOGO_H; pw = px * 2 + lw; }
    pw = Math.round(pw); const ph = Math.round(lh + py * 2), m = Math.round(s * 0.045), x = m, y = H - m - ph;
    g.beginPath(); pill(g, x, y, pw, ph);g.fillStyle='rgba(20,27,24,.96)';g.fill();
    g.beginPath(); pill(g, x + 0.5, y + 0.5, pw - 1, ph - 1);
    g.lineWidth = Math.max(1, lh * 0.025); g.strokeStyle = "rgba(255,255,255,.45)"; g.stroke();
    // 标志（白）
    g.fillStyle = "#fff";
    (full ? drawLogo : drawMark)(g, x + px, y + py, lh);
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
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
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
    const info=overlay?.();
    if(info?.fade){g.fillStyle=`rgba(238,234,225,${info.fade})`;g.fillRect(0,0,W,H);}
    if(info?.caption){
      const fs=Math.max(15,Math.round(W*.028)),m=Math.round(W*.045);g.font=`600 ${fs}px "PingFang SC",sans-serif`;
      const pw=Math.min(W-m*2,g.measureText(info.caption).width+fs*1.5),ph=fs*2;
      g.beginPath();pill(g,m,m,pw,ph);g.fillStyle='rgba(250,247,240,.94)';g.fill();
      g.fillStyle='#28322e';g.textBaseline='middle';g.fillText(info.caption,m+fs*.75,m+ph/2,pw-fs*1.5);
    }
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
    if(!blob?.size){notice(ct('没有生成有效文件，请重新拍摄。','No valid file was created. Please try again.'));return;}
    const ext = kind === 'photo' ? 'jpg' : (blob.type.includes('mp4') ? 'mp4' : 'webm');
    const name = `开发者公寓-${sessionLabel.replace(/\s|·/g, '')}-${stamp()}.${ext}`;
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
    notice('');previewFocus=document.activeElement;dlg.hidden = false; onOpen?.();
    for(const el of document.querySelectorAll('header,aside,footer,#attic-cta,#cap'))el.inert=true;
    requestAnimationFrame(() => (shareBtn.hidden ? dl : shareBtn).focus());
  }
  function close() {
    if (dlg.hidden) return;
    dlg.hidden = true; media.replaceChildren();for(const el of document.querySelectorAll('header,aside,footer,#attic-cta,#cap'))el.inert=false;onClose?.();
    if(url){URL.revokeObjectURL(url);url=null;}file=null;dl.removeAttribute('href');
    const target=previewFocus?.isConnected&&!previewFocus.closest('[hidden]')?previewFocus:photoBtn;target.focus({preventScroll:true});
  }
  dlg.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const nodes=[...dlg.querySelectorAll('button,a[href],video')].filter(n=>!n.hidden);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault();}else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault();}});
  shareBtn.onclick = async () => {
    try { await navigator.share({ files: [file], title: '开发者公寓' }); }
    catch (e) { if (e?.name !== 'AbortError') { tip.textContent = '系统分享没打开，换成下载：'; dl.classList.add('primary'); } }
  };
  $('shot-close').onclick = close;
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

  // ——— 拍照 ———
  photoBtn.onclick = openStations;
  function shoot() {
    const f = frame(),scale=Math.min(1,4096/f.h), W = Math.max(3,Math.round(f.w*scale/3)*3), H = W*4/3, c = document.createElement('canvas'); c.width = W; c.height = H;
    copy(c, W, H, f);
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    exporting=true;closeOptions(false);
    c.toBlob((b) => {exporting=false;openPreview(b, 'photo');}, 'image/jpeg', 0.96);
  }

  // ——— 录像 ———
  function queueRecord(kind){
    if(busy()||!canRec)return;closeOptions(false);notice('');sessionLabel=kind==='auto'&&tourScope==='building'?ct('整栋公寓','Whole-building'):label();
    try{
      if(kind==='auto'){route=prepareTour(tourScope);beginTour();progress.hidden=false;progress.querySelector('progress').value=0;progress.querySelector('span').textContent=route.scope==='building'?ct('街角启程 · 即将走进 101','Arrival · Starting at 101'):ct(...route.stops[0].name);}
      pendingRecord=kind;onRecording?.(true);photoBtn.disabled=true;recBtn.focus({preventScroll:true});
      recTxt.textContent=ct('准备中…','Preparing…');
    }catch{endTour?.();onRecording?.(false);progress.hidden=true;notice(ct('无法开始录制，请重试或选择自己录。','Could not start. Try again or choose manual recording.'));}
  }
  function start(kind) {
    // 3:4 竖幅，长边 ≤1920（1440×1920）；宽取 6 的倍数 → 高正好是 8 的倍数，宽高都是偶数、比例严格 3:4
    const f = frame(), k = Math.min(1, 1920 / f.h);
    const W = Math.max(240, Math.round(f.w * k / 6) * 6), H = W * 4 / 3;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    // 取景框录像开始时定住（房间框随镜头转动会变，逐帧跟着会晃）
    const r = {x:f.x/canvas.width,y:f.y/canvas.height,w:f.w/canvas.width,h:f.h/canvas.height};
    copy(c, W, H, f);
    const stream = c.captureStream(30);
    let mr;
    try { mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 12e6 }); }
    catch {try{mr = new MediaRecorder(stream);}catch(e){stream.getTracks().forEach(t=>t.stop());throw e;}}
    const chunks = [];let failed=false;
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onerror=()=>{failed=true;stop();stream.getTracks().forEach(t=>t.stop());exporting=false;notice(ct('录像失败，请重新录制或换用 Chrome / Safari。','Recording failed. Try again or use Chrome / Safari.'));};
    mr.onstop = () => { stream.getTracks().forEach((t) => t.stop());exporting=false;if(failed)return; const type = (mr.mimeType || mime || 'video/webm').split(';')[0]; openPreview(new Blob(chunks, { type }), 'video'); };
    try{mr.start(500);}catch(e){stream.getTracks().forEach(t=>t.stop());throw e;}
    rec = { mr, stream, c, W, H, r, kind, limit:kind==='auto'?Math.min(240,Math.ceil(route.duration)+20):MAX_SEC, t0: performance.now(), timer:null };
    bar.dataset.rec = ''; recBtn.setAttribute('aria-pressed', 'true'); recBtn.title = '停止录像'; tick();
  }
  function stop() {
    if(pendingRecord){pendingRecord=null;resetRecordUI();return;}
    if (!rec) return;
    const r = rec; rec = null;
    clearTimeout(r.timer);exporting=true;resetRecordUI();notice(ct('正在生成视频…','Preparing your video…'));
    if (r.mr.state !== 'inactive') r.mr.stop();
  }
  function resetRecordUI(){
    delete bar.dataset.rec; recBtn.setAttribute('aria-pressed', 'false'); recBtn.title = ct('选择自己录或自动巡游','Choose manual recording or a guided tour'); recTxt.textContent = '录像';
    photoBtn.disabled=false;progress.hidden=true;endTour?.();onRecording?.(false);
  }
  function tick() {
    if (!rec) return;
    const s = Math.floor((performance.now() - rec.t0) / 1000);
    recTxt.textContent = `停止 ${Math.floor(s / 60)}:${pad(s % 60)}`;
    if (s >= rec.limit) stop(); else rec.timer=setTimeout(tick, 250);
  }
  recBtn.onclick = openRecording;
  if(canRec)recBtn.title = ct('选择自己录或自动巡游','Choose manual recording or a guided tour');
  addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  addEventListener('pagehide',()=>{if(rec){clearTimeout(rec.timer);rec.mr.onstop=null;if(rec.mr.state!=='inactive')rec.mr.stop();rec.stream.getTracks().forEach(t=>t.stop());rec=null;}if(url)URL.revokeObjectURL(url);});

  return {
    get open() { return !dlg.hidden; },
    get recording() { return !!rec; },
    get pending() { return wantPhoto; },
    get busy(){return busy();},get optionsOpen(){return !options.hidden;},
    close, stop, closeOptions,
    contextChange(){closeOptions(false);releaseStation?.();stop();},
    tourProgress(value,index,detail=''){progress.querySelector('progress').value=value;progress.querySelector('span').textContent=`${index+1}/${route.stops.length} · ${ct(...route.stops[index].name)}${detail?' · '+detail:''}`;},
    // main 每帧调用：show 控制工具栏显隐（录像中始终显示，好停下来）
    show(on,photo=true) {const v=on||busy();if(bar.hidden===v)bar.hidden=!v;photoBtn.hidden=!photo;},
    // 渲染前：拍照那一帧先把场景里的操作标记收掉
    before() {marked=!!(wantPhoto||rec||pendingRecord);if(marked)beforeShot?.(wantPhoto);},
    // 渲染后同一帧：拷贝画面
    after() {
      const photo=wantPhoto;
      try{
        if (wantPhoto) { wantPhoto = false;try{shoot();}catch{exporting=false;notice(ct('照片生成失败，请重试。','Could not create the photo. Please try again.'));} }
        if(pendingRecord){const kind=pendingRecord;pendingRecord=null;try{start(kind);}catch{resetRecordUI();notice(ct('浏览器未能启动录像，请重试。','The browser could not start recording. Please try again.'));}}
        if (rec){const r=rec.r;copy(rec.c, rec.W, rec.H, {x:r.x*canvas.width,y:r.y*canvas.height,w:r.w*canvas.width,h:r.h*canvas.height});}
      }finally{if(marked)afterShot?.(photo);marked=false;}
    },
    shoot() { if(!busy()){sessionLabel=label();wantPhoto = true;} },
  };
}
