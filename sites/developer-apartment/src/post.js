// 渲染管线：场景只渲染一次到离屏缓冲（颜色 + 深度），再经一道全屏着色器输出。
//   1. 移轴：微缩视角下按屏幕高度做景深模糊，走进房间后淡出
//   2. 画风覆写线：由深度重建每个像素的世界高度，线以下换成另一种画风（漫画速写；ASCII / 像素保留给 hash 调试）
//   3. 色调映射与色彩空间：直接调用 three 内置的 toneMapping / linearToOutputTexel，
//      与直接渲染到屏幕的结果一致
import * as T from 'three';

const vert = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const frag = /* glsl */`
uniform sampler2D tScene, tDepth, tGlyphs;
uniform vec2 uRes;
uniform float uTilt, uFocus, uBand, uDpr;
uniform mat4 uProjInv, uCamWorld;
uniform float uFocusDist;
uniform float uStyle;      // 0 关闭  1 ASCII  2 像素  3 漫画速写
uniform vec3 uInk, uPaper;
uniform float uLineY;      // 世界高度，线以下被覆写
uniform float uGlyphCount, uLumCount;   // 图集：亮度阶 + 4 个边缘笔画 + 乱码
uniform vec3 uAsciiBg, uAsciiFg, uLineColor;
uniform vec3 uPal[16];
// 201「字符构筑」：只把 201 房间盒子里的像素字符化（世界坐标遮罩），其余楼体照常
uniform float uR;          // 0 关 1 开
uniform float uRCell;      // 字符格边长（物理像素）
uniform float uRMode;      // 0 清晰版（磷光 + 描边，字符只在扫描带） 1 全字符版
uniform float uRLine;      // 编译线（房间局部高度）：线以下已编译
uniform float uRGlow;      // 编译后的亮度
uniform float uTime;
uniform vec3 uROrigin, uRMin, uRMax;
// 401「像素关卡」：只把 401 房间盒子里的像素画成像素画（独立一组 uniform，不碰 201）
uniform float uP, uPCell;
uniform vec3 uPOrigin, uPMin, uPMax;
uniform vec3 uPPal[20];
varying vec2 vUv;

vec3 toOutput(vec3 c){
#ifdef TONE_MAPPING
  c = toneMapping(c);
#endif
  return linearToOutputTexel(vec4(c, 1.0)).rgb;
}
vec3 worldAt(vec2 uv){
  float d = texture2D(tDepth, uv).r;
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  v /= v.w;
  // 背景没有几何：取沿视线、与对焦点同距离的点，使覆写线也能扫过天空/纸面
  if (d >= 0.99999) v.xyz = normalize(v.xyz) * uFocusDist;
  return (uCamWorld * vec4(v.xyz, 1.0)).xyz;
}
vec3 tilt(vec2 uv){
  vec3 col = texture2D(tScene, uv).rgb;
  float r = smoothstep(uBand, uBand + 0.3, abs(uv.y - uFocus)) * uTilt * 7.0 * uDpr;
  if (r < 0.35) return col;
  vec3 acc = col; float w = 1.0;
  for (int i = 1; i < 24; i++) {
    float fi = float(i);
    float a = fi * 2.39996, rr = r * sqrt(fi / 24.0);
    acc += texture2D(tScene, uv + vec2(cos(a), sin(a)) * rr / uRes).rgb; w += 1.0;
  }
  return acc / w;
}
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 ascii(vec2 frag){
  float cs = floor(9.0 * uDpr);
  vec2 cell = floor(frag / cs);
  vec3 src = toOutput(texture2D(tScene, (cell + 0.5) * cs / uRes).rgb);
  float l = clamp(luma(src) * 1.15, 0.0, 0.999);
  float g = floor(l * uLumCount);
  vec2 local = fract(frag / cs);
  float m = texture2D(tGlyphs, vec2((g + local.x) / uGlyphCount, local.y)).r;
  vec3 fg = mix(uAsciiFg * 0.55, uAsciiFg, l);
  return mix(uAsciiBg, fg, m);
}

// ——— 201 ———
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float glyph(float g, vec2 local){
  return texture2D(tGlyphs, vec2((g + clamp(local.x, 0.04, 0.96)) / uGlyphCount, local.y)).r;
}
vec3 viewPos(vec2 uv){
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).r * 2.0 - 1.0, 1.0);
  return v.xyz / v.w;
}
float cellLuma(vec2 c, float cs){ return luma(toOutput(texture2D(tScene, (c + 0.5) * cs / uRes).rgb)); }
// 世界坐标遮罩：点是否在 201 里（lp = 房间局部坐标）
bool in201(vec2 uv, out vec3 lp){
  lp = vec3(0.0);
  if (texture2D(tDepth, uv).r >= 0.99999) return false;
  lp = worldAt(uv) - uROrigin;
  return !(any(lessThan(lp, uRMin)) || any(greaterThan(lp, uRMax)));
}
// 逐像素法线（世界空间）：取两侧里离中心更近的一侧做差分，轮廓处不会被背景拉歪
vec3 normalAt(vec2 uv, vec2 st){
  vec3 c = viewPos(uv), l = viewPos(uv - vec2(st.x, 0.0)), r = viewPos(uv + vec2(st.x, 0.0));
  vec3 d = viewPos(uv - vec2(0.0, st.y)), u = viewPos(uv + vec2(0.0, st.y));
  vec3 ex = abs(r.z - c.z) < abs(c.z - l.z) ? r - c : c - l;
  vec3 ey = abs(u.z - c.z) < abs(c.z - d.z) ? u - c : c - d;
  return normalize(mat3(uCamWorld) * normalize(cross(ex, ey)));
}
const vec3 KEY = vec3(0.343, 0.784, 0.49);   // 主光：右上前方
// 外壳：楼面、天花、三面墙（家具以外的一切）
float shellOf(vec3 lp){
  return max(max(step(lp.y, 0.06), step(uRMax.y - 0.12, lp.y)),
             max(step(lp.x, uRMin.x + 0.26), max(step(lp.z, uRMin.z + 0.26), step(uRMax.x - 0.26, lp.x))));
}
// 返回 vec4(颜色, 是否处理)
vec4 room201(vec2 frag){
  // 遮罩逐像素判断：房间轮廓、墙顶、楼板前沿都是干净的直线，字格不会溢出到纸面
  vec2 puv = frag / uRes;
  vec3 plp;
  if (!in201(puv, plp)) return vec4(0.0);
  // 屏幕（alpha=0）保持清晰：代码要能读
  vec4 pix = texture2D(tScene, puv);
  if (pix.a < 0.5) return vec4(0.0);

  float cs = max(floor(uRCell), 3.0);
  vec2 cell = floor(frag / cs), cuv = (cell + 0.5) * cs / uRes, local = fract(frag / cs);
  vec3 BG = vec3(0.022, 0.07, 0.048);
  vec3 HOT = vec3(0.80, 1.0, 0.88);
  float compiled = step(plp.y, uRLine);
  // 底色逐像素取场景本身的明暗（压暗、染绿）：墙、地、桌面是连续的面，不会碎成一格一格的马赛克
  vec3 pc = toOutput(pix.rgb);
  float pl = luma(pc);
  vec3 tint = mix(vec3(pl), pc, 0.35) * vec3(0.55, 1.0, 0.75);
  // 再按朝向分面：楼面最亮、后墙次之、侧墙最暗——房间是开口的盒子，不能所有面一个灰度
  float pshade = max(dot(normalAt(puv, 1.0 / uRes), KEY), 0.0);
  // 外壳的底就是场景本身（单色绿）：地砖线、标语、墙面点阵都透得出来，不再被逐格字符盖住
  float pshell = shellOf(plp);
  vec3 base = (BG * (0.55 + 1.5 * pshade) + tint * mix(mix(0.34, 0.16, compiled), 0.42, pshell)) * mix(0.75, mix(1.0, uRGlow, 0.5), compiled);
  // 字格中心落在房间外（轮廓上的半格）：只铺底色，不画半个字
  vec3 lp;
  if (!in201(cuv, lp) || texture2D(tScene, cuv).a < 0.5) return vec4(base, 1.0);

  // 颜色：格内 2×2 采样，镜头移动时不闪
  vec3 src = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(mod(float(i), 2.0), floor(float(i) / 2.0)) * 0.5 + 0.25;
    src += texture2D(tScene, (cell + o) * cs / uRes).rgb;
  }
  src = toOutput(src * 0.25);
  float l = luma(src);
  // 边缘：深度断层（含折角）为主，亮度只取很强的反差
  float lL = cellLuma(cell - vec2(1, 0), cs), lR = cellLuma(cell + vec2(1, 0), cs);
  float lD = cellLuma(cell - vec2(0, 1), cs), lU = cellLuma(cell + vec2(0, 1), cs);
  vec2 gL = vec2(lR - lL, lU - lD);
  vec3 vC = viewPos(cuv);
  vec3 vL = viewPos((cell + vec2(-0.5, 0.5)) * cs / uRes), vR = viewPos((cell + vec2(1.5, 0.5)) * cs / uRes);
  vec3 vD = viewPos((cell + vec2(0.5, -0.5)) * cs / uRes), vU = viewPos((cell + vec2(0.5, 1.5)) * cs / uRes);
  float wC = -1.0 / vC.z, wL = -1.0 / vL.z, wR = -1.0 / vR.z, wD = -1.0 / vD.z, wU = -1.0 / vU.z;
  float dx = abs(wL + wR - 2.0 * wC) / wC, dy = abs(wD + wU - 2.0 * wC) / wC;   // 1/视距在平面上线性：二阶差分只在断层/折角处大
  vec3 ex = abs(vR.z - vC.z) < abs(vC.z - vL.z) ? vR - vC : vC - vL;
  vec3 ey = abs(vU.z - vC.z) < abs(vC.z - vD.z) ? vU - vC : vC - vD;
  vec3 n = normalize(mat3(uCamWorld) * normalize(cross(ex, ey)));
  // 主光从右上前方来：看得见的楼面、后墙、左墙、右墙各落在不同的明暗上（不会有整面纯黑）
  float shade = 0.42 + 0.58 * max(dot(n, KEY), 0.0);
  float lumEdge = length(gL), depEdge = max(dx, dy);
  float shell = shellOf(lp);
  // 外壳只认几何折角（墙角、踢脚），亮度反差（地砖线、贴纸）留给底色去表现
  bool edge = depEdge > 0.06 || (shell < 0.5 && lumEdge > 0.4);
  float eg;
  if (lumEdge > 0.06) {
    vec2 gn = normalize(gL);
    float a = abs(gn.x), b = abs(gn.y);
    eg = a > 0.92 ? 0.0 : b > 0.92 ? 1.0 : (gn.x * gn.y > 0.0 ? 3.0 : 2.0);   // 竖 横 撇 捺
  } else eg = dx > dy ? 0.0 : 1.0;
  eg += uLumCount;

  float scrN = uGlyphCount - uLumCount - 4.0;
  float tick = floor(uTime * 7.0);
  float sparse = step(0.5, mod(cell.x, 2.0)) * step(0.5, mod(cell.y, 2.0));   // 外壳隔行隔列一个点
  // 外壳：疏字（. : -），家具：满字阶（= + * # % @）。"疏 vs 密"把家具从房间里托出来
  float lv = shell > 0.5
    ? clamp(0.12 + 0.30 * pow(l, 0.6) * shade + 0.08 * shade, 0.0, 0.36)
    : clamp(0.42 + 0.95 * pow(l, 0.6) * shade, 0.0, 0.999);
  vec3 col;
  if (compiled > 0.5) {
    // 已编译：实心字符
    float lg = clamp(lv * mix(1.0, uRGlow, 0.6), 0.0, 0.999);
    float g = edge ? eg : shell > 0.5 ? (sparse > 0.5 ? 1.0 : 0.0) : floor(lg * uLumCount);
    if (hash(cell + tick * 0.37) > 0.9993) g = uLumCount + 4.0 + floor(hash(cell + tick) * scrN);   // 极少量余震 glitch
    vec3 fg = shell > 0.5 ? mix(vec3(0.16, 0.48, 0.30), vec3(0.42, 0.86, 0.58), shade)
                          : mix(vec3(0.42, 0.90, 0.58), vec3(0.92, 1.0, 0.94), lg);
    if (edge) fg = shell > 0.5 ? vec3(0.40, 0.85, 0.56) : vec3(0.80, 1.0, 0.86);
    // 暖色（台灯、木色、机柜米色）保留成琥珀
    float warm = smoothstep(0.03, 0.12, src.r - src.g) * smoothstep(0.2, 0.45, src.r);
    fg = mix(fg, vec3(1.0, 0.80, 0.46) * (0.6 + lg * 0.5), warm * (1.0 - shell));
    fg *= mix(1.0, 1.4, clamp(uRGlow - 1.0, 0.0, 1.0));
    col = mix(base, fg, glyph(g, local));
  } else {
    // 未编译：清楚的线框 + 外壳上的淡点阵 + 很少的乱码
    float m; vec3 fg = vec3(0.26, 0.72, 0.46);
    if (edge) m = glyph(eg, local) * (shell > 0.5 ? 0.75 : 1.0);
    else {
      m = shell > 0.5 ? glyph(1.0, local) * 0.4 * sparse : glyph(2.0, local) * 0.5;
      if (hash(cell + tick) > 0.996) { m = glyph(uLumCount + 4.0 + floor(hash(cell * 1.7 + tick) * scrN), local); fg *= 1.25; }
    }
    col = mix(base, fg, m);
  }
  // 扫描带：线附近每帧换字的亮带，线本身一道亮边
  float dl = plp.y - uRLine;
  float band = (1.0 - smoothstep(0.0, 0.32, abs(dl))) * step(-0.32, dl);
  if (band > 0.0) {
    float g = uLumCount + 4.0 + floor(hash(cell + floor(uTime * 30.0)) * scrN);
    col = mix(col, mix(base * 1.5, HOT, glyph(g, local)), band);
    col += HOT * 0.35 * smoothstep(0.06, 0.0, abs(dl));
  }
  return vec4(col, 1.0);
}
// 逐像素描边强度：深度断层 / 折角（1/视距二阶差分）+ 法线突变
float edgeAt(vec2 uv, float st){
  vec2 px = vec2(st) / uRes;
  vec3 vC = viewPos(uv), vL = viewPos(uv - vec2(px.x, 0.0)), vR = viewPos(uv + vec2(px.x, 0.0));
  vec3 vD = viewPos(uv - vec2(0.0, px.y)), vU = viewPos(uv + vec2(0.0, px.y));
  float wC = -1.0 / vC.z;
  float dx = abs(-1.0 / vL.z - 1.0 / vR.z + 2.0 / vC.z) / wC;
  float dy = abs(-1.0 / vD.z - 1.0 / vU.z + 2.0 / vC.z) / wC;
  return smoothstep(0.004, 0.012, max(dx, dy));
}
vec4 room201clear(vec2 frag){
  vec2 puv = frag / uRes;
  vec3 plp;
  if (!in201(puv, plp)) return vec4(0.0);
  vec4 pix = texture2D(tScene, puv);
  if (pix.a < 0.5) return vec4(0.0);
  float compiled = step(plp.y, uRLine);
  vec3 BG = vec3(0.020, 0.062, 0.044);
  vec3 MINT = vec3(0.62, 1.0, 0.76);
  vec3 HOT = vec3(0.85, 1.0, 0.90);
  vec3 pc = toOutput(pix.rgb);
  float l = luma(pc);
  float shell = shellOf(plp);
  float shade = 0.45 + 0.55 * max(dot(normalAt(puv, vec2(uDpr) / uRes), KEY), 0.0);
  float e = edgeAt(puv, uDpr);
  // 已编译：场景本身的明暗映射到磷光绿（保留 35% 原色，家具材质还认得出来），暖色留琥珀
  vec3 mono = mix(BG, MINT, clamp(pow(l, 0.85) * mix(1.15, 0.75, shell) * shade, 0.0, 1.0));
  vec3 lit = mix(mono, pc * vec3(0.8, 1.0, 0.9), mix(0.35, 0.18, shell));
  float warm = smoothstep(0.03, 0.12, pc.r - pc.g) * smoothstep(0.2, 0.45, pc.r) * (1.0 - shell);
  lit = mix(lit, mix(pc, vec3(1.0, 0.80, 0.46), 0.45), warm * 0.8);
  lit *= mix(1.0, uRGlow, 0.5);
  vec3 done = mix(lit, mix(MINT, HOT, 1.0 - shell), e * mix(0.9, 0.55, shell));
  // 未编译：线框蓝图——面压暗，只剩描边
  vec3 wire = mix(BG * (0.7 + 0.8 * shade) + pc * 0.10, vec3(0.30, 0.78, 0.50), e * mix(0.95, 0.6, shell));
  vec3 col = mix(wire, done, compiled);
  // 扫描带：只有这里出现字符，滚动换字，像代码一行行编译过去
  float dl = plp.y - uRLine;
  float band = (1.0 - smoothstep(0.0, 0.28, abs(dl))) * step(-0.28, dl);
  if (band > 0.0) {
    float cs = max(floor(uRCell), 3.0);
    vec2 cell = floor(frag / cs), local = fract(frag / cs);
    float scrN = uGlyphCount - uLumCount - 4.0;
    float g = uLumCount + 4.0 + floor(hash(cell + floor(uTime * 24.0)) * scrN);
    col = mix(col, mix(col * 1.3, HOT, glyph(g, local)), band * 0.9);
  }
  col += HOT * 0.45 * smoothstep(0.05, 0.0, abs(dl));
  return vec4(col, 1.0);
}
float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
vec3 pixel(vec2 frag){
  float cs = floor(6.0 * uDpr);
  vec2 cell = floor(frag / cs);
  vec3 src = toOutput(texture2D(tScene, (cell + 0.5) * cs / uRes).rgb);
  // 收进 16 色调色板（PICO-8）：纸色、阴影、木色都能落到相近的色上，不会整体偏色
  // 取最近的两色，按 4×4 Bayer 有序抖动在两者之间取舍：中间色靠网点混出来，而不是硬吸到一个色
  vec3 c1 = uPal[0], c2 = uPal[0]; float d1 = 1e9, d2 = 1e9;
  for (int i = 0; i < 16; i++) {
    vec3 d = src - uPal[i];
    float rm = (src.r + uPal[i].r) * 0.5;
    float dist = (2.0 + rm) * d.r * d.r + 4.0 * d.g * d.g + (3.0 - rm) * d.b * d.b;
    if (dist < d1) { d2 = d1; c2 = c1; d1 = dist; c1 = uPal[i]; }
    else if (dist < d2) { d2 = dist; c2 = uPal[i]; }
  }
  float k = sqrt(d1) / max(sqrt(d1) + sqrt(d2), 1e-5);   // 0 = 正好落在最近色上，0.5 = 两色中间
  // 只在真正夹在两色之间时抖动（k>0.32），否则整块平涂——网点只出现在过渡带，背景保持干净
  src = bayer4(cell) < smoothstep(0.32, 0.5, k) * 0.5 ? c2 : c1;
  vec2 local = fract(frag / cs);
  float edge = step(local.x, 1.0 / cs) + step(local.y, 1.0 / cs);
  return mix(src, src * 0.82, min(edge, 1.0));
}


// ——— 漫画速写 ———
// 墨线（深度断层 / 折角 + 强色差）+ 按明暗叠加的排线（斜 → 交叉 → 横向加密）+ 一层淡彩。
// 线条每 1/6 秒轻微抖一次（手绘动画的 "boil"），排线按笔触分段、深浅不一，像真的一笔笔画上去
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// 一组平行排线：ang 方向，间距 sp（物理像素），返回 0..1 的笔触覆盖
float hatch(vec2 f, float ang, float sp, float seed){
  vec2 d = vec2(cos(ang), sin(ang));
  float across = dot(f, vec2(-d.y, d.x)), along = dot(f, d);
  across += (vnoise(vec2(along * 0.018, seed)) - 0.5) * sp * 0.5;          // 线不是尺子画的：沿线缓慢弯
  float id = floor(across / sp);
  float dist = abs(fract(across / sp) - 0.5) * sp;
  float w = (0.35 + 0.3 * hash(vec2(id, seed))) * uDpr;                     // 每根线粗细不同
  float stroke = step(0.28, vnoise(vec2(along / (90.0 * uDpr) + hash(vec2(id, seed + 3.0)) * 9.0, id)));   // 笔触断开成段
  return (1.0 - smoothstep(w, w + uDpr, dist)) * stroke;
}
vec3 sketch(vec2 frag){
  float boil = floor(uTime * 6.0);
  vec2 wob = (vec2(vnoise(frag * 0.035 / uDpr + boil * 7.1), vnoise(frag * 0.035 / uDpr + 31.0 + boil * 3.7)) - 0.5) * 1.6 * uDpr;
  vec2 uv = (frag + wob) / uRes;
  vec4 px4 = texture2D(tScene, uv);
  vec3 pc = toOutput(px4.rgb);
  bool scr = px4.a < 0.5;   // 屏幕（alpha=0）：内容要看得清，只褪一点色、不排线
  bool sky = texture2D(tDepth, uv).r >= 0.99999;
  float l = luma(pc);
  // 明暗：主要看朝向（受光面留白、背光面排线），材质本身的深浅只占一部分——
  // 否则深色房间（501、801）会整间被交叉排线糊满
  float face = sky ? 1.0 : max(dot(normalAt(uv, vec2(uDpr) / uRes), KEY), 0.0);
  float tone = sky ? 1.0 : (0.48 + 0.52 * pow(l, 0.55)) * (0.62 + 0.38 * face);
  // 淡彩：把颜色提亮成粉彩再铺到纸上——深色房间也认得出自己的色调（501 紫、201 绿）
  float mx = max(max(pc.r, pc.g), pc.b);
  vec3 lifted = mix(vec3(1.0), pc / max(mx, 0.2) * 0.9, 0.85);
  vec3 wash = sky ? uPaper : mix(uPaper, lifted * mix(0.82, 1.0, pow(l, 0.5)), 0.38);
  // 排线：越暗叠越多层；细、淡，像铅笔不像网格
  float sp = 7.0 * uDpr;
  float h = hatch(frag, 0.785, sp, 1.0) * smoothstep(0.62, 0.52, tone) * 0.5
          + hatch(frag, -0.785, sp * 1.1, 2.0) * smoothstep(0.42, 0.34, tone) * 0.4
          + hatch(frag, 0.12, sp * 0.75, 4.0) * smoothstep(0.28, 0.2, tone) * 0.35;
  h = scr ? 0.0 : clamp(h, 0.0, 0.8);
  if (scr) wash = mix(pc, uPaper, 0.3);
  // 墨线：几何轮廓为主（粗），颜色边界为辅（细、淡）
  float e = sky ? 0.0 : max(edgeAt(uv, 1.4 * uDpr), edgeAt(uv, 0.7 * uDpr) * 0.8);
  vec2 px = vec2(uDpr) / uRes;
  float lx = luma(toOutput(texture2D(tScene, uv + vec2(px.x, 0.0)).rgb)) - luma(toOutput(texture2D(tScene, uv - vec2(px.x, 0.0)).rgb));
  float ly = luma(toOutput(texture2D(tScene, uv + vec2(0.0, px.y)).rgb)) - luma(toOutput(texture2D(tScene, uv - vec2(0.0, px.y)).rgb));
  e = max(e, smoothstep(0.10, 0.22, length(vec2(lx, ly))) * 0.6);
  e *= 0.75 + 0.25 * vnoise(frag * 0.06 / uDpr + boil);                    // 下笔轻重
  float grain = (hash(floor(frag / uDpr)) - 0.5) * 0.035;                    // 纸纹
  vec3 col = wash + grain;
  col = mix(col, uInk, h);
  col = mix(col, uInk, clamp(e, 0.0, 1.0) * 0.92);
  return col;
}

// ——— 401 ———
bool in401(vec2 uv){
  if (texture2D(tDepth, uv).r >= 0.99999) return false;
  vec3 lp = worldAt(uv) - uPOrigin;
  return !(any(lessThan(lp, uPMin)) || any(greaterThan(lp, uPMax)));
}
vec3 quant401(vec3 src, vec2 cell){
  src = clamp(mix(vec3(luma(src)), src, 1.25), 0.0, 1.0);    // 略提饱和：调色板是饱和的游戏色
  vec3 c1 = uPPal[0], c2 = uPPal[0]; float d1 = 1e9, d2 = 1e9;
  for (int i = 0; i < 20; i++) {
    vec3 d = src - uPPal[i];
    float rm = (src.r + uPPal[i].r) * 0.5;
    float dist = (2.0 + rm) * d.r * d.r + 4.0 * d.g * d.g + (3.0 - rm) * d.b * d.b;
    if (dist < d1) { d2 = d1; c2 = c1; d1 = dist; c1 = uPPal[i]; }
    else if (dist < d2) { d2 = dist; c2 = uPPal[i]; }
  }
  float k = sqrt(d1) / max(sqrt(d1) + sqrt(d2), 1e-5);
  return bayer4(cell) < smoothstep(0.44, 0.5, k) * 0.5 ? c2 : c1;   // 只在两色正中间才抖动：大面保持平涂
}
float depthAt(vec2 uv){ return texture2D(tDepth, uv).r >= 0.99999 ? 1e4 : -viewPos(uv).z; }
vec4 room401(vec2 frag){
  vec2 puv = frag / uRes;
  if (!in401(puv)) return vec4(0.0);
  float cs = max(floor(uPCell), 2.0);
  vec2 cell = floor(frag / cs), cuv = (cell + 0.5) * cs / uRes;
  // 格中心落在房间外（轮廓上的半格）：用本像素的颜色，轮廓保持干净
  if (!in401(cuv)) return vec4(quant401(toOutput(texture2D(tScene, puv).rgb), cell), 1.0);
  vec3 col = quant401(toOutput(texture2D(tScene, cuv).rgb), cell);
  // 描边：本格比邻格明显更近（1/视距的二阶差分排除斜面）→ 像素画的深色外轮廓
  float zC = depthAt(cuv);
  float zL = depthAt((cell + vec2(-0.5, 0.5)) * cs / uRes), zR = depthAt((cell + vec2(1.5, 0.5)) * cs / uRes);
  float zD = depthAt((cell + vec2(0.5, -0.5)) * cs / uRes), zU = depthAt((cell + vec2(0.5, 1.5)) * cs / uRes);
  float wC = 1.0 / zC;
  float dd = max(abs(1.0 / zL + 1.0 / zR - 2.0 * wC), abs(1.0 / zD + 1.0 / zU - 2.0 * wC)) / wC;
  float far = max(max(zL, zR), max(zD, zU));
  if (dd > 0.012 && far > zC * 1.012 + 0.02) col = mix(uPPal[0], col, 0.18);
  return vec4(col, 1.0);
}

void main(){
  vec3 col = toOutput(tilt(vUv));
  if (uP > 0.5) { vec4 r = room401(gl_FragCoord.xy); col = mix(col, r.rgb, r.a); }
  if (uR > 0.5) { vec4 r = uRMode > 0.5 ? room201(gl_FragCoord.xy) : room201clear(gl_FragCoord.xy); col = mix(col, r.rgb, r.a); }
  if (uStyle > 0.5) {
    vec3 p = worldAt(vUv);
    float below = step(p.y, uLineY);
    bool sk = uStyle > 2.5;
    vec3 styled = sk ? sketch(gl_FragCoord.xy) : uStyle < 1.5 ? ascii(gl_FragCoord.xy) : pixel(gl_FragCoord.xy);
    col = mix(col, styled, below);
    // 线本身：按屏幕导数保持 1.5px 宽，任何距离都清晰；速写时是一道略抖的铅笔线
    float fw = max(fwidth(p.y), 1e-4);
    float sd = (p.y - uLineY) / fw;
    if (sk) sd += (vnoise(vec2(gl_FragCoord.x * 0.03 / uDpr, floor(uTime * 6.0))) - 0.5) * 3.0 * uDpr;
    float ld = abs(sd);
    float lineMask = 1.0 - smoothstep(0.0, (sk ? 1.2 : 1.5) * uDpr, ld);
    col = mix(col, sk ? uInk : uLineColor, lineMask * 0.95);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

function glyphAtlas(chars) {
  const s = 32, c = document.createElement('canvas');
  c.width = s * chars.length; c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.font = `bold ${s * 0.9}px Menlo, Consolas, monospace`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  [...chars].forEach((ch, i) => g.fillText(ch, i * s + s / 2, s / 2 + 1));
  const t = new T.CanvasTexture(c);
  t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false;
  return t;
}
// 字形图集：亮度阶（暗→亮）| 4 个边缘笔画 | 乱码
export const GLYPHS = { lum: ' .:-=+*#%@', edge: '|-/\\', scramble: '01{}[]<>();=+*&$#!?/_xyzfn' };
GLYPHS.all = GLYPHS.lum + GLYPHS.edge + GLYPHS.scramble;

// 这些颜色在着色器里与已输出（sRGB）的像素混合，所以不做线性化
const srgb = (hex) => new T.Color().setHex(parseInt(hex.slice(1), 16), T.LinearSRGBColorSpace);
const PICO8 = ['000000', '1d2b53', '7e2553', '008751', 'ab5236', '5f574f', 'c2c3c7', 'fff1e8', 'ff004d', 'ffa300', 'ffec27', '00e436', '29adff', '83769c', 'ff77a8', 'ffccaa'];

export const STYLES = { none: 0, ascii: 1, pixel: 2, sketch: 3 };

export function createPost(renderer) {
  const size = renderer.getDrawingBufferSize(new T.Vector2());
  const depthTexture = new T.DepthTexture(size.x, size.y);
  const rt = new T.WebGLRenderTarget(size.x, size.y, { type: T.HalfFloatType, samples: 4, depthTexture });
  const chars = GLYPHS.all;
  const material = new T.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false,
    uniforms: {
      tScene: { value: rt.texture }, tDepth: { value: depthTexture }, tGlyphs: { value: glyphAtlas(chars) },
      uRes: { value: size.clone() }, uDpr: { value: renderer.getPixelRatio() },
      uTilt: { value: 0 }, uFocus: { value: 0.5 }, uBand: { value: 0.22 },
      uProjInv: { value: new T.Matrix4() }, uCamWorld: { value: new T.Matrix4() }, uFocusDist: { value: 50 },
      uStyle: { value: 0 }, uLineY: { value: 0 }, uGlyphCount: { value: chars.length }, uLumCount: { value: GLYPHS.lum.length },
      uR: { value: 0 }, uRCell: { value: 9 }, uRMode: { value: 0 }, uRLine: { value: -99 }, uRGlow: { value: 1 }, uTime: { value: 0 },
      uROrigin: { value: new T.Vector3() }, uRMin: { value: new T.Vector3() }, uRMax: { value: new T.Vector3() },
      uP: { value: 0 }, uPCell: { value: 3 }, uPOrigin: { value: new T.Vector3() }, uPMin: { value: new T.Vector3() }, uPMax: { value: new T.Vector3() },
      uPPal: { value: Array.from({ length: 20 }, () => new T.Vector3()) },
      uAsciiBg: { value: srgb('#0f2a20') }, uAsciiFg: { value: srgb('#9ff0ae') },
      uLineColor: { value: srgb('#f5e6b8') }, uInk: { value: srgb('#2a2f2c') }, uPaper: { value: srgb('#eeeae1') },
      uPal: { value: PICO8.map((h) => { const c = srgb('#' + h); return new T.Vector3(c.r, c.g, c.b); }) },
    },
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene2 = new T.Scene(); scene2.add(quad);
  const cam2 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = material.uniforms;
  return {
    uniforms: u,
    enabled: true,
    palette401(hexes) { hexes.forEach((h, i) => { const c = srgb(h); u.uPPal.value[i].set(c.r, c.g, c.b); }); },
    resize() {
      renderer.getDrawingBufferSize(size);
      rt.setSize(size.x, size.y);
      u.uRes.value.copy(size); u.uDpr.value = renderer.getPixelRatio();
    },
    render(scene, camera, focusDist) {
      if (!this.enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      u.uProjInv.value.copy(camera.projectionMatrixInverse);
      u.uCamWorld.value.copy(camera.matrixWorld);
      u.uFocusDist.value = focusDist;
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene2, cam2);
    },
  };
}

// 背景纸色要经过色调映射后仍等于设计稿的纸色：数值求 ACES 的逆，得到线性输入值
export function inverseToneMapped(hex, exposure) {
  const target = new T.Color(hex);                       // 线性工作空间
  const t = [target.r, target.g, target.b];
  const IN = [[0.59719, 0.07600, 0.02840], [0.35458, 0.90834, 0.13383], [0.04823, 0.01566, 0.83777]];
  const OUT = [[1.60475, -0.10208, -0.00327], [-0.53108, 1.10813, -0.07276], [-0.07367, -0.00605, 1.07602]];
  const mul = (m, v) => [0, 1, 2].map(i => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]); // GLSL 列主序
  const rrt = (v) => v.map(x => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081));
  const aces = (v) => mul(OUT, rrt(mul(IN, v.map(x => x * exposure / 0.6)))).map(x => Math.min(1, Math.max(0, x)));
  let x = [...t];
  for (let it = 0; it < 40; it++) {
    const f = aces(x), r = f.map((v, i) => v - t[i]);
    if (Math.hypot(...r) < 1e-6) break;
    const J = [0, 1, 2].map(j => { const h = 1e-4, xp = [...x]; xp[j] += h; const fp = aces(xp); return fp.map((v, i) => (v - f[i]) / h); });
    // J[j][i] = ∂f_i/∂x_j，解 3×3 线性方程 J^T dx = r（克拉默法则）
    const A = [[J[0][0], J[1][0], J[2][0]], [J[0][1], J[1][1], J[2][1]], [J[0][2], J[1][2], J[2][2]]];
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(A);
    if (!Number.isFinite(D) || Math.abs(D) < 1e-14) break;   // 极暗的颜色（夜空）落在 ACES 的平坦段：雅可比退化，停在当前解，不出 NaN
    const dx = [0, 1, 2].map(c => det(A.map((row, i) => row.map((v, j) => (j === c ? r[i] : v)))) / D);
    x = x.map((v, i) => Math.max(0, v - dx[i]));
  }
  return new T.Color(x[0], x[1], x[2]);
}
