/* ==================================================================
   5. Star System — Spawn → Falling → Impact → Penetration → Sinking → Rest
   ================================================================== */
const clockTime = () => performance.now() / 1000;
let clockOffset = 0;                                   // wall clock vs audio clock
const audioToWall = a => a * 1000 + clockOffset;
const fract01 = v => v - Math.floor(v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

function starPath(ctx, x, y, r, rot) {
  const inner = r * 0.42;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? inner : r;
    const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

const StarSystem = {
  canvas: null, ctx: null, w: 0, h: 0, spr: {},
  falling: [], dissolving: [], flashes: [], droplets: [], waveQueue: [],
  hoverNote: null,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = innerWidth; this.h = innerHeight;
    this.makeSprites();
  },

  /* ---------- pre-rendered sprites (cheap, smooth, consistent) ---------- */
  radial(size, stops) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const s of stops) rg.addColorStop(s[0], s[1]);
    g.fillStyle = rg;
    g.fillRect(0, 0, size, size);
    return c;
  },

  starSprite(size, cols) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.translate(size / 2, size / 2);
    const r = size * 0.33;
    const rg = g.createRadialGradient(0, -r * 0.25, r * 0.08, 0, 0, r * 1.08);
    rg.addColorStop(0, cols[0]);
    rg.addColorStop(0.45, cols[1]);
    rg.addColorStop(0.78, cols[2]);
    rg.addColorStop(1, cols[3]);
    g.fillStyle = rg;
    starPath(g, 0, 0, r, 0);
    g.fill();
    // soft specular highlight
    const hl = g.createRadialGradient(-r * 0.26, -r * 0.32, 0, -r * 0.26, -r * 0.32, r * 0.44);
    hl.addColorStop(0, 'rgba(255,255,255,0.9)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl;
    g.beginPath(); g.arc(-r * 0.26, -r * 0.32, r * 0.44, 0, TAU); g.fill();
    return c;
  },

  flareSprite(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.translate(size / 2, size / 2);
    const R = size / 2;
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.40);
    rg.addColorStop(0, 'rgba(255,252,240,0.85)');
    rg.addColorStop(0.35, 'rgba(255,236,196,0.28)');
    rg.addColorStop(1, 'rgba(255,225,160,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(0, 0, R * 0.40, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.26;
      const len = R * (i % 2 ? 0.90 : 0.66);
      const wid = R * (i % 2 ? 0.028 : 0.042);
      const cx = Math.cos(a), cy = Math.sin(a), px = -cy, py = cx;
      const lg = g.createLinearGradient(-cx * len, -cy * len, cx * len, cy * len);
      lg.addColorStop(0, 'rgba(255,240,200,0)');
      lg.addColorStop(0.5, 'rgba(255,250,235,0.5)');
      lg.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(-cx * len + px * wid, -cy * len + py * wid);
      g.lineTo(cx * len + px * wid, cy * len + py * wid);
      g.lineTo(cx * len - px * wid, cy * len - py * wid);
      g.lineTo(-cx * len - px * wid, -cy * len - py * wid);
      g.closePath(); g.fill();
    }
    return c;
  },

  makeSprites() {
    const S = this.spr;
    S.glow = this.radial(160, [
      [0, 'rgba(255,241,208,0.55)'], [0.22, 'rgba(255,231,177,0.26)'],
      [0.6, 'rgba(255,220,150,0.06)'], [1, 'rgba(255,220,150,0)']]);
    S.glowCool = this.radial(160, [
      [0, 'rgba(200,232,246,0.5)'], [0.25, 'rgba(167,216,236,0.22)'],
      [0.65, 'rgba(132,181,204,0.05)'], [1, 'rgba(132,181,204,0)']]);
    S.flare = this.flareSprite(256);
    S.gold = this.starSprite(72, ['#FFFDF3', '#FFEECB', '#FFE7B1', '#D9AE63']);
    S.blue = this.starSprite(72, ['#F5FBFE', '#D2E9F5', '#A7D8EC', '#5E93AE']);
    S.shadow = this.radial(128, [
      [0, 'rgba(2,12,24,0.52)'], [0.55, 'rgba(3,16,30,0.26)'], [1, 'rgba(0,0,0,0)']]);
  },

  /* ---------- spawning ---------- */
  spawnFalling(x, y, voice, impactWall, temp, note, accent = false) {
    if (this.falling.length >= MAX_FALLING) this.falling.shift();
    const V = VOICES[voice];
    const fallMs = V.fallMs * (REDUCED ? 0.7 : 1);
    const H = this.h || innerHeight;
    const fallDist = clamp(y * 0.92, 120, H * 0.5) * (REDUCED ? 0.5 : 1);
    const W = this.w || innerWidth;
    this.falling.push({
      note: note || null, temp: !!temp, voice, x, y, accent: !!accent,
      sx: clamp(x + (Math.random() - 0.5) * Math.min(70, W * 0.12), 12, W - 12),
      sy: Math.max(8, y - fallDist),
      spawnWall: impactWall - fallMs, impactWall, fallMs,
      penMs: 150, sinkMs: V.fallMs * 1.7,
      rot: Math.random() * TAU, rotV: (Math.random() - 0.5) * 2.2,
      phase: Math.random() * TAU,
      cancelled: false, cancelWall: 0,
    });
  },

  cancelFalling(note) {
    const now = performance.now();
    for (const f of this.falling) {
      if (f.note === note && !f.cancelled && now < f.impactWall) {
        f.cancelled = true;
        f.cancelWall = now;
      }
    }
  },

  cancelPreviews() {
    const now = performance.now();
    for (const f of this.falling) {
      if (!f.impacted && now < f.impactWall && !f.cancelled) {
        f.cancelled = true;
        f.cancelWall = now;
      }
    }
  },

  cancelFormalPreviews() {
    const now = performance.now();
    for (const f of this.falling) {
      if (f.temp && !f.impacted && now < f.impactWall && !f.cancelled) {
        f.cancelled = true;
        f.cancelWall = now;
      }
    }
  },

  dissolve(note) {
    if (!note.rested) return;               // nothing visible yet to disperse
    this.dissolving.push({ x: note.x, y: note.y, born: performance.now(),
                           phase: note.phase, voice: note.voice });
  },

  flash(x, y, rmax, life, withFlare, cool = false, contract = false) {
    this.flashes.push({ x, y, rmax, life, born: performance.now(),
                        flare: !!withFlare, cool: !!cool, contract: !!contract });
  },

  removeFeedback(note, tapX, tapY) {
    this.flash(note.x, note.y, 26, 380, false, true, true);
    if (tapX != null && Math.hypot(tapX - note.x, tapY - note.y) > 18) {
      this.flash(tapX, tapY, 11, 220, false, true, false);
    }
  },

  spawnDroplets(x, y, voice, now) {
    const n = 5 + (voice >= 4 ? 2 : 0);
    for (let i = 0; i < n; i++) {
      if (this.droplets.length > 48) return;
      const a = Math.random() * TAU;
      const sp = 40 + Math.random() * 90;
      this.droplets.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        born: now, life: 260 + Math.random() * 220, r: 0.7 + Math.random() * 1.1,
      });
    }
  },
  /* ---------- per-frame update ---------- */
  update(now, t) {
    for (let i = this.waveQueue.length - 1; i >= 0; i--) {
      const q = this.waveQueue[i];
      if (t >= q.t) { Water.addWave(q.x, q.y, q.amp, q.t); this.waveQueue.splice(i, 1); }
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      if (!f.cancelled && !f.impacted && now >= f.impactWall) {
        f.impacted = true;
        f.impactAt = f.impactWall;
        const V = VOICES[f.voice];
        const waveAmp = V.wave * (f.accent ? 1.25 : 1) * (f.temp ? 0.58 : 1);
        const impactTime = f.impactWall / 1000;
        Water.addWave(f.x / (this.w || innerWidth), f.y / (this.h || innerHeight), waveAmp, impactTime);
        // a second, softer front adds interference between neighbouring stars
        this.waveQueue.push({
          x: f.x / (this.w || innerWidth), y: f.y / (this.h || innerHeight),
          amp: waveAmp * 0.42, t: impactTime + 0.05 });
        this.flash(f.x, f.y, (20 + V.wave * 8) * (f.accent ? 1.2 : 1),
                   260, f.accent, false, false);
        if (!REDUCED && !f.temp) this.spawnDroplets(f.x, f.y, f.voice, now);
      }
      const endWall = f.impactWall + f.penMs + f.sinkMs;
      if (f.cancelled && now - f.cancelWall > 240) this.falling.splice(i, 1);
      else if (!f.cancelled && now > endWall) {
        if (f.note && Sequencer.notes.indexOf(f.note) >= 0) f.note.rested = true;
        this.falling.splice(i, 1);
      }
    }
    for (let i = this.dissolving.length - 1; i >= 0; i--) {
      if (now - this.dissolving[i].born > 560) this.dissolving.splice(i, 1);
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      if (now - this.flashes[i].born > this.flashes[i].life) this.flashes.splice(i, 1);
    }
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      const age = now - d.born;
      if (age > d.life) { this.droplets.splice(i, 1); continue; }
      const dt = 0.016;
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.vx *= 0.94; d.vy = d.vy * 0.94 + 60 * dt;   // slight settle
    }
  },

  /* ---------- drawing ---------- */
  draw(now, t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    for (const n of Sequencer.notes) {
      if (n.rested) this.drawSubmerged(ctx, n, t);
    }
    for (const d of this.dissolving) this.drawDissolving(ctx, d, now);
    for (const f of this.falling) this.drawFalling(ctx, f, now, t);
    for (const fl of this.flashes) this.drawFlash(ctx, fl, now);
    this.drawDroplets(ctx, now);
  },

  drawSubmerged(ctx, n, t) {
    const V = VOICES[n.voice];
    const hover = this.hoverNote === n;
    const wob = REDUCED ? 0 : Math.sin(t * 0.6 + n.phase) * 1.8;
    const tw = REDUCED ? 0.8 : 0.74 + 0.2 * Math.sin(t * 0.9 + n.phase * 1.7);
    const x = n.x + wob, y = n.y + 9;
    const r = V.rest * (hover ? 1.18 : 1);

    // absorbed light: soft cool halo
    const gr = r * (hover ? 5.4 : 4.4);
    ctx.globalAlpha = (hover ? 1.0 : 0.9) * tw;
    ctx.drawImage(this.spr.glowCool, x - gr, y - gr, gr * 2, gr * 2);

    // a fine memory ring makes the saved light feel touchable
    ctx.save();
    ctx.globalAlpha = hover ? 0.72 : 0.24;
    ctx.strokeStyle = hover ? 'rgba(217,240,250,0.9)' : 'rgba(167,216,236,0.65)';
    ctx.lineWidth = hover ? 1.2 : 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r * (hover ? 2.5 : 2.1), 0, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(n.phase + (REDUCED ? 0 : t * 0.05));
    ctx.globalAlpha = (hover ? 1.0 : 0.86) * tw;
    const sz = r * 2.9;
    ctx.drawImage(this.spr.blue, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawDissolving(ctx, d, now) {
    const s = (now - d.born) / 560;
    if (s < 0 || s > 1) return;
    const e = 1 - Math.pow(1 - s, 2);
    const V = VOICES[d.voice];
    const x = d.x, y = d.y - 8 * e;
    const r = V.rest * (1 + 0.9 * e);
    const gr = r * 4.6;
    ctx.globalAlpha = (1 - e) * 0.85;
    ctx.drawImage(this.spr.glowCool, x - gr, y - gr, gr * 2, gr * 2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(d.phase + e * 0.9);
    ctx.globalAlpha = (1 - e) * 0.85;
    const sz = r * 2.9;
    ctx.drawImage(this.spr.blue, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawFalling(ctx, f, now, t) {
    const V = VOICES[f.voice];
    const S = this.spr;

    // ---- cancelled mid-air: soft fade, no impact ----
    if (f.cancelled) {
      const s = clamp((now - f.cancelWall) / 240, 0, 1);
      const p = clamp((now - f.spawnWall) / f.fallMs, 0, 1);
      const e = p * p;
      const x = f.sx + (f.x - f.sx) * e;
      const y = f.sy + (f.y - f.sy) * e;
      const sc = (0.34 + 0.66 * e) * (1 - s);
      ctx.globalAlpha = (1 - s) * 0.9;
      this.blitStar(ctx, x, y, sc * V.size, f.rot, 0, V.glow);
      ctx.globalAlpha = 1;
      return;
    }

    let x, y, scale, alpha, mix, rot, squash = 1;

    if (now < f.impactWall) {
      /* ---- FALLING: perspective descent toward the water plane ---- */
      const p = clamp((now - f.spawnWall) / f.fallMs, 0, 1);
      const e = p * p;                                    // acceleration
      const ez = easeOutCubic(p);
      x = f.sx + (f.x - f.sx) * e;
      y = f.sy + (f.y - f.sy) * e;
      scale = 0.34 + 0.66 * ez;                           // grows as it nears
      alpha = 1;
      mix = 0;
      rot = f.rot + p * f.rotV * 2;

      // shadow cast on the water, converging under the star
      const gsh = (1 - p * 0.55) * scale;
      const sw = V.size * 3.0 * gsh;
      ctx.globalAlpha = 0.55 * (1 - p * 0.35);
      ctx.drawImage(S.shadow, f.x - sw / 2, f.y - sw * 0.30, sw, sw * 0.62);
      ctx.globalAlpha = 1;

    } else if (now < f.impactWall + f.penMs) {
      /* ---- SURFACE PENETRATION: squeezed at the meniscus ---- */
      const p = clamp((now - f.impactWall) / f.penMs, 0, 1);
      x = f.x;
      y = f.y + 3 * p;
      scale = 1 - 0.18 * p;
      alpha = 1 - 0.25 * p;
      mix = 0.25 * p;
      rot = f.rot + f.rotV * 2;
      squash = 1 - 0.45 * p;                              // flattened by the surface

      // bright meniscus ring
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.75;
      ctx.strokeStyle = 'rgba(255,244,220,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, V.size * (1.1 + 2.6 * p), 0, TAU);
      ctx.stroke();
      ctx.restore();

    } else {
      /* ---- SINKING: cools, shrinks, light absorbed by depth ---- */
      const p = clamp((now - f.impactWall - f.penMs) / f.sinkMs, 0, 1);
      const ez = p * p * (3 - 2 * p);
      x = f.x + (REDUCED ? 0 : Math.sin(p * Math.PI * 2 + f.phase) * 1.6);
      y = f.y + 9 + 26 * ez;
      scale = (1 - 0.18) * (1 - 0.52 * ez);
      alpha = f.temp ? 0.9 * (1 - p) : 0.9;
      mix = ez;
      rot = f.rot + f.rotV * 2;
    }

    const breathe = REDUCED ? 1 : 1 + 0.06 * Math.sin(now * 0.012 + f.phase);
    const accentScale = f.accent ? 1.12 : 1;
    const accentGlow = f.accent ? 1.25 : 1;
    this.blitStar(ctx, x, y, scale * breathe * V.size * accentScale,
                  rot, mix, V.glow * alpha * accentGlow, squash);
  },

  blitStar(ctx, x, y, r, rot, mix, glow, squash) {
    const S = this.spr;
    const sq = squash || 1;
    // halo
    const gr = r * (4.6 - 1.6 * mix) * glow;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(mix < 0.5 ? S.glow : S.glowCool, x - gr, y - gr * sq, gr * 2, gr * 2 * sq);
    // starburst flare (warm only, fades as it cools)
    if (mix < 0.85 && !REDUCED) {
      const fs = r * 7.5 * (1 - mix * 0.8) * glow;
      ctx.globalAlpha = 0.5 * (1 - mix);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot * 0.5);
      ctx.drawImage(S.flare, -fs / 2, -fs / 2, fs, fs);
      ctx.restore();
    }
    // star body: gold → cool blue cross-fade
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, sq);
    const sz = r * 3.1;
    if (mix < 0.99) {
      ctx.globalAlpha = 1 - mix;
      ctx.drawImage(S.gold, -sz / 2, -sz / 2, sz, sz);
    }
    if (mix > 0.01) {
      ctx.globalAlpha = mix;
      ctx.drawImage(S.blue, -sz / 2, -sz / 2, sz, sz);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },

  drawFlash(ctx, fl, now) {
    const s = (now - fl.born) / fl.life;
    if (s < 0 || s > 1) return;
    const e = 1 - Math.pow(1 - s, 2);
    const a = (1 - s) * (1 - s);
    const r = fl.contract
      ? fl.rmax * (1 - 0.62 * e)
      : fl.rmax * (0.25 + 0.9 * e);
    const rgb = fl.cool ? '167,216,236' : '255,240,205';
    ctx.save();
    if (fl.flare) {
      ctx.globalAlpha = a * 0.65;
      const fs = r * 2.6;
      ctx.drawImage(this.spr.flare, fl.x - fs / 2, fl.y - fs / 2, fs, fs);
    } else {
      ctx.globalAlpha = a * 0.32;
      const fs = r * 1.2;
      ctx.drawImage(this.spr.flare, fl.x - fs / 2, fl.y - fs / 2, fs, fs);
    }
    ctx.globalAlpha = a * (fl.cool ? 0.55 : 0.38);
    ctx.strokeStyle = `rgba(${rgb},0.8)`;
    ctx.lineWidth = fl.cool ? 1.4 : 1.1;
    ctx.beginPath(); ctx.arc(fl.x, fl.y, r, 0, TAU); ctx.stroke();
    ctx.restore();
  },

  drawDroplets(ctx, now) {
    ctx.save();
    for (const d of this.droplets) {
      const s = (now - d.born) / d.life;
      if (s < 0 || s > 1) continue;
      ctx.globalAlpha = (1 - s) * 0.7;
      ctx.fillStyle = '#FFE7B1';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (1 - s * 0.5), 0, TAU); ctx.fill();
    }
    ctx.restore();
  },
};
