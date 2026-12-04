/* ==================================================================
   4. Water Renderer — WebGL / GLSL with a real Canvas 2D fallback
   ------------------------------------------------------------------
   Coordinate contract (single source of truth):
     · notes / stars / touches  → CSS pixels, origin top-left
     · wave sources             → NORMALISED css space (0..1, y down)
     · shader                   → converts to css px, flips y for gl_FragCoord
     · 2d canvas                → ctx transform = DPR * renderScale (css px)
   ================================================================== */
const Water = {
  canvas: null, gl: null, ctx2d: null, mode: 'gl',
  prog: null, uni: {}, waves: [], waveData: null,
  cssW: 0, cssH: 0, grain: null,
  texture: null, textureReady: false, image: null,
  texAspect: 1448 / 1086,
  resonance: DEFAULT_RESONANCE,

  init(canvas) {
    this.canvas = canvas;
    const opts = { antialias: false, alpha: false, depth: false, stencil: false,
                   powerPreference: 'high-performance', preserveDrawingBuffer: false };
    let gl = null;
    try { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); }
    catch (e) { gl = null; }

    if (gl && this.initGL(gl)) {
      this.mode = 'gl';
      this.waveData = new Float32Array(WAVE_SLOTS * 4);
      this.loadTexture();
      return;
    }
    this.gl = null;

    // A canvas that already owns a GL context can never hand out a 2D one,
    // so the fallback swaps in a fresh canvas element.
    this.mode = '2d';
    const nc = document.createElement('canvas');
    nc.id = 'water';
    if (canvas.parentNode) {
      canvas.parentNode.insertBefore(nc, canvas);
      canvas.parentNode.removeChild(canvas);
    }
    this.canvas = nc;
    waterCanvas = nc;
    this.ctx2d = nc.getContext('2d');
    this.waveData = new Float32Array(WAVE_SLOTS * 4);
    this.loadTexture();
    console.warn('STARFALL: WebGL unavailable — using Canvas 2D water.');
  },

  loadTexture() {
    const img = new Image();
    img.onload = () => {
      this.image = img;
      this.texAspect = img.width / img.height;
      if (this.mode === 'gl' && this.gl) {
        const gl = this.gl;
        this.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      } catch (error) {
        gl.deleteTexture(this.texture);
        this.texture = null;
        this.textureReady = false;
        console.warn('STARFALL: water texture is not origin-clean; using procedural water.');
        return;
      }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        this.textureReady = true;
      } else {
        this.textureReady = true;
        this.buildBase2D();
      }
    };
    img.onerror = () => {
      this.textureReady = false;
      console.warn('STARFALL: water texture failed to load; using procedural water.');
    };
    img.src = WATER_TEXTURE_SRC;
  },

  compile(type, src) {
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('STARFALL shader error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  },

  initGL(gl) {
    this.gl = gl;
    const vs = `
      attribute vec2 a_pos;
      void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;
    const v = this.compile(gl.VERTEX_SHADER, vs);
    const f = this.compile(gl.FRAGMENT_SHADER, WATER_FRAG);
    if (!v || !f) return false;
    const p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn('STARFALL link error:', gl.getProgramInfoLog(p));
      return false;
    }
    this.prog = p;
    gl.useProgram(p);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['u_res', 'u_css', 'u_time', 'u_motion', 'u_playhead',
                     'u_energy', 'u_waveCount', 'u_waves', 'u_texture',
                     'u_hasTexture', 'u_texAspect', 'u_focus', 'u_resonance']) {
      this.uni[n] = gl.getUniformLocation(p, n);
    }
    gl.uniform1i(this.uni.u_waveCount, 0);
    gl.uniform1i(this.uni.u_texture, 0);
    gl.uniform1f(this.uni.u_hasTexture, 0);
    gl.uniform1f(this.uni.u_texAspect, this.texAspect);
    gl.uniform2f(this.uni.u_focus, 0.5, 0.52);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    return true;
  },

  // nx / ny: normalised css position (y down) · amp ~0.3..1.6 · t = seconds
  addWave(nx, ny, amp, t) {
    const density = clamp((this.waves.length - 1) / 14, 0, 1);
    const limited = amp * (1 - density * 0.28);
    this.waves.push({ x: nx, y: ny, amp: limited, t });
    if (this.waves.length > MAX_WAVES) this.waves.shift();
  },

  clearWaves() { this.waves.length = 0; },

  setResonance(value) {
    this.resonance = clamp(value, 0, 1);
  },

  waveLife() { return 3.2 + this.resonance * 2.8; },
  waveDecay() { return 1.35 - this.resonance * 0.73; },

  swellAt(px, py, t) {
    const ts = t * (REDUCED ? 0.35 : 1);
    return Math.sin(px * 0.0085 + ts * 0.26) * 1.5
         + Math.sin(py * 0.0115 - ts * 0.21) * 1.2
         + Math.sin((px * 0.75 + py * 0.65) * 0.016 + ts * 0.37) * 0.75;
  },

  chopAt(px, py, t) {
    const ts = t * (REDUCED ? 0.35 : 1);
    return Math.sin(px * 0.085 + Math.sin(py * 0.05 + ts * 0.5) * 1.8 + ts * 0.6) * 0.30
         + Math.sin(py * 0.105 + Math.sin(px * 0.045 - ts * 0.4) * 1.6 - ts * 0.5) * 0.26;
  },

  waveSlopeAt(nx, ny, t) {
    let gx = 0, gy = 0, height = 0;
    const w = this.cssW || innerWidth, h = this.cssH || innerHeight;
    const px = nx * w, py = ny * h;
    const density = clamp((this.waves.length - 1) / 14, 0, 1);
    const mm = (REDUCED ? 0.45 : 1) * (1 - density * 0.38);
    const life = this.waveLife();
    const decay = this.waveDecay();
    for (const wv of this.waves) {
      const age = t - wv.t;
      if (age < 0 || age > life) continue;
      const dx = px - wv.x * w, dy = py - wv.y * h;
      const d = Math.max(0.001, Math.hypot(dx, dy));
      const ring = d - age * 205;
      const spread = Math.exp(-ring * ring * 0.00040) * Math.exp(-age * decay);
      const amp = wv.amp * spread * mm;
      const p1 = ring * 0.070, p2 = ring * 0.140 + 1.3;
      const h1 = Math.sin(p1) * amp, h2 = Math.sin(p2) * amp * 0.42;
      const damp = -2 * ring * 0.00040;
      const dh = Math.cos(p1) * 0.070 * amp + h1 * damp
               + Math.cos(p2) * 0.140 * amp * 0.42 + h2 * damp;
      const dent = -wv.amp * 1.5 * Math.exp(-d * d * 0.00020)
                 * Math.exp(-Math.max(age, 0) * 5.0) * mm;
      const slope = dh + dent * (-2 * d * 0.00020);
      gx += dx / d * slope;
      gy += dy / d * slope;
      height += h1 + h2 + dent;
    }
    const soft = 1 / (1 + Math.hypot(gx, gy) * 0.18);
    return { x: gx * soft, y: gy * soft, h: height / (1 + Math.abs(height) * 0.22) };
  },

  waterSampleAt(nx, ny, t) {
    const wave = this.waveSlopeAt(nx, ny, t);
    const w = this.cssW || innerWidth, h = this.cssH || innerHeight;
    const px = nx * w, py = ny * h;
    const e = 2.0;
    const gx = (this.swellAt(px + e, py, t) - this.swellAt(px - e, py, t)) / (e * 2)
             + (this.chopAt(px + e, py, t) - this.chopAt(px - e, py, t)) / (e * 2);
    const gy = (this.swellAt(px, py + e, t) - this.swellAt(px, py - e, t)) / (e * 2)
             + (this.chopAt(px, py + e, t) - this.chopAt(px, py - e, t)) / (e * 2);
    return {
      x: wave.x + gx,
      y: wave.y + gy,
      h: wave.h + this.swellAt(px, py, t) + this.chopAt(px, py, t),
    };
  },

  photoWarpAt(nx, ny, t) {
    const s = this.waterSampleAt(nx, ny, t);
    const motion = REDUCED ? 0.35 : 1;
    const flowX = Math.sin(t * 0.11 + ny * 5.0) * 0.0012 * motion;
    const flowY = Math.cos(t * 0.09 + nx * 4.0) * 0.0010 * motion;
    let x = s.x * 0.105 + flowX + s.h * 0.0015;
    let y = s.y * 0.105 + flowY + s.h * 0.0008;
    const len = Math.hypot(x, y);
    if (len > 0.022) { x *= 0.022 / len; y *= 0.022 / len; }
    const lower = clamp((ny - 0.05) / 0.9, 0, 1);
    const scale = 1 / (1 + clamp(s.h * (0.018 + lower * 0.022), -0.07, 0.09));
    return { x, y, scale: clamp(scale, 0.92, 1.08), height: s.h };
  },

  buildBase2D() {
    if (!this.image || this.mode !== '2d') return;
    const w = this.cssW, h = this.cssH;
    if (!w || !h) return;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const g = c.getContext('2d');
    const img = this.image;
    const scale = Math.max(w / img.width, h / img.height);
    const dw = img.width * scale, dh = img.height * scale;
    g.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.55, dw, dh);
    const tint = g.createLinearGradient(0, 0, 0, h);
    tint.addColorStop(0, 'rgba(4,22,38,0.34)');
    tint.addColorStop(0.55, 'rgba(5,28,46,0.16)');
    tint.addColorStop(1, 'rgba(3,16,29,0.28)');
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    this.base2d = c;
  },

  setSize(cssW, cssH) {
    this.cssW = cssW; this.cssH = cssH;
    if (this.mode === '2d') { this.buildGrain(); this.buildBase2D(); }
  },

  buildGrain() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const img = g.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 90;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 26;
    }
    g.putImageData(img, 0, 0);
    this.grain = c;
  },

  render(t, playhead, energy) {
    const life = this.waveLife();
    if (this.waves.length && t - this.waves[0].t > life) {
      this.waves = this.waves.filter(w => t - w.t <= life);
    }
    if (this.mode === 'gl') this.renderGL(t, playhead, energy);
    else this.render2D(t, playhead, energy);
  },

  renderGL(t, playhead, energy) {
    const gl = this.gl, u = this.uni, d = this.waveData;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.u_res, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.u_css, this.cssW, this.cssH);
    gl.uniform1f(u.u_time, t);
    gl.uniform1f(u.u_motion, REDUCED ? 0.35 : 1.0);
    gl.uniform1f(u.u_playhead, playhead);
    gl.uniform1f(u.u_energy, energy);
    gl.uniform1f(u.u_resonance, this.resonance);
    gl.uniform1i(u.u_waveCount, this.waves.length);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture || null);
    gl.uniform1i(u.u_texture, 0);
    gl.uniform1f(u.u_hasTexture, this.textureReady ? 1 : 0);
    gl.uniform1f(u.u_texAspect, this.texAspect);
    gl.uniform2f(u.u_focus, 0.5, 0.52);
    for (let i = 0; i < this.waves.length; i++) {
      const w = this.waves[i];
      d[i * 4] = w.x; d[i * 4 + 1] = w.y; d[i * 4 + 2] = w.t; d[i * 4 + 3] = w.amp;
    }
    gl.uniform4fv(u.u_waves, d);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  },

  /* ---------------- Canvas 2D fallback ---------------- */
  render2D(t, playhead, energy) {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const w = this.cssW, h = this.cssH;

    if (this.base2d) {
      ctx.drawImage(this.base2d, 0, 0, w, h);
    } else if (this.image) {
      // photographic plate with a light strip-based refraction (2D fallback)
      const img = this.image;
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale, dh = img.height * scale;
      const dx = (w - dw) * 0.5, dy = (h - dh) * 0.55;
      const strips = 24;
      for (let i = 0; i < strips; i++) {
        const sx = (i / strips) * img.width;
        const sw = Math.min(img.width / strips + 1, img.width - sx);
        const px = dx + (i / strips) * dw;
        const wobble = REDUCED ? 0 : Math.sin(t * 0.45 + i * 0.7) * 1.4;
        ctx.drawImage(img, sx, 0, sw, img.height, px + wobble, dy, dw / strips + 1, dh);
      }
      const tint = ctx.createLinearGradient(0, 0, 0, h);
      tint.addColorStop(0, 'rgba(4,22,38,0.34)');
      tint.addColorStop(0.55, 'rgba(5,28,46,0.16)');
      tint.addColorStop(1, 'rgba(3,16,29,0.28)');
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0A2A42');
      g.addColorStop(0.45, '#0B304A');
      g.addColorStop(1, '#061C32');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // drifting light
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const ph = t * 0.06 * (REDUCED ? 0.2 : 1) + i * 2.1;
      const bx = (0.3 + 0.4 * Math.sin(ph)) * w;
      const by = (0.3 + 0.35 * Math.cos(ph * 0.8 + i)) * h;
      const r = (0.38 + 0.1 * i) * Math.min(w, h);
      const rg = ctx.createRadialGradient(bx, by, 0, bx, by, r);
      rg.addColorStop(0, i === 1 ? 'rgba(20,81,109,0.34)' : 'rgba(67,140,172,0.17)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // caustic light net
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 1;
    const ts = t * (REDUCED ? 0.2 : 1);
    for (let i = 0; i < 16; i++) {
      const base = (i / 16) * h * 1.15 - h * 0.07;
      ctx.strokeStyle = `rgba(150,205,225,${0.05 + 0.035 * Math.sin(i * 1.7)})`;
      ctx.beginPath();
      for (let x = 0; x <= w; x += Math.max(18, w / 26)) {
        const y = base + Math.sin(x * 0.012 + i * 0.9 + ts * 0.5) * 14
                       + Math.sin(x * 0.031 - i * 0.5 + ts * 0.32) * 7;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // ripples
    for (const wv of this.waves) {
      const age = t - wv.t;
      if (age < 0 || age > this.waveLife()) continue;
      const cx = wv.x * w, cy = wv.y * h;
      const r = age * 205;
      const a = Math.exp(-age * this.waveDecay()) * wv.amp;
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = `rgba(167,216,236,${0.34 * a})`;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = `rgba(217,240,250,${0.24 * a})`;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, TAU); ctx.stroke();
      if (age < 0.7) {
        const dg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 70);
        dg.addColorStop(0, `rgba(4,18,32,${0.5 * Math.exp(-age * 5.0)})`);
        dg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(cx, cy, 70, 0, TAU); ctx.fill();
      }
    }

    // The photograph is sampled through the same water field as the GL path:
    // wave slope refracts it, wave height changes local perspective, and the
    // slow swell keeps the plate moving even between note impacts.
    if (this.base2d) {
      const cols = IS_MOBILE ? 3 : 4;
      const rows = IS_MOBILE ? 7 : 10;
      const tw = w / cols, th = h / rows;
      for (let iy = 0; iy < rows; iy++) {
        for (let ix = 0; ix < cols; ix++) {
          const nx = (ix + 0.5) / cols, ny = (iy + 0.5) / rows;
          const warp = this.photoWarpAt(nx, ny, t);
          const sampleW = Math.min(w, (tw + 1.5) / warp.scale);
          const sampleH = Math.min(h, (th + 1.5) / warp.scale);
          const centerX = (ix + 0.5) * tw + warp.x * w;
          const centerY = (iy + 0.5) * th + warp.y * h;
          const sx = clamp(centerX - sampleW / 2, 0, Math.max(0, w - sampleW));
          const sy = clamp(centerY - sampleH / 2, 0, Math.max(0, h - sampleH));
          ctx.drawImage(this.base2d, sx, sy, sampleW, sampleH,
                        ix * tw - 0.5, iy * th - 0.5, tw + 1, th + 1);
        }
      }
    }

    // playhead band
    if (playhead >= 0) {
      const bx = playhead * w;
      const lg = ctx.createLinearGradient(bx - 44, 0, bx + 44, 0);
      lg.addColorStop(0, 'rgba(67,140,172,0)');
      lg.addColorStop(0.5, 'rgba(120,180,205,0.07)');
      lg.addColorStop(1, 'rgba(67,140,172,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(bx - 44, 0, 88, h);
    }

    // film grain
    if (this.grain) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      const ox = -Math.floor(Math.random() * 100), oy = -Math.floor(Math.random() * 100);
      for (let x = ox; x < w; x += 128) for (let y = oy; y < h; y += 128) ctx.drawImage(this.grain, x, y);
      ctx.restore();
    }
  },
};

/* GLSL: photographic water — swell, damped ripple sources, refraction,
   caustic light net, specular sheen, rim light, grain and grade. */
const WATER_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2  u_res;        // drawing-buffer pixels
uniform vec2  u_css;        // css pixels
uniform float u_time;
uniform float u_motion;     // 1 = full motion, ~0.35 = reduced
uniform float u_playhead;   // -1 hidden, else 0..1 within the bar
uniform float u_energy;     // 0..1 recent musical density
uniform float u_resonance;  // 0 = dry, 1 = dreamy
uniform sampler2D u_texture;
uniform float u_hasTexture;
uniform float u_texAspect;
uniform vec2  u_focus;
uniform int   u_waveCount;
uniform vec4  u_waves[${WAVE_SLOTS}];  // xy normalised (y down), z start time, w amp

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123); }

float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm3(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++){ v += a * vnoise(p); p = m * p; a *= 0.5; }
  return v;
}

// cover crop for the 4:3 photographic plate, with a controllable focal point
vec2 coverUV(vec2 uv){
  float sa = u_css.x / u_css.y;
  vec2 s = vec2(1.0);
  if (sa > u_texAspect) s.y = u_texAspect / sa;
  else s.x = sa / u_texAspect;
  vec2 f = (u_focus - 0.5) * (1.0 - s);
  return clamp((uv - 0.5) * s + 0.5 + f, 0.001, 0.999);
}

// slow large swell + fine chop (css px space)
float swell(vec2 p, float t){
  float ts = t * u_motion;
  return sin(p.x * 0.0085 + ts * 0.26) * 1.5
       + sin(p.y * 0.0115 - ts * 0.21) * 1.2
       + sin((p.x * 0.75 + p.y * 0.65) * 0.016 + ts * 0.37) * 0.75;
}
float chop(vec2 p, float t){
  float ts = t * u_motion;
  return sin(p.x * 0.085 + sin(p.y * 0.05 + ts * 0.5) * 1.8 + ts * 0.6) * 0.30
       + sin(p.y * 0.105 + sin(p.x * 0.045 - ts * 0.4) * 1.6 - ts * 0.5) * 0.26;
}

// ripple sources → wave height, bright rim light, warm impact glow and
// an analytic slope. The same field drives both the photographic refraction
// and the surface normal, so the picture itself bends around every impact.
void waveField(vec2 p, float t, out float h, out float rim, out float glow, out vec2 grad){
  h = 0.0; rim = 0.0; glow = 0.0; grad = vec2(0.0);
  float mm = mix(0.45, 1.0, u_motion);
  float density = clamp((float(u_waveCount) - 1.0) / 14.0, 0.0, 1.0);
  mm *= mix(1.0, 0.62, density);                 // keep dense passages legible
  float life = mix(3.2, 6.0, u_resonance);
  float decay = mix(1.35, 0.62, u_resonance);
  for (int i = 0; i < ${WAVE_SLOTS}; i++){
    vec4 w = u_waves[i];
    float active = step(float(i) + 0.5, float(u_waveCount));
    float age = t - w.z;
    float valid = active * step(0.0, age) * step(age, life);
    vec2 wp = vec2(w.x, 1.0 - w.y) * u_css;      // flip y for gl_FragCoord
    vec2 delta = p - wp;
    float d = max(length(delta), 0.001);
    vec2 dir = delta / d;
    float ring = d - age * 205.0;                // expanding wave front
    float spread = exp(-ring * ring * 0.00040) * exp(-age * decay);
    float amp = w.w * spread * mm;
    float p1 = ring * 0.070;
    float p2 = ring * 0.140 + 1.3;
    float h1 = sin(p1) * amp;
    float h2 = sin(p2) * amp * 0.42;
    h += (h1 + h2) * valid;
    rim += amp * (0.55 + 0.45 * sin(p2)) * valid;
    glow += w.w * exp(-max(age, 0.0) * 4.5) * exp(-d * d * 0.000045) * mm * valid;

    // analytic derivative of the damped radial wave
    float damp = -2.0 * ring * 0.00040;
    float dh = cos(p1) * 0.070 * amp + h1 * damp
             + cos(p2) * 0.140 * amp * 0.42 + h2 * damp;
    float dent = -w.w * 1.5 * exp(-d * d * 0.00020)
               * exp(-max(age, 0.0) * 5.0) * mm;
    h += dent * valid;
    dh += dent * (-2.0 * d * 0.00020);
    grad += dir * dh * valid;
  }
  h = h / (1.0 + abs(h) * 0.22);
  grad = grad / (1.0 + length(grad) * 0.18);
  rim = min(rim, 1.8);
  glow = min(glow, 1.5);
}

// caustic light net: iterative domain warping → thin bright filaments
float caustic(vec2 p, float t){
  vec2 q = p;
  float ts = t * u_motion;
  for (int i = 0; i < 5; i++){
    float fi = float(i) + 1.0;
    q += vec2(sin(q.y * 0.030 * fi + ts * 0.30 + fi * 1.7),
              cos(q.x * 0.027 * fi - ts * 0.26 + fi * 2.1)) * (2.4 / fi);
  }
  float v = sin(q.x * 0.11 + sin(q.y * 0.075 - ts * 0.4) * 1.2);
  return pow(1.0 - abs(v), 6.0);
}

void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 p = frag / u_res * u_css;                 // css px, y up
  float t = u_time;

  float hw, rim, glow;
  vec2 waveGrad;
  waveField(p, t, hw, rim, glow, waveGrad);
  vec2 grad = waveGrad;
  grad += vec2(swell(p + vec2(2.5, 0.0), t) - swell(p, t),
               swell(p + vec2(0.0, 2.5), t) - swell(p, t)) / 2.5;
  grad += vec2(chop(p + vec2(2.0, 0.0), t) - chop(p, t),
               chop(p + vec2(0.0, 2.0), t) - chop(p, t)) / 2.0;

  vec3 n = normalize(vec3(-grad * 0.05, 1.0));
  vec2 rp = p + n.xy * 30.0;                     // refracted sample position

  // ---- photographic plate: waves move and refract the actual pixels ----
  vec2 uv = p / u_css;
  float lower = 1.0 - smoothstep(0.05, 0.95, uv.y);
  float waterH = hw + swell(p, t) + chop(p, t);
  vec2 flow = vec2(sin(t * 0.11 + uv.y * 5.0),
                   cos(t * 0.09 + uv.x * 4.0)) * 0.0012 * u_motion;
  vec2 dist = grad * 0.105 + flow + vec2(waterH * 0.0015, waterH * 0.0008);
  float distLen = length(dist);
  if (distLen > 0.022) dist *= 0.022 / distLen;
  dist *= 0.82 + 0.18 * u_motion;
  float perspective = 1.0 / (1.0 + clamp(waterH * (0.018 + lower * 0.022), -0.07, 0.09));
  perspective = clamp(perspective, 0.92, 1.08);
  vec2 photoUV = 0.5 + (uv - 0.5 + dist + n.xy * 0.003) * perspective;
  vec3 photo = vec3(0.0);
  if (u_hasTexture > 0.5) {
    vec2 tuv = coverUV(photoUV);
    photo = texture2D(u_texture, tuv).rgb;
    float ca = 0.00055;                          // almost invisible colour split
    photo.r = texture2D(u_texture, coverUV(photoUV + vec2(ca, 0.0))).r;
    photo.b = texture2D(u_texture, coverUV(photoUV - vec2(ca, 0.0))).b;
    // wave crests catch light, troughs and the impact centre absorb it
    photo *= 1.0 + clamp(hw * 0.075 + rim * 0.045, -0.16, 0.20);
    photo += vec3(0.30, 0.52, 0.62) * max(rim, 0.0) * 0.045;
    photo *= 1.0 - min(glow, 1.0) * 0.055;
    photo = mix(photo, photo * vec3(0.66, 0.90, 1.08), 0.65);
    photo *= 0.86;
  }

  // ---- water body: layered deep blues, irregular dark depths ----
  float gy = p.y / u_css.y;
  float n1 = fbm3(rp * 0.0035 + vec2(t * 0.012, -t * 0.008) * u_motion);
  float n2 = fbm3(p  * 0.0012 + 31.0);
  float n3 = fbm3(p  * 0.0024 + 7.0);

  vec3 cAbyss = vec3(0.012, 0.052, 0.098);
  vec3 cDeep  = vec3(0.023, 0.110, 0.196);
  vec3 cMid   = vec3(0.043, 0.188, 0.290);
  vec3 cPet   = vec3(0.078, 0.318, 0.427);

  vec3 procedural = mix(cAbyss, cDeep, smoothstep(0.0, 1.0, gy * 0.85 + n1 * 0.5));
  procedural = mix(procedural, cMid, smoothstep(0.15, 0.95, gy + n1 * 0.35));
  procedural = mix(procedural, cPet, smoothstep(0.48, 0.98, n1) * 0.45);
  procedural *= 0.70 + 0.55 * smoothstep(0.18, 0.88, n2);
  procedural *= 1.0 - 0.40 * smoothstep(0.52, 0.96, n3);

  vec3 col = mix(procedural, photo, u_hasTexture);
  col *= 0.80 + 0.20 * smoothstep(0.0, 0.45, 1.0 - gy); // keep title area readable

  // ---- caustics, distorted by the wave normals ----
  float caus = caustic(rp, t);
  col += vec3(0.34, 0.60, 0.72) * caus * mix(0.17, 0.05, u_hasTexture)
        * (0.35 + 0.65 * u_motion);

  // ---- sky reflection, warped by refraction ----
  float cloud = fbm3(rp * 0.004 + vec2(t * 0.010, t * 0.006) * u_motion);
  vec3 sky = mix(vec3(0.030, 0.070, 0.115), vec3(0.60, 0.80, 0.90),
                 (0.10 + 0.30 * smoothstep(0.0, 0.65, gy)) * (0.55 + 0.45 * cloud));

  // ---- specular sheen + fresnel ----
  vec3 L = normalize(vec3(-0.30, -0.80, 0.52));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float nh = max(dot(n, H), 0.0);
  float spec = pow(nh, 70.0) * 0.95 + pow(nh, 9.0) * 0.20;
  float fres = pow(1.0 - max(dot(n, vec3(0.0, 0.0, 1.0)), 0.0), 2.4);
  col = mix(col, sky + vec3(0.88, 0.95, 1.0) * spec, fres * 0.55);

  // ---- ripple rim light, crests, troughs, impact glow ----
  col += vec3(0.60, 0.82, 0.94) * rim * 0.22;
  col += vec3(1.00, 0.86, 0.62) * glow * 0.11;
  float crest = smoothstep(1.1, 3.2, hw);
  col += vec3(0.66, 0.84, 0.93) * crest * 0.09;
  col *= 1.0 - smoothstep(-1.1, -3.2, hw) * 0.30;

  // ---- sparse twinkling sparkles ----
  float sp = pow(hash(floor(p * 2.5) + floor(t * 2.0) * 0.017), 55.0);
  col += vec3(0.85, 0.93, 1.0) * sp * 0.55 * u_motion;

  // ---- distant light bloom + starburst (soft, breathing) ----
  vec2 lp = vec2(0.50, 0.60) + vec2(sin(t * 0.05) * 0.025, cos(t * 0.043) * 0.02);
  vec2 dl = p / u_css - lp;
  float d2 = dot(dl, dl);
  float bloom = exp(-d2 * 7.0) * (0.75 + 0.55 * u_energy);
  col += vec3(0.72, 0.86, 0.98) * bloom * 0.085 * u_motion;
  float rays = pow(abs(cos(atan(dl.y, dl.x) * 3.0 + 0.6)), 26.0) * exp(-d2 * 12.0);
  col += vec3(0.92, 0.96, 1.0) * rays * 0.075 * u_motion * (0.7 + 0.6 * u_energy);

  // ---- playhead ----
  if (u_playhead >= 0.0){
    float bx = u_playhead * u_css.x;
    float band = exp(-pow((p.x - bx) / 55.0, 2.0));
    col += vec3(0.40, 0.62, 0.74) * band * 0.045;
  }

  // ---- grade: vignette, grain, gentle filmic contrast ----
  vec2 q = p / u_css;
  col *= 1.0 - 0.42 * dot(q - 0.5, q - 0.5);
  col += (hash(frag + fract(t) * 131.0) - 0.5) * 0.013;
  col = col * 0.78 + col * col * (3.0 - 2.0 * col) * 0.22;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
