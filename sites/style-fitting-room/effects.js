/* 风格试衣间 · 本地 Canvas 2D 效果引擎 */
(function () {
  "use strict";

  const clamp = (v, min = 0, max = 255) => Math.max(min, Math.min(max, v));
  const makeCanvas = (w, h) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    return canvas;
  };
  const copyCanvas = (source) => {
    const canvas = makeCanvas(source.width, source.height);
    canvas.getContext("2d").drawImage(source, 0, 0);
    return canvas;
  };
  const seeded = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  const hexToRgb = (hex) => {
    const clean = hex.replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };

  function warmFilm(source, p) {
    const canvas = copyCanvas(source);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const warmth = p.warmth / 100;
    const grain = p.grain / 100;
    const fade = p.fade / 100;
    const random = seeded(1947);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const maxDist = Math.hypot(cx, cy);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        let r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = .2126 * r + .7152 * g + .0722 * b;
        r = lum + (r - lum) * .86;
        g = lum + (g - lum) * .86;
        b = lum + (b - lum) * .86;
        r = (r - 128) * 1.07 + 128 + warmth * 22;
        g = (g - 128) * 1.05 + 128 + warmth * 5;
        b = (b - 128) * 1.03 + 128 - warmth * 17;
        const lift = fade * 25;
        r = r * (1 - fade * .16) + lift;
        g = g * (1 - fade * .18) + lift;
        b = b * (1 - fade * .2) + lift * .92;
        const noise = (random() - .5) * grain * 31;
        const dist = Math.hypot(x - cx, y - cy) / maxDist;
        const vignette = 1 - Math.pow(dist, 2.2) * fade * .34;
        d[i] = clamp((r + noise) * vignette);
        d[i + 1] = clamp((g + noise) * vignette);
        d[i + 2] = clamp((b + noise) * vignette);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function coldCinema(source, p) {
    const canvas = copyCanvas(source);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const temperature = p.temperature / 100;
    const contrast = .82 + p.contrast / 100 * .55;
    const grain = p.grain / 100;
    const random = seeded(2088);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = .2126 * r + .7152 * g + .0722 * b;
        const shadow = Math.pow(1 - lum / 255, 1.45);
        const highlight = Math.pow(lum / 255, 2);
        const noise = (random() - .5) * grain * 20;
        d[i] = clamp((r - 128) * contrast + 128 - temperature * shadow * 19 + temperature * highlight * 8 + noise);
        d[i + 1] = clamp((g - 128) * contrast + 128 + temperature * shadow * 8 + noise);
        d[i + 2] = clamp((b - 128) * contrast + 128 + temperature * shadow * 27 - temperature * highlight * 5 + noise);
      }
    }
    ctx.putImageData(image, 0, 0);
    const glow = ctx.createRadialGradient(canvas.width * .76, canvas.height * .34, 0, canvas.width * .76, canvas.height * .34, canvas.width * .55);
    glow.addColorStop(0, `rgba(94,174,202,${.06 + temperature * .08})`);
    glow.addColorStop(1, "rgba(94,174,202,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function buildPalette(data, count) {
    const bins = new Map();
    const step = Math.max(4, Math.floor(data.length / 4 / 12000) * 4);
    for (let i = 0; i < data.length; i += step) {
      if (data[i + 3] < 128) continue;
      const r = data[i] >> 4, g = data[i + 1] >> 4, b = data[i + 2] >> 4;
      const key = (r << 8) | (g << 4) | b;
      const bin = bins.get(key);
      if (bin) { bin.r += data[i]; bin.g += data[i + 1]; bin.b += data[i + 2]; bin.n++; }
      else bins.set(key, { r: data[i], g: data[i + 1], b: data[i + 2], n: 1 });
    }
    return [...bins.values()].sort((a, b) => b.n - a.n).slice(0, count).map((c) => [c.r / c.n, c.g / c.n, c.b / c.n]);
  }

  function handheldPixel(source, p) {
    const block = Math.max(2, Math.round(p.pixelSize));
    const small = makeCanvas(Math.ceil(source.width / block), Math.ceil(source.height / block));
    const sctx = small.getContext("2d", { willReadFrequently: true });
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(source, 0, 0, small.width, small.height);
    const image = sctx.getImageData(0, 0, small.width, small.height);
    const d = image.data;
    const palette = buildPalette(d, Math.round(p.palette));
    const dither = p.dither / 100;
    const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    for (let y = 0; y < small.height; y++) {
      for (let x = 0; x < small.width; x++) {
        const i = (y * small.width + x) * 4;
        const offset = (bayer[y & 3][x & 3] / 16 - .5) * 38 * dither;
        let best = 0, bestDist = Infinity;
        for (let k = 0; k < palette.length; k++) {
          const c = palette[k];
          const dist = (d[i] + offset - c[0]) ** 2 + (d[i + 1] + offset - c[1]) ** 2 + (d[i + 2] + offset - c[2]) ** 2;
          if (dist < bestDist) { bestDist = dist; best = k; }
        }
        d[i] = palette[best][0]; d[i + 1] = palette[best][1]; d[i + 2] = palette[best][2];
      }
    }
    sctx.putImageData(image, 0, 0);
    const canvas = makeCanvas(source.width, source.height);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function vhsTape(source, p) {
    const canvas = copyCanvas(source);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const src = new Uint8ClampedArray(image.data);
    const d = image.data;
    const distortion = p.distortion / 100;
    const scanline = p.scanline / 100;
    const noiseAmount = p.noise / 100;
    const random = seeded(1984);
    for (let y = 0; y < canvas.height; y++) {
      const band = Math.exp(-Math.pow((y / canvas.height - .63) * 18, 2)) * distortion;
      const wave = Math.sin(y * .075) * distortion * 4 + band * 24;
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        const shift = Math.round(wave + Math.sin(x * .013 + y * .002) * distortion * 3);
        const rx = clamp(x + shift, 0, canvas.width - 1);
        const bx = clamp(x - shift, 0, canvas.width - 1);
        const ri = (y * canvas.width + rx) * 4;
        const bi = (y * canvas.width + bx) * 4;
        const line = y % 3 === 0 ? 1 - scanline * .27 : 1;
        const noise = (random() - .5) * noiseAmount * 42;
        d[i] = clamp(src[ri] * 1.06 + noise + band * 20);
        d[i + 1] = clamp(src[i + 1] * line + noise);
        d[i + 2] = clamp(src[bi + 2] * .96 + noise - band * 9);
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.fillStyle = `rgba(245,241,220,${.42 + noiseAmount * .25})`;
    ctx.font = `${Math.max(12, canvas.width * .018)}px monospace`;
    ctx.fillText("PLAY ▷", canvas.width * .045, canvas.height * .075);
    ctx.fillText("00:12:48", canvas.width * .78, canvas.height * .075);
    return canvas;
  }

  function duotoneSilhouette(source, p) {
    const canvas = copyCanvas(source);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const ink = hexToRgb(p.inkColor);
    const paper = hexToRgb(p.paperColor);
    const contrast = .7 + p.contrast / 100 * 1.05;
    const threshold = p.threshold;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2] - 128) * contrast + 128;
      const c = lum < threshold ? ink : paper;
      d[i] = c.r; d[i + 1] = c.g; d[i + 2] = c.b;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function lowPolygon(source, p) {
    const canvas = makeCanvas(source.width, source.height);
    const ctx = canvas.getContext("2d");
    const sample = makeCanvas(source.width, source.height);
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(source, 0, 0);
    const data = sctx.getImageData(0, 0, sample.width, sample.height).data;
    const density = Math.round(p.density);
    const jitter = p.jitter / 100;
    const saturation = p.saturation / 100;
    const cell = Math.max(12, canvas.width / density);
    const cols = Math.ceil(canvas.width / cell);
    const rows = Math.ceil(canvas.height / cell);
    const points = [];
    const random = seeded(741);
    for (let row = 0; row <= rows; row++) {
      const line = [];
      for (let col = 0; col <= cols; col++) {
        let x = col * cell, y = row * cell;
        if (col > 0 && col < cols) x += (random() - .5) * cell * jitter;
        if (row > 0 && row < rows) y += (random() - .5) * cell * jitter;
        line.push({ x: clamp(x, 0, canvas.width), y: clamp(y, 0, canvas.height) });
      }
      points.push(line);
    }
    const colorAt = (x, y) => {
      const px = clamp(Math.round(x), 0, canvas.width - 1);
      const py = clamp(Math.round(y), 0, canvas.height - 1);
      const i = (py * canvas.width + px) * 4;
      let r = data[i], g = data[i + 1], b = data[i + 2];
      const lum = .2126 * r + .7152 * g + .0722 * b;
      r = clamp(lum + (r - lum) * saturation);
      g = clamp(lum + (g - lum) * saturation);
      b = clamp(lum + (b - lum) * saturation);
      const boost = 1.04;
      return `rgb(${clamp(r * boost)},${clamp(g * boost)},${clamp(b * boost)})`;
    };
    const triangle = (a, b, c) => {
      const x = (a.x + b.x + c.x) / 3;
      const y = (a.y + b.y + c.y) / 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath();
      ctx.fillStyle = colorAt(x, y); ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = .7; ctx.stroke();
    };
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const a = points[row][col], b = points[row][col + 1], c = points[row + 1][col + 1], d = points[row + 1][col];
        if ((row + col) % 2) { triangle(a, b, d); triangle(b, c, d); }
        else { triangle(a, b, c); triangle(a, c, d); }
      }
    }
    return canvas;
  }

  function monochromeManga(source, p) {
    const canvas = makeCanvas(source.width, source.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.filter = "blur(.55px)";
    ctx.drawImage(source, 0, 0);
    ctx.filter = "none";
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const w = canvas.width, h = canvas.height;
    const lum = new Float32Array(w * h);
    for (let i = 0, px = 0; i < d.length; i += 4, px++) lum[px] = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    const contrast = .85 + p.contrast / 100 * 1.05;
    const threshold = p.threshold;
    const edgeLimit = 185 - p.edgeStrength * 1.55;
    const tone = p.screentone / 100;
    const edges = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const pos = y * w + x;
        const gx = lum[pos + 1] - lum[pos - 1];
        const gy = lum[pos + w] - lum[pos - w];
        if (Math.hypot(gx, gy) > edgeLimit) edges[pos] = 1;
      }
    }
    const random = seeded(221);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pos = y * w + x, i = pos * 4;
        let inked = edges[pos];
        for (let oy = -1; oy <= 1 && !inked; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = x + ox, ny = y + oy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && edges[ny * w + nx]) { inked = 1; break; }
        }
        const base = (lum[pos] - 128) * contrast + 128;
        let value = lum[pos] > 228 ? 248 : base < threshold - 32 ? 24 : 182;
        if (base < threshold - 32 && tone > 0) {
          const hatch = (x + y) % 8;
          if (hatch < 2 + tone * 2) value = 38;
          else value = 68;
        } else if (lum[pos] <= 228 && base >= threshold - 32 && tone > 0) {
          const dx = (x % 6) - 2.5, dy = (y % 6) - 2.5;
          const radius = .7 + tone * 2.1;
          if (dx * dx + dy * dy < radius * radius) value = 52;
        }
        if (inked) value = 8;
        value += (random() - .5) * 4;
        d[i] = d[i + 1] = d[i + 2] = clamp(value);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function metalRelief(source, p) {
    const canvas = makeCanvas(source.width, source.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const w = canvas.width, h = canvas.height;
    const lum = new Float32Array(w * h);
    for (let i = 0, px = 0; i < d.length; i += 4, px++) lum[px] = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    const angle = p.lightAngle * Math.PI / 180;
    const lx = Math.cos(angle), ly = Math.sin(angle);
    const depth = .4 + p.depth / 100 * 3.2;
    const tint = hexToRgb(p.tint);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pos = y * w + x, i = pos * 4;
        const dx = (lum[y * w + Math.min(w - 1, x + 1)] - lum[y * w + Math.max(0, x - 1)]) / 255 * depth;
        const dy = (lum[Math.min(h - 1, y + 1) * w + x] - lum[Math.max(0, y - 1) * w + x]) / 255 * depth;
        const diffuse = clamp(.56 + dx * lx + dy * ly, .12, 1.2);
        const facing = clamp(dx * lx + dy * ly, 0, 1);
        const spec = Math.pow(facing, 16) * 150;
        const base = lum[pos] / 255;
        d[i] = clamp(tint.r * diffuse * (.58 + base * .58) + spec);
        d[i + 1] = clamp(tint.g * diffuse * (.58 + base * .58) + spec);
        d[i + 2] = clamp(tint.b * diffuse * (.58 + base * .58) + spec);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function celAnimation(source, p) {
    const canvas = copyCanvas(source);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const w = canvas.width, h = canvas.height;
    const lum = new Float32Array(w * h);
    for (let i = 0, px = 0; i < d.length; i += 4, px++) lum[px] = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    const strength = p.strength / 100;
    const detail = p.detail / 100;
    const levels = Math.round(3 + strength * 3);
    const edgeLimit = 215 - detail * 75 - strength * 20;
    const edges = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const pos = y * w + x;
        const gx = lum[pos + 1] - lum[pos - 1];
        const gy = lum[pos + w] - lum[pos - w];
        if (Math.hypot(gx, gy) > edgeLimit) edges[pos] = 1;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pos = y * w + x, i = pos * 4;
        let inked = edges[pos];
        for (let oy = -1; oy <= 1 && !inked; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = x + ox, ny = y + oy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && edges[ny * w + nx]) { inked = 1; break; }
        }
        const band = lum[pos] < 86 ? .68 : lum[pos] < 166 ? .9 : 1.12;
        const preserve = (1 - detail) * .12;
        let r = d[i], g = d[i + 1], b = d[i + 2];
        const sat = 1.18;
        r = lum[pos] + (r - lum[pos]) * sat;
        g = lum[pos] + (g - lum[pos]) * sat;
        b = lum[pos] + (b - lum[pos]) * sat;
        r = Math.round(r / 255 * (levels - 1)) * 255 / (levels - 1) * band;
        g = Math.round(g / 255 * (levels - 1)) * 255 / (levels - 1) * band;
        b = Math.round(b / 255 * (levels - 1)) * 255 / (levels - 1) * band;
        r = r * (1 - preserve) + d[i] * preserve;
        g = g * (1 - preserve) + d[i + 1] * preserve;
        b = b * (1 - preserve) + d[i + 2] * preserve;
        if (inked) {
          const ink = .78 + strength * .2;
          r = r * (1 - ink) + 24 * ink;
          g = g * (1 - ink) + 27 * ink;
          b = b * (1 - ink) + 39 * ink;
        }
        d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function transparentWatercolor(source, p) {
    const strength = p.strength / 100;
    const detail = p.detail / 100;
    const canvas = makeCanvas(source.width, source.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.filter = `blur(${2.2 + strength * 4.8}px) saturate(${1 + strength * .5})`;
    ctx.drawImage(source, 0, 0);
    ctx.filter = "none";
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const original = source.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, source.width, source.height).data;
    const w = canvas.width, h = canvas.height;
    const lum = new Float32Array(w * h);
    for (let i = 0, px = 0; i < d.length; i += 4, px++) lum[px] = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    const random = seeded(5217);
    const washLevels = Math.round(11 - strength * 5);
    const pigmentMix = .28 + strength * .38;
    const preserve = (detail - .5) * .18;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pos = y * w + x, i = pos * 4;
        const left = lum[y * w + Math.max(0, x - 1)];
        const right = lum[y * w + Math.min(w - 1, x + 1)];
        const up = lum[Math.max(0, y - 1) * w + x];
        const down = lum[Math.min(h - 1, y + 1) * w + x];
        const edge = Math.hypot(right - left, down - up);
        const bloom = Math.sin(x * .018 + Math.sin(y * .02) * 2) * 5 + Math.sin(y * .037 - x * .008) * 3;
        const grain = (random() - .5) * (10 + strength * 26);
        const pigment = edge > 105 - detail * 28 ? -38 * strength : 0;
        const qr = Math.round(d[i] / 255 * (washLevels - 1)) * 255 / (washLevels - 1);
        const qg = Math.round(d[i + 1] / 255 * (washLevels - 1)) * 255 / (washLevels - 1);
        const qb = Math.round(d[i + 2] / 255 * (washLevels - 1)) * 255 / (washLevels - 1);
        let r = d[i] * (1 - pigmentMix) + qr * pigmentMix + 12 + bloom + grain + pigment;
        let g = d[i + 1] * (1 - pigmentMix) + qg * pigmentMix + 8 + bloom + grain + pigment;
        let b = d[i + 2] * (1 - pigmentMix) + qb * pigmentMix + 5 + bloom * .6 + grain + pigment;
        r = r * (1 - preserve) + original[i] * preserve;
        g = g * (1 - preserve) + original[i + 1] * preserve;
        b = b * (1 - preserve) + original[i + 2] * preserve;
        d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b);
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = `rgba(128,98,62,${.06 + strength * .1})`;
    for (let n = 0; n < canvas.width * canvas.height / 150; n++) {
      const x = random() * canvas.width, y = random() * canvas.height;
      ctx.fillRect(x, y, 1 + random() * 2, .6);
    }
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(255,250,235,${.03 + strength * .05})`;
    for (let n = 0; n < 90; n++) {
      ctx.beginPath();
      ctx.ellipse(random() * canvas.width, random() * canvas.height, 8 + random() * 30, 3 + random() * 12, random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    return canvas;
  }

  function layeredPapercut(source, p) {
    const strength = p.strength / 100;
    const detail = p.detail / 100;
    const random = seeded(9321);
    const w = source.width, h = source.height;
    const simplified = makeCanvas(w, h);
    const simpleCtx = simplified.getContext("2d", { willReadFrequently: true });
    simpleCtx.filter = `blur(${6 + strength * 8}px) saturate(${1 + strength * .18})`;
    simpleCtx.drawImage(source, 0, 0);
    simpleCtx.filter = "none";
    const src = simpleCtx.getImageData(0, 0, w, h).data;
    const lum = new Float32Array(w * h);
    const samples = [];
    for (let i = 0, px = 0; i < src.length; i += 4, px++) {
      const l = .2126 * src[i] + .7152 * src[i + 1] + .0722 * src[i + 2];
      lum[px] = l;
      if (px % 37 === 0) samples.push(l);
    }
    samples.sort((a, b) => a - b);
    let centers = [samples[Math.floor(samples.length * .18)], samples[Math.floor(samples.length * .5)], samples[Math.floor(samples.length * .82)]];
    for (let iteration = 0; iteration < 7; iteration++) {
      const sums = [0, 0, 0], counts = [0, 0, 0];
      for (const value of samples) {
        let best = 0, distance = Infinity;
        for (let k = 0; k < 3; k++) {
          const d = Math.abs(value - centers[k]);
          if (d < distance) { distance = d; best = k; }
        }
        sums[best] += value; counts[best]++;
      }
      centers = centers.map((value, k) => counts[k] ? sums[k] / counts[k] : value);
    }
    const threshold1 = (centers[0] + centers[1]) / 2;
    const threshold2 = (centers[1] + centers[2]) / 2;
    const bands = new Uint8Array(w * h);
    for (let px = 0; px < lum.length; px++) bands[px] = lum[px] < threshold1 ? 0 : lum[px] < threshold2 ? 1 : 2;

    const palette = [hexToRgb(p.darkColor), hexToRgb(p.midColor), hexToRgb(p.lightColor)];
    const preserve = .015 + detail * .045;
    const layers = palette.map((color, band) => {
      const layer = makeCanvas(w, h);
      const lctx = layer.getContext("2d");
      const data = lctx.createImageData(w, h);
      const out = data.data;
      for (let px = 0; px < bands.length; px++) {
        if (bands[px] !== band) continue;
        const i = px * 4;
        out[i] = color.r * (1 - preserve) + src[i] * preserve;
        out[i + 1] = color.g * (1 - preserve) + src[i + 1] * preserve;
        out[i + 2] = color.b * (1 - preserve) + src[i + 2] * preserve;
        out[i + 3] = 255;
      }
      lctx.putImageData(data, 0, 0);
      return layer;
    });

    const shadowOf = (layer) => {
      const shadow = makeCanvas(w, h);
      const sctx = shadow.getContext("2d");
      sctx.drawImage(layer, 0, 0);
      sctx.globalCompositeOperation = "source-in";
      sctx.fillStyle = "rgba(48,35,25,.72)";
      sctx.fillRect(0, 0, w, h);
      return shadow;
    };

    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = p.lightColor;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(layers[2], 0, 0);

    const midOffset = Math.round(5 + strength * 10);
    ctx.globalAlpha = .46 + strength * .24;
    ctx.drawImage(shadowOf(layers[1]), midOffset + 4, midOffset + 5);
    ctx.globalAlpha = 1;
    ctx.drawImage(layers[1], midOffset, midOffset);

    const darkOffset = Math.round(10 + strength * 16);
    ctx.globalAlpha = .52 + strength * .24;
    ctx.drawImage(shadowOf(layers[0]), darkOffset + 5, darkOffset + 6);
    ctx.globalAlpha = 1;
    ctx.drawImage(layers[0], darkOffset, darkOffset);

    const edge = makeCanvas(w, h);
    const ectx = edge.getContext("2d");
    const edgeImage = ectx.createImageData(w, h);
    const ed = edgeImage.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pos = y * w + x;
        const current = bands[pos];
        let different = false;
        for (let oy = -1; oy <= 1 && !different; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = x + ox, ny = y + oy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && bands[ny * w + nx] !== current) { different = true; break; }
        }
        if (!different) continue;
        const i = pos * 4;
        ed[i] = 248; ed[i + 1] = 240; ed[i + 2] = 219; ed[i + 3] = 235;
      }
    }
    ectx.putImageData(edgeImage, 0, 0);
    ctx.drawImage(edge, 0, 0);

    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "rgba(112,83,52,.1)";
    for (let n = 0; n < w * h / 320; n++) ctx.fillRect(random() * w, random() * h, 1 + random() * 2, .7);
    ctx.globalCompositeOperation = "source-over";
    return canvas;
  }

  function softClay(source, p) {
    const strength = p.strength / 100;
    const detail = p.detail / 100;
    const canvas = makeCanvas(source.width, source.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.filter = `blur(${3.2 + strength * 6.5}px) saturate(${1 + strength * .28})`;
    ctx.drawImage(source, 0, 0);
    ctx.filter = "none";
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = image.data;
    const original = source.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, source.width, source.height).data;
    const w = canvas.width, h = canvas.height;
    const lum = new Float32Array(w * h);
    for (let i = 0, px = 0; i < d.length; i += 4, px++) lum[px] = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    const levels = Math.round(4 + strength * 2);
    const preserve = (detail - .5) * .18;
    const pastel = .08 + strength * .12;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pos = y * w + x, i = pos * 4;
        const dx = (lum[y * w + Math.min(w - 1, x + 1)] - lum[y * w + Math.max(0, x - 1)]) / 255;
        const dy = (lum[Math.min(h - 1, y + 1) * w + x] - lum[Math.max(0, y - 1) * w + x]) / 255;
        const diffuse = clamp(.9 - dx * 2 - dy * 2.2, .66, 1.18);
        const spec = Math.pow(clamp(1 - Math.hypot(dx + .22, dy + .28) * 4, 0, 1), 8) * strength * 42;
        const fingerprint = Math.sin(x * .28 + Math.sin(y * .045) * 3) * 2.4 * strength;
        let r = Math.round(d[i] / 255 * (levels - 1)) * 255 / (levels - 1) * diffuse + spec + fingerprint;
        let g = Math.round(d[i + 1] / 255 * (levels - 1)) * 255 / (levels - 1) * diffuse + spec + fingerprint;
        let b = Math.round(d[i + 2] / 255 * (levels - 1)) * 255 / (levels - 1) * diffuse + spec + fingerprint;
        r = r * (1 - pastel) + 255 * pastel;
        g = g * (1 - pastel) + 248 * pastel;
        b = b * (1 - pastel) + 238 * pastel;
        r = r * (1 - preserve) + original[i] * preserve;
        g = g * (1 - preserve) + original[i + 1] * preserve;
        b = b * (1 - preserve) + original[i + 2] * preserve;
        d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b);
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  const renderers = {
    warmFilm, coldCinema, handheldPixel, vhsTape, duotoneSilhouette, lowPolygon, monochromeManga, metalRelief,
    cel: celAnimation, watercolor: transparentWatercolor, papercut: layeredPapercut, clay: softClay
  };

  function apply(source, id, params) {
    const renderer = renderers[id];
    if (!renderer) throw new Error(`未知的本地效果：${id}`);
    const compact = window.matchMedia && window.matchMedia("(max-width: 820px), (max-height: 500px) and (orientation: landscape)").matches;
    const limit = compact ? 640 : 1280;
    const longest = Math.max(source.width, source.height);
    if (longest <= limit) return renderer(source, params);
    const scale = limit / longest;
    const small = makeCanvas(source.width * scale, source.height * scale);
    const sctx = small.getContext("2d");
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(source, 0, 0, small.width, small.height);
    const rendered = renderer(small, params);
    const output = makeCanvas(source.width, source.height);
    const octx = output.getContext("2d");
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(rendered, 0, 0, output.width, output.height);
    return output;
  }

  function drawContained(canvas, source) {
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / source.width, canvas.height / source.height);
    const w = source.width * scale, h = source.height * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }

  window.StyleEffects = { apply, drawContained, makeCanvas };
})();
