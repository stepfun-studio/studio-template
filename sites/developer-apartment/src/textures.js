// 外立面程序化贴图：全部用 seeded canvas 现画，不依赖外部图片。
// 约定：几何 UV 以"米"为单位（batch.js 的盒投影），贴图一张代表 size 米，repeat = 1/size。
// 每种材质画两张：颜色（灰度调制，乘材质底色）+ 高度 → Sobel 法线。
import * as T from 'three';

function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// 平铺噪声：在 canvas 上叠几层半透明小斑点（四边环绕，保证无缝）
function speckle(g, W, H, r, n, alpha, size) {
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, s = size * (0.4 + r()), v = r() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    for (const dx of [0, -W, W]) for (const dy of [0, -H, H]) g.fillRect(x + dx, y + dy, s, s);
  }
}
// 高度图 → 切线空间法线（canvas 行向下 = v 反向，所以 G 取 +dy）
function normalFrom(hc, strength) {
  const W = hc.width, H = hc.height, src = hc.getContext('2d').getImageData(0, 0, W, H).data;
  const out = canvas(W, H), og = out.getContext('2d'), img = og.createImageData(W, H), d = img.data;
  const h = (x, y) => src[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
    const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * W + x) * 4; d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  og.putImageData(img, 0, 0); return out;
}
function tex(c, size, srgb) {
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(1 / size[0], 1 / size[1]); t.anisotropy = 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
}
// 一套：draw(colorCtx, heightCtx, W, H, rand) → { map, normalMap }
function make(W, H, size, seed, strength, draw) {
  const col = canvas(W, H), hei = canvas(W, H), cg = col.getContext('2d'), hg = hei.getContext('2d');
  cg.fillStyle = '#fff'; cg.fillRect(0, 0, W, H); hg.fillStyle = '#fff'; hg.fillRect(0, 0, W, H);
  draw(cg, hg, W, H, rng(seed));
  return { map: tex(col, size, true), normalMap: tex(normalFrom(hei, strength), size, false) };
}
const gray = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

// 方整石：每层 0.425m（一层楼 8 皮），石块长 0.9–1.7m 错缝；块间亮度微差 + 风化斑点
function ashlar(cg, hg, W, H, r, { course = 8, joint = 2, tone = 10 } = {}) {
  const ch = H / course, ppm = W / 3.4;
  for (let i = 0; i < course; i++) {
    const y = i * ch; let x = -r() * ppm;
    while (x < W) {
      const len = (0.9 + r() * 0.8) * ppm, v = 255 - Math.floor(r() * tone);
      cg.fillStyle = gray(v); cg.fillRect(x, y, len, ch); if (x + len > W) cg.fillRect(x - W, y, len, ch);
      // 块内的轻微纵向渐变：上沿略亮
      const gr = cg.createLinearGradient(0, y, 0, y + ch); gr.addColorStop(0, gray(255, 0.06)); gr.addColorStop(1, gray(0, 0.05));
      cg.fillStyle = gr; cg.fillRect(x, y, len, ch);
      hg.fillStyle = gray(0); hg.fillRect(x, y, joint, ch);
      cg.fillStyle = gray(150, 0.55); cg.fillRect(x, y, joint, ch);
      x += len;
    }
    hg.fillStyle = gray(0); hg.fillRect(0, y, W, joint);
    cg.fillStyle = gray(150, 0.6); cg.fillRect(0, y, W, joint);
    cg.fillStyle = gray(255, 0.35); cg.fillRect(0, y + joint, W, 1);    // 灰缝下沿受光
  }
  speckle(cg, W, H, r, 2600, 0.05, 3);
  speckle(hg, W, H, r, 1800, 0.18, 2);
  // 竖向雨渍：很淡的长条
  for (let i = 0; i < 18; i++) {
    const x = r() * W, w = 6 + r() * 30, gr = cg.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, gray(90, 0)); gr.addColorStop(0.3 + r() * 0.4, gray(90, 0.05)); gr.addColorStop(1, gray(90, 0));
    cg.fillStyle = gr; cg.fillRect(x, 0, w, H);
  }
}

let cache = null;
export function exteriorTextures() {
  if (cache) return cache;
  cache = {
    stone: make(1024, 1024, [3.4, 3.4], 11, 2.2, (cg, hg, W, H, r) => ashlar(cg, hg, W, H, r)),
    // 底层横向粗面石：只有深横缝，没有竖缝
    rustic: make(512, 512, [3.4, 3.4], 23, 3.2, (cg, hg, W, H, r) => {
      const n = 8, ch = H / n;
      for (let i = 0; i < n; i++) {
        const y = i * ch, v = 250 - Math.floor(r() * 10);
        cg.fillStyle = gray(v); cg.fillRect(0, y, W, ch);
        const gr = hg.createLinearGradient(0, y, 0, y + 9); gr.addColorStop(0, gray(0)); gr.addColorStop(1, gray(255));
        hg.fillStyle = gr; hg.fillRect(0, y, W, 9);
        cg.fillStyle = gray(120, 0.7); cg.fillRect(0, y, W, 4);
        cg.fillStyle = gray(170, 0.35); cg.fillRect(0, y + 4, W, 4);
      }
      speckle(cg, W, H, r, 900, 0.05, 3); speckle(hg, W, H, r, 700, 0.2, 2);
    }),
    // 雕饰线脚：细颗粒石面
    carve: make(256, 256, [1.2, 1.2], 37, 1.4, (cg, hg, W, H, r) => {
      speckle(cg, W, H, r, 900, 0.05, 2); speckle(hg, W, H, r, 1200, 0.25, 1.5);
    }),
    // 石板瓦：每排 0.17m，瓦宽 0.24m 错缝，下沿略圆；瓦片明暗随机
    slate: make(512, 512, [1.44, 1.36], 41, 3.0, (cg, hg, W, H, r) => {
      const rows = 8, cols = 6, rh = H / rows, cw = W / cols;
      for (let i = 0; i < rows; i++) for (let j = -1; j <= cols; j++) {
        const x = j * cw + (i % 2) * cw / 2, y = i * rh, v = 255 - Math.floor(r() * 46);
        cg.fillStyle = gray(v); cg.beginPath(); cg.roundRect(x + 1, y, cw - 2, rh + 2, [0, 0, 7, 7]); cg.fill();
        const gr = hg.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, gray(70)); gr.addColorStop(1, gray(255));
        hg.fillStyle = gr; hg.beginPath(); hg.roundRect(x + 1, y, cw - 2, rh, [0, 0, 7, 7]); hg.fill();
        cg.fillStyle = gray(0, 0.5); cg.fillRect(x, y + rh - 2, cw, 2);
        hg.fillStyle = gray(0); hg.fillRect(x, y, 2, rh);
      }
      speckle(cg, W, H, r, 700, 0.06, 2);
    }),
    // 锌皮立缝：0.45m 一道竖向凸缝
    zinc: make(256, 256, [0.9, 0.9], 53, 4.0, (cg, hg, W, H, r) => {
      hg.fillStyle = gray(60); hg.fillRect(0, 0, W, H);
      for (const x of [0, W / 2]) {
        const gr = hg.createLinearGradient(x - 8, 0, x + 8, 0); gr.addColorStop(0, gray(60)); gr.addColorStop(0.5, gray(255)); gr.addColorStop(1, gray(60));
        hg.fillStyle = gr; hg.fillRect(x - 8, 0, 16, H); if (x === 0) hg.fillRect(W - 8, 0, 16, H);
        cg.fillStyle = gray(255, 0.5); cg.fillRect(x - 2, 0, 3, H);
      }
      for (let i = 0; i < 40; i++) { cg.fillStyle = gray(r() < 0.5 ? 210 : 255, 0.25); cg.fillRect(r() * W, 0, 4 + r() * 30, H); }
      speckle(cg, W, H, r, 400, 0.05, 2);
    }),
    brick: make(256, 256, [0.9, 0.9], 67, 2.6, (cg, hg, W, H, r) => {
      const rows = 12, rh = H / rows, bw = W / 4;
      cg.fillStyle = '#d9cfc2'; cg.fillRect(0, 0, W, H); hg.fillStyle = gray(0); hg.fillRect(0, 0, W, H);
      for (let i = 0; i < rows; i++) for (let j = -1; j <= 4; j++) {
        const x = j * bw + (i % 2) * bw / 2, y = i * rh, v = 200 + Math.floor(r() * 55);
        cg.fillStyle = gray(v); cg.fillRect(x + 2, y + 2, bw - 3, rh - 3);
        hg.fillStyle = gray(255); hg.fillRect(x + 2, y + 2, bw - 3, rh - 3);
      }
      speckle(cg, W, H, r, 500, 0.08, 2);
    }),
  };
  return cache;
}

// 顶楼木地板：橡木长条，沿 x 铺（镜头里是一道道横向的板缝），板宽 0.14m、长 0.7–1.9m 错缝；
// 每块板明暗不同，板内几道细木纹；板缝在高度图里是凹槽 → 法线里有真实的缝影
let atticCache = null;
export function atticTextures() {
  if (atticCache) return atticCache;
  atticCache = {
    floor: make(2048, 1024, [3.2, 1.12], 79, 2.4, (cg, hg, W, H, r) => {
      cg.scale(2,2);hg.scale(2,2);W/=2;H/=2;
      const rows = 8, rh = H / rows, ppm = W / 3.2;
      for (let i = 0; i < rows; i++) {
        const y = i * rh; let x = -r() * ppm;
        while (x < W) {
          const len = (0.7 + r() * 1.2) * ppm, v = 222 + Math.floor(r() * 33);
          const grain = Array.from({ length: 7 }, () => [r(), r(), r(), r(), r()]);   // 先掷好：跨边界的那一段要画得一模一样
          const paint = (dx) => {
            cg.fillStyle = gray(v); cg.fillRect(x + dx, y, len, rh);
            grain.forEach(([g0, g1, g2, g3, g4], k) => {              // 木纹：沿板长方向的细线，略带起伏
              const gy = y + 3 + g0 * (rh - 6), a = 0.05 + g1 * 0.08;
              cg.strokeStyle = gray(g2 < 0.6 ? 120 : 255, a); cg.lineWidth = 0.6 + g3 * 1.4; cg.beginPath();
              cg.moveTo(x + dx, gy); for (let u = 0; u <= 1; u += 0.1) cg.lineTo(x + dx + u * len, gy + Math.sin(u * 6 + k) * (0.6 + g4));
              cg.stroke();
            });
            cg.fillStyle = gray(90, 0.55); cg.fillRect(x + dx, y, 2, rh);   // 端缝
            hg.fillStyle = gray(0); hg.fillRect(x + dx, y, 2, rh);
          };
          paint(0); if (x + len > W) paint(-W); if (x < 0) paint(W);
          x += len;
        }
        cg.fillStyle = gray(90, 0.6); cg.fillRect(0, y, W, 2);                // 长缝
        cg.fillStyle = gray(255, 0.3); cg.fillRect(0, y + 2, W, 1);
        hg.fillStyle = gray(0); hg.fillRect(0, y, W, 2);
      }
      speckle(cg, W, H, r, 1200, 0.04, 2);
    }),
    // 1422 px/metre: the attic is a close-up promotional space. Repeat cells are
    // small enough to stay crisp near the camera without a giant whole-wall bitmap.
    wallpaper: make(2048,2048,[1.44,1.44],149,.22,(cg,hg,W,H,r)=>{
      cg.fillStyle='#9fc6ba';cg.fillRect(0,0,W,H);hg.fillStyle='#808080';hg.fillRect(0,0,W,H);
      const cols=3,rows=2,cw=W/cols,rh=H/rows;
      function motif(g,x,y,height=false){
        g.save();g.translate(x,y);g.scale(cw/240,rh/340);
        g.strokeStyle=height?'#949494':'#d6e4cb';g.fillStyle=height?'#8e8e8e':'#c4d9c0';g.lineWidth=1.5;g.lineCap='round';
        // A continuous S-stem with mirrored acanthus scrolls, not isolated icons.
        g.beginPath();g.moveTo(120,315);g.bezierCurveTo(63,245,164,202,120,160);g.bezierCurveTo(74,121,167,77,120,24);g.stroke();
        for(const [yy,s]of [[65,1],[112,-1],[197,1],[260,-1]]){
          g.save();g.translate(120,yy);g.scale(s,1);
          g.beginPath();g.moveTo(0,12);g.bezierCurveTo(18,-8,53,-3,53,-28);g.bezierCurveTo(53,-51,24,-50,29,-29);g.bezierCurveTo(35,-17,44,-32,36,-33);g.stroke();
          for(const [xx,y0,a]of [[15,2,-.4],[28,-5,-.7],[40,-15,-.9]]){
            g.save();g.translate(xx,y0);g.rotate(a);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(9,-16,25,-15,29,-7);g.bezierCurveTo(21,-6,16,4,0,0);g.fill();
            g.strokeStyle=height?'#a2a2a2':'#80aa99';g.lineWidth=.65;g.beginPath();g.moveTo(2,-1);g.quadraticCurveTo(13,-8,25,-8);g.stroke();g.restore();
          }
          g.restore();
        }
        // Small ivory buds add detail without making the repeat visually heavy.
        g.fillStyle=height?'#999':'#dfebd5';for(const yy of [28,164,310]){g.beginPath();g.ellipse(120,yy,3.2,6.5,-.4,0,Math.PI*2);g.fill();}
        g.restore();
      }
      for(let j=-1;j<=rows;j++)for(let i=-1;i<=cols;i++){const x=i*cw+(j%2)*cw/2,y=j*rh;motif(cg,x,y);motif(hg,x,y,true);}
      speckle(cg,W,H,r,16000,.022,1.5);speckle(hg,W,H,r,10000,.04,1);
      cg.fillStyle='rgba(255,255,255,.018)';for(let x=0;x<W;x+=6)cg.fillRect(x,0,1,W);
    }),
    beam:make(1024,256,[1.4,.24],153,.35,(cg,hg,W,H,r)=>{
      for(let i=0;i<120;i++){const y=r()*H;cg.strokeStyle=gray(120,.025+r()*.055);cg.lineWidth=.5+r();cg.beginPath();cg.moveTo(0,y);for(let x=0;x<=W;x+=32)cg.lineTo(x,y+Math.sin(x/W*Math.PI*2+i)*2);cg.stroke();}
      speckle(hg,W,H,r,1400,.03,1);
    }),
  };
  return atticCache;
}

// 窗内的光：每户一张。暖光混房间色，两侧纱帘，顶上暗一点（像窗帘杆的阴影），底部是室内地面反光。
// UV 由 exterior.js 归一化到每扇窗 0..1。
export function windowTexture(roomColor, wallColor, seed = 1) {
  const W = 128, H = 256, c = canvas(W, H), g = c.getContext('2d'), r = rng(seed);
  const warm = new T.Color('#f6c88e'), base = new T.Color(wallColor).lerp(warm, 0.45).lerp(new T.Color(roomColor), 0.3).multiplyScalar(0.78);
  const deep = base.clone().multiplyScalar(0.42);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#' + deep.getHexString()); bg.addColorStop(0.35, '#' + base.getHexString());
  bg.addColorStop(0.8, '#' + base.clone().multiplyScalar(0.85).getHexString()); bg.addColorStop(1, '#' + deep.getHexString());
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // 房间深处的一盏灯
  const lx = W * (0.3 + r() * 0.4), lamp = g.createRadialGradient(lx, H * 0.38, 2, lx, H * 0.38, W * 0.7);
  lamp.addColorStop(0, 'rgba(255,240,205,.75)'); lamp.addColorStop(1, 'rgba(255,240,205,0)');
  g.fillStyle = lamp; g.fillRect(0, 0, W, H);
  // 纱帘：两侧褶皱
  for (const side of [0, 1]) {
    const cw = W * (0.2 + r() * 0.08), x0 = side ? W - cw : 0;
    for (let x = 0; x < cw; x += 3) {
      const a = 0.42 + 0.22 * Math.sin((x / cw) * Math.PI * 5 + r());
      g.fillStyle = `rgba(246,236,218,${a * 0.8})`; g.fillRect(x0 + x, 0, 3, H);
    }
  }
  g.fillStyle = 'rgba(40,30,20,.35)'; g.fillRect(0, 0, W, 6);
  return { map: (() => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })() };
}

// ——— 街景贴图 ———
// 颜色图除遮阳篷、海报、树皮外都是灰度，乘材质底色；尺寸单位米（盒投影 UV）。
const wrapRect = (g, x, y, w, h, W, H) => { for (const dx of [0, -W, W]) for (const dy of [0, -H, H]) g.fillRect(x + dx, y + dy, w, h); };

// 车道：巴黎小方石（pavés）一排排错缝，每块微鼓，灰缝深
function setts(cg, hg, W, H, r) {
  const rows = 16, rh = H / rows, ppm = W / 2.4;
  cg.fillStyle = gray(120); cg.fillRect(0, 0, W, H); hg.fillStyle = gray(0); hg.fillRect(0, 0, W, H);
  for (let i = 0; i < rows; i++) {
    let x = -r() * ppm * 0.2;
    while (x < W) {
      const w = (0.17 + r() * 0.09) * ppm, y = i * rh, v = 205 + Math.floor(r() * 50), j = 2.5;
      cg.fillStyle = gray(v); wrapRect(cg, x + j, y + j, w - 2 * j, rh - 2 * j, W, H);
      // 微鼓：中心高、边缘低
      const cx = x + w / 2, cy = y + rh / 2, gr = hg.createRadialGradient(cx, cy, 1, cx, cy, Math.max(w, rh) * 0.62);
      gr.addColorStop(0, gray(255)); gr.addColorStop(1, gray(90));
      hg.fillStyle = gr; wrapRect(hg, x + j, y + j, w - 2 * j, rh - 2 * j, W, H);
      x += w;
    }
  }
  speckle(cg, W, H, r, 5000, 0.08, 2.5); speckle(hg, W, H, r, 2500, 0.15, 2);
  // 车辙：两道很淡的磨亮带
  for (const u of [0.3, 0.7]) { const gr = cg.createLinearGradient(0, 0, W, 0); gr.addColorStop(Math.max(0, u - 0.08), gray(255, 0)); gr.addColorStop(u, gray(255, 0.06)); gr.addColorStop(Math.min(1, u + 0.08), gray(255, 0)); cg.fillStyle = gr; cg.fillRect(0, 0, W, H); }
}
// 人行道：浅色石板 1.2 × 0.8m 错缝，接缝细
function flags(cg, hg, W, H, r) {
  const rows = 3, rh = H / rows, sw = W / 2;
  for (let i = 0; i < rows; i++) for (let j = -1; j <= 2; j++) {
    const x = j * sw + (i % 2) * sw / 2, y = i * rh, v = 240 + Math.floor(r() * 15);
    cg.fillStyle = gray(v); wrapRect(cg, x, y, sw, rh, W, H);
    cg.fillStyle = gray(150, 0.5); wrapRect(cg, x, y, 2, rh, W, H); wrapRect(cg, x, y, sw, 2, W, H);
    hg.fillStyle = gray(0); wrapRect(hg, x, y, 2, rh, W, H); wrapRect(hg, x, y, sw, 2, W, H);
  }
  speckle(cg, W, H, r, 3000, 0.05, 2); speckle(hg, W, H, r, 1500, 0.12, 2);
  // 几块水渍/旧补丁
  for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * H, s = 30 + r() * 80, gr = cg.createRadialGradient(x, y, 1, x, y, s); gr.addColorStop(0, gray(110, 0.07)); gr.addColorStop(1, gray(110, 0)); cg.fillStyle = gr; cg.fillRect(x - s, y - s, s * 2, s * 2); }
}
// 遮阳篷：牛血红 / 米白宽条纹，沿 u 方向排布（条纹顺坡而下）
function awningTex() {
  const W = 512, H = 128, c = canvas(W, H), g = c.getContext('2d'), n = 14;
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#efe5d3' : '#7c2c2a'; g.fillRect(i * W / n, 0, W / n + 1, H); }
  const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(0,0,0,.12)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.08)');
  g.fillStyle = sh; g.fillRect(0, 0, W, H);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 海报：报亭与莫里斯柱一圈排开的演出/展览海报（只做色块与大字，不写具体名字）
function posterTex(W, H, seed, cols) {
  const c = canvas(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = '#e8dcc3'; g.fillRect(0, 0, W, H);
  const pal = ['#2e4a5f', '#b4553a', '#d8a63c', '#3f5a43', '#7c2c2a', '#efe4cf', '#1f2a33', '#c98d6a'];
  const words = ['THÉÂTRE', 'CONCERT', 'EXPOSITION', 'CINÉMA', 'OPÉRA', 'DANSE', 'JAZZ', 'SALON'];
  const pw = W / cols, m = pw * 0.05;
  for (let i = 0; i < cols; i++) {
    const x = i * pw + m, w = pw - 2 * m, y = H * 0.06, h = H * 0.88, bg = pal[Math.floor(r() * pal.length)];
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    const fg = bg === '#efe4cf' ? '#1f2a33' : '#f3ead7';
    // 一个主图形：圆、半圆或斜条
    g.fillStyle = pal[Math.floor(r() * pal.length)]; const k = r();
    if (k < 0.4) { g.beginPath(); g.arc(x + w * (0.35 + r() * 0.3), y + h * 0.36, w * 0.28, 0, Math.PI * 2); g.fill(); }
    else if (k < 0.7) { g.beginPath(); g.arc(x + w / 2, y + h * 0.55, w * 0.4, Math.PI, 0); g.fill(); }
    else { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x + w / 2, y + h * 0.4); g.rotate(-0.5); g.fillRect(-w, -h * 0.07, w * 2, h * 0.14); g.restore(); }
    g.fillStyle = fg; g.textAlign = 'center';
    const word = words[Math.floor(r() * words.length)], fs = Math.min(w / (word.length * 0.62), h * 0.12);
    g.font = `bold ${fs}px Georgia, serif`; g.fillText(word, x + w / 2, y + h * 0.78);
    g.globalAlpha = 0.7; for (let l = 0; l < 2; l++) g.fillRect(x + w * 0.2, y + h * (0.85 + l * 0.04), w * 0.6, Math.max(1, h * 0.012)); g.globalAlpha = 1;
  }
  speckle(g, W, H, r, 900, 0.05, 2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

let streetCache = null;
export function streetTextures() {
  if (streetCache) return streetCache;
  streetCache = {
    pave: make(1024, 1024, [2.4, 2.4], 101, 2.6, setts),
    flag: make(512, 512, [2.4, 2.4], 113, 1.6, flags),
    // 路缘花岗岩：黑白芝麻点
    granite: make(256, 256, [0.8, 0.8], 127, 1.2, (cg, hg, W, H, r) => { speckle(cg, W, H, r, 2600, 0.22, 2); speckle(hg, W, H, r, 1200, 0.2, 1.5); }),
    // 梧桐树皮：浅橄榄、灰褐与奶白斑块（迷彩状剥落）
    bark: (() => {
      const W = 256, H = 256, col = canvas(W, H), hei = canvas(W, H), cg = col.getContext('2d'), hg = hei.getContext('2d'), r = rng(131);
      cg.fillStyle = '#9c9479'; cg.fillRect(0, 0, W, H); hg.fillStyle = gray(128); hg.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) {
        const x = r() * W, y = r() * H, rx = 8 + r() * 26, ry = 6 + r() * 18, c = ['#c9c2a6', '#7b7560', '#b3ad8c', '#d8d1b8', '#86806a'][Math.floor(r() * 5)];
        for (const dx of [0, -W, W]) for (const dy of [0, -H, H]) {
          cg.fillStyle = c; cg.beginPath(); cg.ellipse(x + dx, y + dy, rx, ry, r() * 3, 0, Math.PI * 2); cg.fill();
          hg.fillStyle = gray(c === '#d8d1b8' || c === '#c9c2a6' ? 200 : 110); hg.beginPath(); hg.ellipse(x + dx, y + dy, rx, ry, 0, 0, Math.PI * 2); hg.fill();
        }
      }
      speckle(cg, W, H, r, 600, 0.06, 2);
      return { map: tex(col, [1.2, 1.2], true), normalMap: tex(normalFrom(hei, 1.5), [1.2, 1.2], false) };
    })(),
    awning: awningTex(),
    poster: posterTex(1024, 256, 141, 6),     // 报亭：一圈 6.9m × 1.8m
    poster2: posterTex(512, 330, 151, 3),     // 莫里斯柱：一圈 3.9m × 2.5m
  };
  return streetCache;
}

// ——— 办公桌世界 ———
// 贴图按顶视图画，几何用归一化平面 UV（desk.js 的 planarUV），一张贴图铺满整件，不平铺。
let deskCache = null;
export function deskTextures() {
  if (deskCache) return deskCache;
  deskCache = {
    // 浅橡木三聚氰胺贴面：纹理沿桌长方向（x），直纹为主，偶尔一道山纹；灰度调制，乘材质底色
    top: make(2048, 1024, [1, 1], 211, 0.7, (cg, hg, W, H, r) => {
      hg.fillStyle = gray(128); hg.fillRect(0, 0, W, H);
      for (let i = 0; i < 420; i++) {
        const y0 = r() * H, amp = 2 + r() * 7, f = (0.6 + r() * 2.2) / W * Math.PI * 2, ph = r() * 6.3, v = 200 + Math.floor(r() * 40), a = 0.08 + r() * 0.2, lw = 0.6 + r() * 2.4;
        cg.strokeStyle = gray(v, a); cg.lineWidth = lw; hg.strokeStyle = gray(90, a * 1.4); hg.lineWidth = lw;
        for (const g of [cg, hg]) { g.beginPath(); for (let x = -8; x <= W + 8; x += 8) { const y = y0 + amp * Math.sin(x * f + ph) + (r() - .5) * 0.6; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
      }
      // 山纹：几组嵌套的尖拱
      for (let k = 0; k < 5; k++) {
        const cx = r() * W, cy = r() * H, len = 180 + r() * 260;
        for (let j = 0; j < 9; j++) {
          const s = 1 + j * 0.16; cg.strokeStyle = gray(190 + j * 5, 0.16); cg.lineWidth = 1.4;
          cg.beginPath(); cg.moveTo(cx - len * s, cy - 14 * s); cg.quadraticCurveTo(cx + len * 0.2, cy, cx - len * s, cy + 14 * s); cg.stroke();
        }
      }
      // 导管孔：细短横线
      for (let i = 0; i < 9000; i++) { cg.fillStyle = gray(150 + Math.floor(r() * 60), 0.18); cg.fillRect(r() * W, r() * H, 3 + r() * 9, 1); }
      // 板块间整体明暗的极轻起伏
      for (let i = 0; i < 6; i++) { const gr = cg.createLinearGradient(0, r() * H, 0, r() * H); gr.addColorStop(0, gray(255, 0)); gr.addColorStop(.5, gray(230, .12)); gr.addColorStop(1, gray(255, 0)); cg.fillStyle = gr; cg.fillRect(0, 0, W, H); }
    }),
    // 鼠标垫：炭灰细纹布面 + 一圈锁边（略亮、带斜向针脚）；颜色直接画在贴图里
    pad: make(1024, 860, [1, 1], 223, 1.1, (cg, hg, W, H, r) => {
      cg.fillStyle = '#2b2d30'; cg.fillRect(0, 0, W, H); hg.fillStyle = gray(128); hg.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 2) { cg.fillStyle = `rgba(255,255,255,${0.012 + r() * 0.02})`; cg.fillRect(0, y, W, 1); }
      for (let x = 0; x < W; x += 2) { cg.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.03})`; cg.fillRect(x, 0, 1, H); }
      speckle(cg, W, H, r, 2500, 0.05, 2);
      const b = 16, rr = 58;     // 锁边宽约 3 mm；圆角与几何同比例
      const rect = (g, i) => { g.beginPath(); g.roundRect(i, i, W - i * 2, H - i * 2, Math.max(4, rr - i)); };
      cg.lineWidth = b; cg.strokeStyle = '#3b3e42'; rect(cg, b / 2); cg.stroke();
      hg.lineWidth = b; hg.strokeStyle = gray(200); rect(hg, b / 2); hg.stroke();
      cg.setLineDash([3, 4]); cg.lineWidth = b * 0.7; cg.strokeStyle = 'rgba(255,255,255,.08)'; rect(cg, b / 2); cg.stroke(); cg.setLineDash([]);
      cg.lineWidth = 2; cg.strokeStyle = 'rgba(0,0,0,.45)'; rect(cg, b + 1); cg.stroke();
    }),
    mouse: mouseTex(),
  };
  return deskCache;
}
// 鼠标顶视图（上 = 前端）：左右键中缝、按键与掌托的分缝、滚轮槽
function mouseTex() {
  const W = 512, H = 950, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  // 掌托比按键略暗一点点（不同件的塑料）
  g.fillStyle = 'rgba(0,0,0,.035)'; g.fillRect(0, H * .53, W, H);
  g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H * .17); g.moveTo(W / 2, H * .38); g.lineTo(W / 2, H * .53); g.stroke();
  g.beginPath(); g.moveTo(-10, H * .6); g.quadraticCurveTo(W / 2, H * .47, W + 10, H * .6); g.stroke();
  // 分缝下沿一道细高光：缝是凹进去的
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-10, H * .6 + 6); g.quadraticCurveTo(W / 2, H * .47 + 6, W + 10, H * .6 + 6); g.stroke();
  g.fillStyle = '#2a2b2d'; g.beginPath(); g.roundRect(W / 2 - 38, H * .17, 76, H * .21, 34); g.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
