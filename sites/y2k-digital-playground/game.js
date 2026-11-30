/* Y2K DIGITAL PLAYGROUND — runtime, rendering, input, and game logic. */
  (() => {
    'use strict';

    const { modes: MODES, modeOrder: MODE_ORDER, guide: GUIDE, help: HELP } = window.Y2K_CONFIG;
    const { marbleTargets: MARBLE_TARGETS, dropGoal: DROP_GOAL, dropTypes: DROP_TYPES, collectGoal: COLLECT_GOAL, collectTime: COLLECT_TIME } = window.Y2K_CONFIG.tuning;

    const $ = (id) => document.getElementById(id);
    const canvas = $('gameCanvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    const TAU = Math.PI * 2;
    const WORLD_W = 1000;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    const MAX_PARTICLES = lowPower ? 70 : 150;
    const view = { w: WORLD_W, h: 620, scale: 1, ox: 0, oy: 0, dpr: 1, cssW: 0, cssH: 0 };
    const keys = new Set();
    const pointer = { down: false, start: null, current: null, id: null };




    const settings = { power: 1, speed: 1, density: 1 };
    let currentMode = null;
    let gameState = 'idle';
    let score = 0;
    let elapsed = 0;
    let particles = [];
    let rings = [];
    let floaters = [];
    let marble = null;
    let maze = null;
    let drop = null;
    let collectGame = null;
    let toastTimer = 0;
    let lastBounceSound = 0;
    let finishCountStart = 0;
    let finishCountFrom = 0;
    let helpWasPlaying = false;
    let hintTimer = 0;
    let hintUntil = 0;
    let hudTick = 0;

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const rand = (a, b) => a + Math.random() * (b - a);
    const pad = (n, len = 6) => String(Math.max(0, Math.floor(n))).padStart(len, '0');
    const formatTime = (seconds) => {
      const s = Math.max(0, Math.floor(seconds));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    function mulberry32(seed) {
      return function () {
        let t = seed += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    function roundedPath(c, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      c.beginPath(); c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr); c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr); c.arcTo(x, y, x + w, y, rr); c.closePath();
    }

    /* Synthesized audio. Nothing is created until the user enables sound. */
    const audio = {
      ctx: null, master: null, enabled: false,
      ensure() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return false;
          this.ctx = new AudioCtx();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.enabled ? .16 : 0;
          this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return true;
      },
      toggle() {
        this.enabled = !this.enabled;
        if (this.enabled && !this.ensure()) this.enabled = false;
        if (this.master) this.master.gain.setTargetAtTime(this.enabled ? .16 : 0, this.ctx.currentTime, .02);
        if (this.enabled) this.play('ui');
        updateSoundUI();
      },
      tone(freq, endFreq, duration, type = 'sine', volume = .5, delay = 0) {
        if (!this.enabled || !this.ensure()) return;
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        gain.gain.setValueAtTime(.0001, now);
        gain.gain.exponentialRampToValueAtTime(volume, now + .008);
        gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
        osc.connect(gain); gain.connect(this.master); osc.start(now); osc.stop(now + duration + .02);
      },
      play(type) {
        if (!this.enabled) return;
        if (type === 'ui') this.tone(520, 760, .08, 'sine', .35);
        if (type === 'launch') this.tone(170, 520, .18, 'triangle', .55);
        if (type === 'bounce') this.tone(260, 130, .07, 'sine', .28);
        if (type === 'collect') { this.tone(660, 880, .1, 'triangle', .42); this.tone(990, 1320, .13, 'sine', .28, .06); }
        if (type === 'bad') this.tone(150, 65, .2, 'square', .22);
        if (type === 'step') this.tone(340, 420, .035, 'sine', .1);
        if (type === 'win') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 1.01, .32, 'triangle', .34, i * .11));
      }
    };
    function updateSoundUI() {
      $('soundToggle').setAttribute('aria-pressed', String(audio.enabled));
      $('soundToggle').setAttribute('aria-label', audio.enabled ? '关闭声音' : '开启声音');
      $('soundIcon').setAttribute('href', audio.enabled ? '#i-sound' : '#i-muted');
      $('soundLabel').textContent = audio.enabled ? 'SOUND ON' : 'SOUND OFF';
    }

    function burst(x, y, color, count = 12, speed = 150) {
      const amount = Math.min(count, MAX_PARTICLES - particles.length);
      for (let i = 0; i < amount; i++) {
        const a = rand(0, TAU), v = rand(speed * .35, speed), life = rand(.35, .8);
        particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, size: rand(2, 5.5), color, spin: rand(-6, 6), angle: rand(0, TAU) });
      }
    }
    function ring(x, y, color, maxR = 55, life = .5) { rings.push({ x, y, r: 5, maxR, life, maxLife: life, color }); }
    function floater(x, y, text, color = '#36536B') { floaters.push({ x, y, text, color, life: .9, maxLife: .9 }); }
    function updateEffects(dt) {
      particles.forEach(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(.12, dt); p.vy = p.vy * Math.pow(.18, dt) + 65 * dt; p.angle += p.spin * dt; });
      particles = particles.filter(p => p.life > 0);
      rings.forEach(r => { r.life -= dt; const t = 1 - r.life / r.maxLife; r.r = lerp(5, r.maxR, 1 - Math.pow(1 - t, 3)); });
      rings = rings.filter(r => r.life > 0);
      floaters.forEach(f => { f.life -= dt; f.y -= 42 * dt; });
      floaters = floaters.filter(f => f.life > 0);
    }
    function toast(text, duration = 1900) {
      const el = $('toast'); el.textContent = text; el.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), duration);
    }

    /* Canvas world: fixed width, adaptive height for portrait screens. */
    const backdrop = document.createElement('canvas');
    const bctx = backdrop.getContext('2d');
    const bubbles = Array.from({ length: lowPower ? 10 : 20 }, (_, i) => ({ x: (i * 137.51) % WORLD_W, y: (i * 83.73) % 700, r: 3 + (i * 7 % 15), speed: 7 + (i % 5) * 4, phase: i * 1.7 }));
    function buildBackdrop() {
      backdrop.width = WORLD_W; backdrop.height = Math.ceil(view.h);
      const h = view.h, g = bctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#F2FDFF'); g.addColorStop(.48, '#DDF5FA'); g.addColorStop(1, '#C7EBF3');
      bctx.fillStyle = g; bctx.fillRect(0, 0, WORLD_W, h);
      const glow = bctx.createRadialGradient(500, h * .38, 20, 500, h * .38, 560);
      glow.addColorStop(0, 'rgba(255,255,255,.92)'); glow.addColorStop(.45, 'rgba(255,255,255,.28)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      bctx.fillStyle = glow; bctx.fillRect(0, 0, WORLD_W, h);
      const horizon = h * .4;
      bctx.save(); bctx.strokeStyle = 'rgba(54,83,107,.085)'; bctx.lineWidth = 1;
      for (let i = -12; i <= 12; i++) { bctx.beginPath(); bctx.moveTo(500 + i * 24, horizon); bctx.lineTo(500 + i * 115, h); bctx.stroke(); }
      for (let i = 0; i < 15; i++) { const t = i / 14, y = horizon + Math.pow(t, 2.25) * (h - horizon); bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(WORLD_W, y); bctx.stroke(); }
      bctx.restore();
      bctx.save(); bctx.translate(500, h * .43); bctx.scale(1, .32); bctx.strokeStyle = 'rgba(255,255,255,.58)'; bctx.lineWidth = 2;
      [190, 285, 390].forEach(r => { bctx.beginPath(); bctx.arc(0, 0, r, 0, TAU); bctx.stroke(); }); bctx.restore();
    }
    function resizeCanvas() {
      const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
      if (!cssW || !cssH) return;
      view.cssW = cssW; view.cssH = cssH;
      view.dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
      canvas.width = Math.round(cssW * view.dpr); canvas.height = Math.round(cssH * view.dpr);
      const aspect = cssW / cssH;
      if (aspect < 1.25) { view.scale = cssW / WORLD_W; view.h = cssH / view.scale; view.ox = 0; view.oy = 0; }
      else { view.scale = Math.min(cssW / WORLD_W, cssH / 620); view.h = 620; view.ox = (cssW - WORLD_W * view.scale) / 2; view.oy = (cssH - 620 * view.scale) / 2; }
      buildBackdrop();
      if (marble && !marble.launched) { marble.x = marble.padX; marble.y = view.h - 78; marble.vy = 0; marble.vx = 0; marble.draggingPad = false; }
      if (maze) layoutMaze(true);
    }
    function canvasPoint(e) { const rect = canvas.getBoundingClientRect(); return { x: (e.clientX - rect.left - view.ox) / view.scale, y: (e.clientY - rect.top - view.oy) / view.scale }; }

    function drawBackdrop(t) {
      ctx.drawImage(backdrop, 0, 0);
      bubbles.forEach((b, i) => {
        const y = ((b.y - t * b.speed) % (view.h + 100) + view.h + 100) % (view.h + 100) - 50;
        const x = b.x + Math.sin(t * .35 + b.phase) * 15;
        const g = ctx.createRadialGradient(x - b.r * .3, y - b.r * .35, 0, x, y, b.r);
        g.addColorStop(0, 'rgba(255,255,255,.82)'); g.addColorStop(.22, 'rgba(255,255,255,.16)'); g.addColorStop(.75, 'rgba(139,216,238,.08)'); g.addColorStop(1, 'rgba(255,255,255,.5)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.68)'; ctx.lineWidth = 1; ctx.stroke();
        if (i % 3 === 0) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(x - b.r * .32, y - b.r * .36, Math.max(1, b.r * .1), 0, TAU); ctx.fill(); }
      });
    }
    function drawSparkle(x, y, r, color = 'rgba(255,255,255,.95)', rotation = 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.fillStyle = color; ctx.beginPath();
      ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * .16, -r * .16, r, 0); ctx.quadraticCurveTo(r * .16, r * .16, 0, r);
      ctx.quadraticCurveTo(-r * .16, r * .16, -r, 0); ctx.quadraticCurveTo(-r * .16, -r * .16, 0, -r); ctx.fill(); ctx.restore();
    }
    function chromeBall(x, y, r, hue = 'blue') {
      ctx.save(); ctx.shadowColor = 'rgba(54,83,107,.24)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
      const palettes = { blue: ['#ffffff','#dff7ff','#8fc9dd','#527c94','#eafcff','#6d93a7'], lilac: ['#ffffff','#f1ebff','#c9b9e8','#7e72a0','#f7f2ff','#9588b8'], mint: ['#ffffff','#eafff9','#9be5d2','#579b8c','#f2fffc','#75b5a7'] };
      const p = palettes[hue] || palettes.blue, g = ctx.createRadialGradient(x - r * .35, y - r * .42, r * .04, x, y, r * 1.08);
      g.addColorStop(0, p[0]); g.addColorStop(.18, p[1]); g.addColorStop(.48, p[2]); g.addColorStop(.72, p[3]); g.addColorStop(.86, p[4]); g.addColorStop(1, p[5]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.ellipse(x - r * .32, y - r * .42, r * .22, r * .12, -.6, 0, TAU); ctx.fill(); ctx.restore();
    }
    function drawCrystal(x, y, r, t = 0, alpha = 1) {
      ctx.save(); ctx.translate(x, y + Math.sin(t * 2.2 + x) * 3); ctx.rotate(Math.sin(t + x) * .08); ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.25, '#bcefff'); g.addColorStop(.52, '#c9b9e8'); g.addColorStop(.76, '#9be5d2'); g.addColorStop(1, '#ffffff');
      ctx.shadowColor = 'rgba(139,216,238,.85)'; ctx.shadowBlur = 18; ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(0, -r * 1.25); ctx.lineTo(r * .72, -r * .2); ctx.lineTo(r * .48, r * .8); ctx.lineTo(0, r * 1.2); ctx.lineTo(-r * .55, r * .65); ctx.lineTo(-r * .75, -r * .25); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 1.25); ctx.lineTo(0, r * 1.2); ctx.moveTo(-r * .75, -r * .25); ctx.lineTo(r * .72, -r * .2); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke(); ctx.restore();
    }
    function drawCD(x, y, r, rotation = 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rotation);
      const g = ctx.createConicGradient(rotation, 0, 0);
      g.addColorStop(0, '#fff'); g.addColorStop(.12, '#a8dce9'); g.addColorStop(.25, '#d6c9ed'); g.addColorStop(.38, '#fff'); g.addColorStop(.52, '#9bdccd'); g.addColorStop(.68, '#eaf8ff'); g.addColorStop(.82, '#c9b9e8'); g.addColorStop(1, '#fff');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
      ctx.fillStyle = '#dff5fa'; ctx.beginPath(); ctx.arc(0, 0, r * .22, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(54,83,107,.25)'; ctx.beginPath(); ctx.arc(0, 0, r * .3, 0, TAU); ctx.stroke(); ctx.restore();
    }
    function drawMiniToy(kind, x, y, r, t) {
      if (kind === 'cd') drawCD(x, y, r, t * .8);
      else if (kind === 'crystal') drawCrystal(x, y, r * .7, t);
      else if (kind === 'star') drawSparkle(x, y, r, '#ffffff', t * .4);
      else chromeBall(x, y, r, kind === 'pearl' ? 'lilac' : 'mint');
    }
    function drawEffects() {
      rings.forEach(r => { const a = clamp(r.life / r.maxLife, 0, 1); ctx.save(); ctx.globalAlpha = a * .75; ctx.strokeStyle = r.color; ctx.lineWidth = 2 + a * 2; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke(); ctx.restore(); });
      particles.forEach(p => { ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.fillStyle = p.color; ctx.beginPath(); ctx.roundRect(-p.size / 2, -p.size / 2, p.size, p.size, 1); ctx.fill(); ctx.restore(); });
      floaters.forEach(f => { ctx.save(); ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1); ctx.fillStyle = f.color; ctx.font = '800 17px Consolas, monospace'; ctx.textAlign = 'center'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8; ctx.fillText(f.text, f.x, f.y); ctx.restore(); });
    }
    function drawLandingScene(t) {
      ctx.save(); const y = view.h - 82;
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(500, y + 28, 280, 48, 0, 0, TAU); ctx.fill();
      const g = ctx.createLinearGradient(220, 0, 780, 0);
      g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(.25, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(125,165,184,.5)'); g.addColorStop(.75, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,.2)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(500, y, 285, 52, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(500, y, 285, 52, 0, 0, TAU); ctx.stroke(); ctx.restore();
      if (!reducedMotion) {
        drawMiniToy('bubble', 180 + Math.sin(t * .5) * 12, view.h * .57 + Math.cos(t * .7) * 16, 19, t);
        drawMiniToy('cd', 825 + Math.sin(t * .4) * 10, view.h * .6 + Math.sin(t * .6) * 12, 26, t);
        drawSparkle(760, view.h * .28 + Math.sin(t) * 8, 13, 'rgba(255,255,255,.9)', t * .2);
      }
    }

    /* ---------------- MARBLE: slingshot physics ---------------- */

    function marbleY(ny) { return 118 + ny * Math.max(160, view.h - 285); }
    function initMarble() {
      marble = {
        x: 500, padX: 500, y: view.h - 78, vx: 0, vy: 0, r: 14, launched: false, dragging: false, draggingPad: false, padHover: false,
        dragStart: null, dragCurrent: null, padStartX: 0, padOriginX: 500, aimAngle: -Math.PI / 2, aimPower: .68,
        collected: 0, shots: 0, bounces: 0, rest: 0, age: 0, trail: [],
        targets: MARBLE_TARGETS.map((p, i) => ({ x: p.nx * WORLD_W, y: marbleY(p.ny), id: i, collected: false })),
        bumpers: [{ nx: .16, ny: .68, r: 27 }, { nx: .84, ny: .68, r: 27 }, { nx: .50, ny: .56, r: 22, boost: true }]
      };
    }
    function launchMarble(angle, power) {
      if (!marble || marble.launched || gameState !== 'playing') return;
      const p = clamp(power, .08, 1), speed = (390 + p * 790) * settings.power;
      marble.vx = Math.cos(angle) * speed; marble.vy = Math.sin(angle) * speed;
      marble.launched = true; marble.dragging = false; marble.age = 0; marble.rest = 0; marble.shots++; marble.trail = [];
      burst(marble.x, marble.y, 'rgba(255,255,255,.95)', 10, 110); audio.play('launch');
    }
    function respawnMarble() {
      marble.x = marble.padX; marble.y = view.h - 78; marble.vx = 0; marble.vy = 0; marble.launched = false; marble.rest = 0; marble.age = 0; marble.trail = []; marble.bounces = 0;
      marble.dragging = false; marble.draggingPad = false; marble.padHover = false; marble.dragStart = null; marble.dragCurrent = null;
      marble.aimAngle = -Math.PI / 2; marble.aimPower = .68; toast('READY · 拖拽弹珠发射，拖动托盘调整位置', 1400);
    }
    function bounceFx(x, y) {
      const now = performance.now(); if (now - lastBounceSound > 75) { audio.play('bounce'); lastBounceSound = now; }
      burst(x, y, 'rgba(255,255,255,.9)', 4, 75);
    }
    function updateMarble(dt) {
      if (!marble || !marble.launched) return;
      marble.age += dt;
      const steps = 3, step = dt / steps;
      for (let s = 0; s < steps; s++) {
        marble.vy += 430 * step; marble.x += marble.vx * step; marble.y += marble.vy * step;
        const left = 72 + marble.r, right = WORLD_W - 72 - marble.r, top = 92 + marble.r, bottom = view.h - 42 - marble.r;
        if (marble.x < left) { marble.x = left; marble.vx = Math.abs(marble.vx) * .90; bounceFx(marble.x, marble.y); }
        if (marble.x > right) { marble.x = right; marble.vx = -Math.abs(marble.vx) * .90; bounceFx(marble.x, marble.y); }
        if (marble.y < top) { marble.y = top; marble.vy = Math.abs(marble.vy) * .88; bounceFx(marble.x, marble.y); }
        if (marble.y > bottom) {
          marble.y = bottom; const impact = Math.abs(marble.vy);
          marble.vy = -Math.max(impact * .82, 310); marble.vx *= .992; marble.bounces++;
          if (marble.bounces % 5 === 0) { score += 50; floater(marble.x, marble.y - 24, `BOUNCE ×${marble.bounces}`, '#5c8fa3'); }
          bounceFx(marble.x, marble.y);
        }
        marble.bumpers.forEach(b => {
          const bx = b.nx * WORLD_W, by = marbleY(b.ny), dx = marble.x - bx, dy = marble.y - by, d = Math.hypot(dx, dy), min = marble.r + b.r;
          if (d < min && d > 0) {
            const nx = dx / d, ny = dy / d; marble.x = bx + nx * min; marble.y = by + ny * min;
            const dot = marble.vx * nx + marble.vy * ny;
            if (dot < 0) {
              const restitution = b.boost ? 2.18 : 1.92;
              marble.vx -= restitution * dot * nx; marble.vy -= restitution * dot * ny;
              if (b.boost) { score += 25; floater(bx, by - 34, 'BOOST +25', '#579b8c'); burst(bx, by, '#9be5d2', 12, 150); }
              bounceFx(marble.x, marble.y);
            }
          }
        });
        marble.targets.forEach(target => {
          if (!target.collected && distance(marble, target) < marble.r + 19) {
            target.collected = true; marble.collected++; score += 100;
            burst(target.x, target.y, '#ffffff', 20, 190); burst(target.x, target.y, '#9be5d2', 10, 130);
            ring(target.x, target.y, '#8bd8ee', 70); floater(target.x, target.y - 20, '+100'); audio.play('collect');
            if (marble.collected >= marble.targets.length) completeGame();
          }
        });
      }
      marble.trail.unshift({ x: marble.x, y: marble.y }); if (marble.trail.length > 10) marble.trail.pop();
      const speed = Math.hypot(marble.vx, marble.vy); if (speed < 45) marble.rest += dt; else marble.rest = 0;
      if (marble.rest > .65 || marble.age > 12) respawnMarble();
    }
    function drawMarble(t) {
      const top = 92, bottom = view.h - 42;
      ctx.save(); roundedPath(ctx, 72, top, WORLD_W - 144, bottom - top, 30);
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(54,83,107,.18)'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(54,83,107,.12)';
      ctx.beginPath(); ctx.moveTo(500, top + 25); ctx.lineTo(500, bottom - 25); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      marble.bumpers.forEach((b, i) => {
        const x = b.nx * WORLD_W, y = marbleY(b.ny);
        ctx.save(); ctx.shadowColor = b.boost ? 'rgba(155,229,210,.9)' : 'rgba(139,216,238,.7)'; ctx.shadowBlur = b.boost ? 24 : 18;
        const g = ctx.createRadialGradient(x - 8, y - 10, 2, x, y, b.r);
        if (b.boost) { g.addColorStop(0, '#fff'); g.addColorStop(.4, '#eafff9'); g.addColorStop(.78, '#9be5d2'); g.addColorStop(1, '#579b8c'); }
        else { g.addColorStop(0, '#fff'); g.addColorStop(.45, '#d8f4fa'); g.addColorStop(.8, '#8fc9dd'); g.addColorStop(1, '#6e98ac'); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = b.boost ? 'rgba(87,155,140,.5)' : 'rgba(54,83,107,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, b.r - 7, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(54,83,107,.6)'; ctx.font = b.boost ? '700 7px Consolas, monospace' : '700 9px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText(b.boost ? 'BOOST' : `0${i + 1}`, x, y + 3); ctx.restore();
      });
      marble.targets.forEach((target, i) => {
        if (target.collected) return;
        ctx.save(); ctx.globalAlpha = .25 + Math.sin(t * 2 + i) * .08; ctx.strokeStyle = '#8bd8ee'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(target.x, target.y, 29 + Math.sin(t * 2 + i) * 3, 0, TAU); ctx.stroke(); ctx.restore();
        drawCrystal(target.x, target.y, 17, t + i);
      });
      const ly = view.h - 78, padX = marble.padX, padActive = marble.draggingPad || marble.padHover;
      ctx.save(); ctx.fillStyle = 'rgba(54,83,107,.14)'; ctx.beginPath(); ctx.ellipse(padX, ly + 23, 54, 12, 0, 0, TAU); ctx.fill();
      if (padActive) { ctx.shadowColor = 'rgba(155,229,210,.95)'; ctx.shadowBlur = 20; }
      const lg = ctx.createLinearGradient(padX - 60, 0, padX + 60, 0); lg.addColorStop(0, '#8ba9b9'); lg.addColorStop(.25, '#fff'); lg.addColorStop(.55, '#b6ced9'); lg.addColorStop(.8, '#fff'); lg.addColorStop(1, '#7e9dac');
      ctx.fillStyle = lg; roundedPath(ctx, padX - 54, ly + 10, 108, 17, 8); ctx.fill(); ctx.strokeStyle = padActive ? '#9be5d2' : 'rgba(255,255,255,.9)'; ctx.lineWidth = padActive ? 2.5 : 1; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(54,83,107,.38)'; [-30, 0, 30].forEach(gx => { ctx.beginPath(); ctx.arc(padX + gx, ly + 18.5, 1.7, 0, TAU); ctx.fill(); });
      ctx.fillStyle = 'rgba(54,83,107,.52)'; ctx.font = '700 8px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText('↔ DRAG TRAY', padX, ly + 39); ctx.restore();
      if (!marble.launched) {
        let angle = marble.aimAngle, power = marble.aimPower;
        if (marble.dragging && marble.dragStart && marble.dragCurrent) {
          const dx = marble.dragStart.x - marble.dragCurrent.x, dy = marble.dragStart.y - marble.dragCurrent.y, len = Math.hypot(dx, dy);
          if (len > 5) angle = Math.atan2(dy, dx); power = clamp(len / 145, 0, 1);
        }
        const len = 60 + power * 150;
        ctx.save(); ctx.setLineDash([3, 9]); ctx.lineWidth = 2; ctx.strokeStyle = `rgba(54,83,107,${.25 + power * .45})`;
        ctx.beginPath(); ctx.moveTo(marble.x, marble.y); ctx.lineTo(marble.x + Math.cos(angle) * len, marble.y + Math.sin(angle) * len); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(marble.x + Math.cos(angle) * len, marble.y + Math.sin(angle) * len, 5, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(54,83,107,.18)'; roundedPath(ctx, padX - 76, ly + 47, 152, 6, 3); ctx.fill(); ctx.fillStyle = '#36536b'; roundedPath(ctx, padX - 76, ly + 47, 152 * power, 6, 3); ctx.fill();
        ctx.fillStyle = 'rgba(54,83,107,.65)'; ctx.font = '700 9px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText(`POWER ${Math.round(power * 100)}%`, padX, ly + 69); ctx.restore();
      } else {
        marble.trail.forEach((p, i) => { ctx.save(); ctx.globalAlpha = (1 - i / marble.trail.length) * .18; chromeBall(p.x, p.y, marble.r * (1 - i / 16)); ctx.restore(); });
      }
      chromeBall(marble.x, marble.y, marble.r);
      ctx.save(); ctx.fillStyle = 'rgba(54,83,107,.45)'; ctx.font = '700 9px Consolas, monospace'; ctx.textAlign = 'left'; ctx.fillText(`SHOT ${pad(marble.shots, 2)}`, 88, top + 25); ctx.textAlign = 'right'; ctx.fillText(`${marble.collected} / ${marble.targets.length} CRYSTALS`, WORLD_W - 88, top + 25); ctx.restore();
    }

    /* ---------------- MAZE: generated transparent labyrinth ---------------- */
    const MAZE_COLS = 15, MAZE_ROWS = 11;
    let mazeGeo = { cell: 40, ox: 170, oy: 70 };
    function generateMaze() {
      const rng = mulberry32((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
      const cells = Array.from({ length: MAZE_ROWS }, (_, r) => Array.from({ length: MAZE_COLS }, (_, c) => ({ c, r, walls: [true, true, true, true], visited: false })));
      const stack = [{ c: 0, r: 0 }]; cells[0][0].visited = true;
      const dirs = [[0,-1],[1,0],[0,1],[-1,0]];
      while (stack.length) {
        const cur = stack[stack.length - 1];
        const options = dirs.map((d, i) => ({ d, i, nc: cur.c + d[0], nr: cur.r + d[1] })).filter(o => o.nc >= 0 && o.nc < MAZE_COLS && o.nr >= 0 && o.nr < MAZE_ROWS && !cells[o.nr][o.nc].visited);
        if (!options.length) { stack.pop(); continue; }
        const next = options[Math.floor(rng() * options.length)];
        cells[cur.r][cur.c].walls[next.i] = false; cells[next.nr][next.nc].walls[(next.i + 2) % 4] = false;
        cells[next.nr][next.nc].visited = true; stack.push({ c: next.nc, r: next.nr });
      }
      for (let r = 1; r < MAZE_ROWS - 1; r++) for (let c = 1; c < MAZE_COLS - 1; c++) {
        if (rng() < .1) { cells[r][c].walls[1] = false; cells[r][c + 1].walls[3] = false; }
      }
      const queue = [{ c: 0, r: 0, path: [{ c: 0, r: 0 }] }], seen = new Set(['0,0']);
      let solution = [];
      while (queue.length) {
        const node = queue.shift();
        if (node.c === MAZE_COLS - 1 && node.r === MAZE_ROWS - 1) { solution = node.path; break; }
        dirs.forEach((d, i) => {
          if (cells[node.r][node.c].walls[i]) return;
          const nc = node.c + d[0], nr = node.r + d[1], key = `${nc},${nr}`;
          if (nc < 0 || nc >= MAZE_COLS || nr < 0 || nr >= MAZE_ROWS || seen.has(key)) return;
          seen.add(key); queue.push({ c: nc, r: nr, path: [...node.path, { c: nc, r: nr }] });
        });
      }
      const crystalIndices = [.22, .43, .64, .82].map(f => solution[Math.floor((solution.length - 1) * f)] || solution[0]);
      const crystals = crystalIndices.map((p, i) => ({ c: p.c, r: p.r, id: i, collected: false }));
      maze = { cells, crystals, hoverDir: null, autoDir: null, player: { c: 0, r: 0, fromC: 0, fromR: 0, x: 0, y: 0, progress: 1, moving: false }, exit: { c: MAZE_COLS - 1, r: MAZE_ROWS - 1 }, moves: 0 };
      layoutMaze(true);
    }
    function layoutMaze(snap = false) {
      if (!maze) return;
      const cell = Math.min(48, (WORLD_W - 90) / MAZE_COLS, (view.h - 150) / MAZE_ROWS);
      mazeGeo = { cell, ox: (WORLD_W - cell * MAZE_COLS) / 2, oy: 76 + (view.h - 150 - cell * MAZE_ROWS) / 2 };
      const p = maze.player;
      if (snap) { p.x = mazeGeo.ox + (p.c + .5) * cell; p.y = mazeGeo.oy + (p.r + .5) * cell; }
    }
    function mazeCenter(c, r) { return { x: mazeGeo.ox + (c + .5) * mazeGeo.cell, y: mazeGeo.oy + (r + .5) * mazeGeo.cell }; }
    function startMazeStep(dir) {
      if (!maze || gameState !== 'playing') return false;
      const deltas = { up: [0,-1], right: [1,0], down: [0,1], left: [-1,0] }, d = deltas[dir]; if (!d) return false;
      const p = maze.player, nc = p.c + d[0], nr = p.r + d[1], wallIndex = { up: 0, right: 1, down: 2, left: 3 }[dir];
      if (nc < 0 || nc >= MAZE_COLS || nr < 0 || nr >= MAZE_ROWS || maze.cells[p.r][p.c].walls[wallIndex]) { maze.autoDir = null; burst(p.x, p.y, 'rgba(54,83,107,.25)', 3, 45); return false; }
      p.fromC = p.c; p.fromR = p.r; p.c = nc; p.r = nr; p.progress = 0; p.moving = true; maze.moves++; audio.play('step'); return true;
    }
    function requestMazeMove(dir) {
      if (!maze || gameState !== 'playing') return;
      maze.autoDir = dir;
      if (!maze.player.moving) startMazeStep(dir);
    }
    function updateMaze(dt) {
      if (!maze) return;
      const p = maze.player; if (!p.moving) return;
      p.progress = Math.min(1, p.progress + dt * 7.2 * settings.speed);
      const from = mazeCenter(p.fromC, p.fromR), to = mazeCenter(p.c, p.r);
      const e = p.progress < .5 ? 2 * p.progress * p.progress : 1 - Math.pow(-2 * p.progress + 2, 2) / 2;
      p.x = lerp(from.x, to.x, e); p.y = lerp(from.y, to.y, e);
      if (p.progress >= 1) {
        p.moving = false; p.x = to.x; p.y = to.y;
        maze.crystals.forEach(crystal => {
          if (!crystal.collected && crystal.c === p.c && crystal.r === p.r) {
            crystal.collected = true; score += 150; const pos = mazeCenter(crystal.c, crystal.r);
            burst(pos.x, pos.y, '#ffffff', 18, 160); ring(pos.x, pos.y, '#c9b9e8', 55); floater(pos.x, pos.y - 15, '+150'); audio.play('collect');
          }
        });
        if (p.c === maze.exit.c && p.r === maze.exit.r) { maze.autoDir = null; completeGame(); return; }
        if (maze.autoDir) startMazeStep(maze.autoDir);
      }
    }
    function drawMaze(t) {
      if (!maze) return;
      const { cell, ox, oy } = mazeGeo, w = cell * MAZE_COLS, h = cell * MAZE_ROWS;
      ctx.save(); roundedPath(ctx, ox - 14, oy - 14, w + 28, h + 28, 24);
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
      for (let r = 0; r < MAZE_ROWS; r++) for (let c = 0; c < MAZE_COLS; c++) if ((r + c) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell); }
      ctx.lineCap = 'round';
      maze.cells.forEach((row, r) => row.forEach((cData, c) => {
        const x = ox + c * cell, y = oy + r * cell;
        const wall = (x1, y1, x2, y2) => {
          ctx.strokeStyle = 'rgba(54,83,107,.16)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x1, y1 + 2); ctx.lineTo(x2, y2 + 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = 'rgba(112,157,177,.58)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        };
        if (cData.walls[0]) wall(x, y, x + cell, y);
        if (cData.walls[3]) wall(x, y, x, y + cell);
        if (c === MAZE_COLS - 1 && cData.walls[1]) wall(x + cell, y, x + cell, y + cell);
        if (r === MAZE_ROWS - 1 && cData.walls[2]) wall(x, y + cell, x + cell, y + cell);
      }));
      ctx.lineCap = 'butt';
      const exit = mazeCenter(maze.exit.c, maze.exit.r);
      ctx.save(); ctx.translate(exit.x, exit.y);
      for (let i = 3; i >= 1; i--) { ctx.strokeStyle = `rgba(155,229,210,${.18 + i * .12})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, (7 + i * 6) + Math.sin(t * 2 + i) * 2, 0, TAU); ctx.stroke(); }
      const eg = ctx.createRadialGradient(-3, -4, 1, 0, 0, 15); eg.addColorStop(0, '#fff'); eg.addColorStop(.4, '#baf4e6'); eg.addColorStop(1, '#69b6a5'); ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.restore();
      maze.crystals.forEach((crystal, i) => { if (!crystal.collected) { const p = mazeCenter(crystal.c, crystal.r); drawCrystal(p.x, p.y, 12, t + i); } });
      const p = maze.player;
      if (!p.moving && gameState === 'playing') {
        const dirs = [['up',0,-1],['right',1,0],['down',0,1],['left',-1,0]];
        dirs.forEach(([dir, dx, dy], i) => {
          const a = Math.atan2(dy, dx), d = 24, active = maze.hoverDir === dir;
          ctx.save(); ctx.translate(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); ctx.rotate(a);
          ctx.fillStyle = active ? 'rgba(54,83,107,.72)' : 'rgba(54,83,107,.24)';
          ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3, -4); ctx.lineTo(-1, 0); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fill(); ctx.restore();
        });
      }
      ctx.save(); ctx.fillStyle = 'rgba(54,83,107,.12)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 14, 5, 0, 0, TAU); ctx.fill(); ctx.restore();
      chromeBall(p.x, p.y, 13, 'mint');
      ctx.save(); ctx.fillStyle = 'rgba(54,83,107,.55)'; ctx.font = '700 9px Consolas, monospace'; ctx.textAlign = 'left'; ctx.fillText('START', ox + 4, oy - 23); ctx.textAlign = 'right'; ctx.fillText('EXIT ↗', ox + w - 4, oy - 23); ctx.restore();
    }

    /* ---------------- DROP: catch falling future objects ---------------- */


    function dropTrayY() { return view.h - (view.h > 800 ? 190 : 82); }
    function initDrop() {
      drop = { x: 500, targetX: 500, y: dropTrayY(), w: 126, items: [], spawnTimer: .35, lives: 3, combo: 0, caught: 0, squash: 0, shake: 0 };
    }
    function spawnDropItem() {
      const roll = Math.random(), hazard = elapsed > 4 && roll < .15;
      if (hazard) drop.items.push({ kind: 'glitch', value: -60, r: 17, x: rand(100, 900), y: 70, vy: (155 + elapsed * 3.6) * settings.speed, rot: rand(0, TAU), spin: rand(-3, 3) });
      else {
        let pick = Math.random(), type = DROP_TYPES[0];
        for (const candidate of DROP_TYPES) { pick -= candidate.weight; if (pick <= 0) { type = candidate; break; } }
        drop.items.push({ ...type, x: rand(95, 905), y: 65, vy: (155 + elapsed * 3.6) * settings.speed * rand(.9, 1.12), rot: rand(0, TAU), spin: rand(-2.4, 2.4) });
      }
    }
    function updateDrop(dt) {
      if (!drop) return;
      const direction = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      if (direction) drop.targetX = clamp(drop.targetX + direction * 760 * dt, 80, 920);
      drop.x = lerp(drop.x, drop.targetX, 1 - Math.pow(.000001, dt));
      drop.y = dropTrayY(); drop.squash = Math.max(0, drop.squash - dt * 4.8); drop.shake = Math.max(0, drop.shake - dt * 4);
      drop.spawnTimer -= dt;
      if (drop.spawnTimer <= 0) { spawnDropItem(); drop.spawnTimer = Math.max(.34, .76 - elapsed * .006) / settings.speed; }
      for (let i = drop.items.length - 1; i >= 0; i--) {
        const item = drop.items[i]; item.y += item.vy * dt; item.rot += item.spin * dt;
        const inX = Math.abs(item.x - drop.x) < drop.w / 2 + item.r * .65;
        const inY = item.y + item.r > drop.y - 8 && item.y - item.r < drop.y + 22;
        if (inX && inY) {
          drop.items.splice(i, 1); drop.squash = 1;
          if (item.kind === 'glitch') {
            drop.lives--; drop.combo = 0; drop.shake = 1; score = Math.max(0, score + item.value);
            burst(item.x, drop.y, '#8e86a8', 18, 180); ring(item.x, drop.y, '#b8a9d6', 65); floater(item.x, drop.y - 25, '-60', '#7d6f99'); audio.play('bad');
            if (drop.lives <= 0) { failGame('能量耗尽 · 再试一次'); return; }
          } else {
            drop.combo++; drop.caught++;
            const points = Math.round(item.value * (1 + Math.min(drop.combo, 6) * .1)); score += points;
            burst(item.x, drop.y, '#ffffff', 15, 160); ring(item.x, drop.y, '#9be5d2', 52); floater(item.x, drop.y - 25, `+${points}`); audio.play('collect');
            if (score >= DROP_GOAL) { completeGame(); return; }
          }
        } else if (item.y - item.r > view.h + 30) {
          drop.items.splice(i, 1);
          if (item.kind !== 'glitch') { drop.lives--; drop.combo = 0; toast(`MISSED · 能量 -1`, 900); audio.play('bad'); if (drop.lives <= 0) { failGame('能量耗尽 · 再试一次'); return; } }
        }
      }
    }
    function drawDrop(t) {
      if (!drop) return;
      ctx.save();
      const g = ctx.createLinearGradient(300, 0, 700, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.2, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(139,216,238,.35)'); g.addColorStop(.8, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; roundedPath(ctx, 360, 58, 280, 24, 12); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
      ctx.fillStyle = 'rgba(54,83,107,.5)'; ctx.font = '700 8px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText('FUTURE DISPENSER / ∞', 500, 74); ctx.restore();
      ctx.save(); ctx.setLineDash([2, 12]); ctx.strokeStyle = 'rgba(54,83,107,.1)'; ctx.lineWidth = 1;
      for (let x = 150; x <= 850; x += 140) { ctx.beginPath(); ctx.moveTo(x, 92); ctx.lineTo(x, view.h - 40); ctx.stroke(); } ctx.restore();
      drop.items.forEach(item => {
        ctx.save(); ctx.translate(item.x, item.y); ctx.rotate(item.rot);
        if (item.kind === 'glitch') {
          ctx.fillStyle = 'rgba(112,91,139,.78)'; ctx.beginPath(); ctx.moveTo(0, -item.r); ctx.lineTo(item.r, item.r * .8); ctx.lineTo(-item.r, item.r * .65); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '900 15px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText('×', 0, 5);
        } else drawMiniToy(item.kind, 0, 0, item.r, t);
        ctx.restore();
      });
      const shake = drop.shake * Math.sin(t * 70) * 5;
      ctx.save(); ctx.translate(shake, 0);
      ctx.fillStyle = 'rgba(54,83,107,.13)'; ctx.beginPath(); ctx.ellipse(drop.x, drop.y + 30, drop.w * .56, 11, 0, 0, TAU); ctx.fill();
      const squash = drop.squash * .16, tw = drop.w * (1 + squash), th = 23 * (1 - squash);
      const tg = ctx.createLinearGradient(drop.x - drop.w / 2, 0, drop.x + drop.w / 2, 0);
      tg.addColorStop(0, 'rgba(110,153,171,.75)'); tg.addColorStop(.18, 'rgba(255,255,255,.95)'); tg.addColorStop(.5, 'rgba(155,229,210,.72)'); tg.addColorStop(.82, 'rgba(255,255,255,.95)'); tg.addColorStop(1, 'rgba(110,153,171,.75)');
      ctx.fillStyle = tg; roundedPath(ctx, drop.x - tw / 2, drop.y - th / 2, tw, th, 10); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.98)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(54,83,107,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(drop.x - tw / 2 + 8, drop.y, 12, Math.PI / 2, Math.PI * 1.5); ctx.arc(drop.x + tw / 2 - 8, drop.y, 12, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.fillStyle = 'rgba(54,83,107,.55)'; ctx.font = '700 9px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText('CATCH', drop.x, drop.y + 4); ctx.restore();
      ctx.save(); ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(54,83,107,.55)'; ctx.font = '700 9px Consolas, monospace'; ctx.fillText('ENERGY', 80, drop.y + 55);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(145 + i * 18, drop.y + 51, 5.5, 0, TAU); ctx.fillStyle = i < drop.lives ? '#8bd8ee' : 'rgba(54,83,107,.15)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(); }
      ctx.textAlign = 'right'; ctx.fillStyle = drop.combo > 1 ? '#36536b' : 'rgba(54,83,107,.4)'; ctx.fillText(drop.combo > 1 ? `COMBO ×${(1 + Math.min(drop.combo, 6) * .1).toFixed(1)}` : 'BUILD A COMBO', 920, drop.y + 55); ctx.restore();
    }

    /* ---------------- COLLECT: magnetic toy hunt ---------------- */

    function initCollect() {
      collectGame = { x: 500, y: view.h * .58, targetX: 500, targetY: view.h * .58, r: 19, toys: [], hazards: [], spawnTimer: .1, hazardTimer: 2.5, timeLeft: COLLECT_TIME, caught: 0, invulnerable: 0, trail: [] };
    }
    function spawnCollectToy() {
      const kinds = ['pearl', 'bubble', 'cd', 'star', 'crystal'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const value = kind === 'cd' ? 150 : kind === 'crystal' ? 120 : kind === 'star' ? 110 : 80;
      collectGame.toys.push({ kind, value, r: kind === 'cd' ? 19 : 15, x: rand(80, 920), y: rand(130, view.h - 150), vx: rand(-24, 24), vy: rand(-20, 20), rot: rand(0, TAU) });
    }
    function spawnCollectHazard() {
      collectGame.hazards.push({ x: rand(80, 920), y: rand(130, view.h - 150), vx: rand(-38, 38), vy: rand(-32, 32), r: 17, rot: rand(0, TAU) });
    }
    function updateCollect(dt) {
      if (!collectGame) return;
      collectGame.timeLeft -= dt; collectGame.invulnerable = Math.max(0, collectGame.invulnerable - dt);
      const directionX = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      const directionY = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
      if (directionX || directionY) {
        const len = Math.hypot(directionX, directionY) || 1;
        collectGame.targetX = clamp(collectGame.targetX + directionX / len * 470 * dt, 45, 955);
        collectGame.targetY = clamp(collectGame.targetY + directionY / len * 470 * dt, 105, view.h - 70);
      }
      collectGame.x = lerp(collectGame.x, collectGame.targetX, 1 - Math.pow(.00045, dt));
      collectGame.y = lerp(collectGame.y, collectGame.targetY, 1 - Math.pow(.00045, dt));
      collectGame.trail.unshift({ x: collectGame.x, y: collectGame.y }); if (collectGame.trail.length > 8) collectGame.trail.pop();
      collectGame.spawnTimer -= dt;
      if (collectGame.spawnTimer <= 0 && collectGame.toys.length < 8) { spawnCollectToy(); collectGame.spawnTimer = rand(.42, .7) / settings.density; }
      collectGame.hazardTimer -= dt;
      if (collectGame.hazardTimer <= 0 && collectGame.hazards.length < 4) { spawnCollectHazard(); collectGame.hazardTimer = rand(2.2, 3.6) / settings.density; }
      for (let i = collectGame.toys.length - 1; i >= 0; i--) {
        const toy = collectGame.toys[i]; toy.x += toy.vx * dt; toy.y += toy.vy * dt; toy.rot += dt * .6;
        if (toy.x < 45 || toy.x > 955) toy.vx *= -1; if (toy.y < 105 || toy.y > view.h - 70) toy.vy *= -1;
        toy.x = clamp(toy.x, 45, 955); toy.y = clamp(toy.y, 105, view.h - 70);
        if (distance(collectGame, toy) < collectGame.r + toy.r + 5) {
          collectGame.toys.splice(i, 1); collectGame.caught++; score += toy.value;
          burst(toy.x, toy.y, '#ffffff', 16, 170); ring(toy.x, toy.y, '#9be5d2', 58); floater(toy.x, toy.y - 20, `+${toy.value}`); audio.play('collect');
          if (collectGame.caught >= COLLECT_GOAL) { completeGame(); return; }
        }
      }
      collectGame.hazards.forEach(h => {
        h.x += h.vx * dt; h.y += h.vy * dt; h.rot += dt * 1.8;
        if (h.x < 45 || h.x > 955) h.vx *= -1; if (h.y < 105 || h.y > view.h - 70) h.vy *= -1;
        h.x = clamp(h.x, 45, 955); h.y = clamp(h.y, 105, view.h - 70);
        if (collectGame.invulnerable <= 0 && distance(collectGame, h) < collectGame.r + h.r - 3) {
          collectGame.invulnerable = 1.2; collectGame.timeLeft = Math.max(0, collectGame.timeLeft - 2); score = Math.max(0, score - 40);
          burst(h.x, h.y, '#b8a9d6', 20, 190); ring(collectGame.x, collectGame.y, '#c9b9e8', 75); floater(collectGame.x, collectGame.y - 30, '-2 SEC', '#7d6f99'); audio.play('bad');
        }
      });
      if (collectGame.timeLeft <= 0) failGame('时间到 · 再试一次');
    }
    function drawCollect(t) {
      if (!collectGame) return;
      ctx.save(); ctx.strokeStyle = 'rgba(54,83,107,.1)'; ctx.lineWidth = 1; ctx.setLineDash([3, 10]);
      ctx.beginPath(); ctx.arc(collectGame.x, collectGame.y, 62 + Math.sin(t * 2) * 5, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      collectGame.toys.forEach((toy, i) => {
        ctx.save(); ctx.globalAlpha = .22; ctx.strokeStyle = '#8bd8ee'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(toy.x, toy.y, toy.r + 9 + Math.sin(t * 2 + i) * 2, 0, TAU); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.translate(toy.x, toy.y); ctx.rotate(Math.sin(toy.rot) * .18); drawMiniToy(toy.kind, 0, 0, toy.r, t + i); ctx.restore();
      });
      collectGame.hazards.forEach(h => {
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.fillStyle = 'rgba(112,91,139,.72)'; ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = i % 2 ? h.r * .65 : h.r; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '900 15px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText('×', 0, 5); ctx.restore();
      });
      collectGame.trail.forEach((p, i) => { ctx.save(); ctx.globalAlpha = (1 - i / collectGame.trail.length) * .16; chromeBall(p.x, p.y, collectGame.r * (1 - i / 11), 'lilac'); ctx.restore(); });
      ctx.save(); ctx.globalAlpha = collectGame.invulnerable > 0 ? .45 + Math.sin(t * 25) * .3 : 1;
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(collectGame.x, collectGame.y, collectGame.r + 7, 0, TAU); ctx.stroke();
      chromeBall(collectGame.x, collectGame.y, collectGame.r, 'lilac');
      ctx.fillStyle = '#36536b'; ctx.font = '900 12px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText('M', collectGame.x, collectGame.y + 4); ctx.restore();
      ctx.save(); ctx.fillStyle = 'rgba(54,83,107,.5)'; ctx.font = '700 9px Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillText(collectGame.timeLeft < 6 ? `HURRY · ${collectGame.timeLeft.toFixed(1)}s` : 'DRAG ANYWHERE TO STEER', 500, view.h - 35); ctx.restore();
    }

    /* ---------------- state, HUD and completion ritual ---------------- */


    function setState(next) {
      gameState = next;
      const active = !!currentMode;
      $('startButton').disabled = !active || next === 'playing';
      $('pauseButton').disabled = !active || (next !== 'playing' && next !== 'paused');
      $('resetButton').disabled = !active;
      $('startLabel').textContent = next === 'paused' ? '继续游戏' : next === 'won' || next === 'lost' ? '再来一次' : next === 'playing' ? '游戏进行中' : '开始游戏';
      $('pauseLabel').textContent = next === 'paused' ? '继续' : '暂停';
      $('pauseIcon').setAttribute('href', next === 'paused' ? '#i-play' : '#i-pause');
      $('pauseCurtain').hidden = !(next === 'paused' && $('helpPanel').hidden);
      updateHUD();
    }
    function updateHUD() {
      $('scoreDisplay').textContent = pad(score);
      $('timerDisplay').textContent = formatTime(elapsed);
      if (!currentMode) {
        $('stageCode').textContent = 'PG—00 / SELECT';
        $('currentModeName').textContent = 'SELECT A TOY';
        return;
      }
      const mode = MODES[currentMode];
      $('stageCode').textContent = `PG—${mode.no} / ${gameState.toUpperCase()}`;
      $('currentModeName').textContent = mode.name;
      if (performance.now() < hintUntil) { $('objective').textContent = `提示 · ${GUIDE[currentMode].hint}`; return; }
      if (currentMode === 'marble' && marble) $('objective').textContent = `水晶 ${marble.collected}/5 · 连弹 ${marble.bounces}`;
      if (currentMode === 'maze' && maze) $('objective').textContent = `水晶 ${maze.crystals.filter(c => c.collected).length}/4 · 找到出口`;
      if (currentMode === 'drop' && drop) $('objective').textContent = `目标 ${Math.min(score, DROP_GOAL)}/${DROP_GOAL} · 能量 ${drop.lives}`;
      if (currentMode === 'collect' && collectGame) $('objective').textContent = `玩具 ${collectGame.caught}/${COLLECT_GOAL} · ${Math.ceil(collectGame.timeLeft)}s`;
    }
    function updateModeUI() {
      const mode = MODES[currentMode];
      document.body.dataset.mode = currentMode || '';
      document.querySelectorAll('.mode-button').forEach(btn => btn.classList.toggle('active', btn.dataset.mode === currentMode));
      $('landing').hidden = !!currentMode;
      $('ambient').hidden = !!currentMode;
      $('gameHud').hidden = !currentMode;
      $('controlDeck').hidden = !currentMode;
      $('finishOverlay').hidden = true;
      $('helpPanel').hidden = true;
      $('pauseCurtain').hidden = true;
      clearTimeout(hintTimer); hintUntil = 0; $('stageMessage').classList.remove('guide-flash');
      if (!mode) return;
      $('hudNumber').textContent = mode.no;
      $('hudModeName').textContent = mode.name;
      $('hudModeSub').textContent = mode.sub;
      $('stageMessage').textContent = mode.message;
      $('paramName').textContent = mode.param;
      $('paramLow').textContent = mode.low;
      $('paramHigh').textContent = mode.high;
      $('paramSlider').value = '100';
      $('paramValue').textContent = '1.00×';
      settings.power = settings.speed = settings.density = 1;
      $('controlCaption').textContent = currentMode === 'maze' ? 'SWIPE / D-PAD' : 'DRAG / CATCH';
    }
    function showCurrentHint() {
      if (!currentMode) return;
      const guide = GUIDE[currentMode], message = $('stageMessage');
      clearTimeout(hintTimer); hintUntil = performance.now() + 4500;
      message.textContent = `HINT · ${guide.hint}`; message.classList.add('guide-flash');
      updateHUD();
      hintTimer = setTimeout(() => {
        hintUntil = 0; message.classList.remove('guide-flash');
        message.textContent = MODES[currentMode]?.message || 'INSERT CURIOSITY...'; updateHUD();
      }, 4500);
    }
    function activateMode(mode) {
      if (mode === currentMode) {
        if (gameState === 'paused') resumeGame();
        else if (gameState === 'ready') startGame();
        return;
      }
      selectMode(mode, true);
    }
    function resetGame(autostart = false) {
      if (!currentMode) return;
      score = 0; elapsed = 0; particles = []; rings = []; floaters = []; keys.clear();
      if (currentMode === 'marble') initMarble();
      if (currentMode === 'maze') generateMaze();
      if (currentMode === 'drop') initDrop();
      if (currentMode === 'collect') initCollect();
      $('finishOverlay').hidden = true;
      $('helpPanel').hidden = true;
      setState('ready');
      if (autostart) startGame();
    }
    function selectMode(mode, autostart = false) {
      if (!MODES[mode]) return;
      currentMode = mode; updateModeUI(); resetGame(autostart);
    }
    function startGame() {
      if (!currentMode) return;
      if (gameState === 'paused') { resumeGame(); return; }
      if (gameState === 'won' || gameState === 'lost') resetGame(false);
      if (gameState !== 'ready') return;
      setState('playing'); canvas.focus({ preventScroll: true });
    }
    function pauseGame(showCurtain = true) {
      if (gameState !== 'playing') return;
      setState('paused'); $('pauseCurtain').hidden = !showCurtain;
    }
    function resumeGame() {
      if (gameState !== 'paused') return;
      setState('playing'); $('pauseCurtain').hidden = true; canvas.focus({ preventScroll: true });
    }
    function completeGame() {
      if (gameState !== 'playing') return;
      if (currentMode === 'marble') score += 250;
      if (currentMode === 'maze') score += 300 + maze.crystals.filter(c => c.collected).length * 50;
      if (currentMode === 'drop') score += 200;
      if (currentMode === 'collect') score += Math.ceil(collectGame.timeLeft) * 10;
      setState('won'); $('pauseCurtain').hidden = true; audio.play('win'); showFinish(true);
    }
    function failGame(reason) {
      if (gameState !== 'playing') return;
      setState('lost'); $('pauseCurtain').hidden = true; audio.play('bad'); showFinish(false, reason);
    }
    function showFinish(success, reason = '') {
      const overlay = $('finishOverlay');
      overlay.hidden = false; overlay.classList.toggle('lost', !success);
      $('finishKicker').textContent = success ? 'TOY COMPLETE' : 'SIGNAL INTERRUPTED';
      const titles = { marble: 'NICE<br>ORBIT!', maze: 'MAZE<br>CLEARED!', drop: 'FUTURE<br>CAUGHT!', collect: 'TOY<br>MAGNET!' };
      $('finishTitle').innerHTML = success ? titles[currentMode] : 'SIGNAL<br>LOST!';
      $('finishSubtitle').textContent = success ? '所有数字玩具已围绕水晶球重新排列。未来已被你收集。' : `${reason} 调整节奏，未来仍然等待。`;
      $('finalScore').textContent = '000000';
      $('finalMeta').textContent = success ? `${MODES[currentMode].name} / ARCHIVE UPDATED` : 'RETRY / THE FUTURE IS STILL ONLINE';
      const symbols = ['◆', '●', '✦', '▣', '✧', '●', '◆', '✦'];
      $('orbitingToys').innerHTML = symbols.map((s, i) => `<span class="orbit-toy" style="--a:${i * 45}deg;--r:clamp(125px,15vw,185px);--dur:${9 + i * .7}s;--delay:-${i * 1.3}s">${s}</span>`).join('');
      finishCountStart = performance.now(); finishCountFrom = 0;
    }
    function updateFinishCount(now) {
      if ($('finishOverlay').hidden) return;
      const t = clamp((now - finishCountStart) / 1450, 0, 1), eased = 1 - Math.pow(1 - t, 3);
      $('finalScore').textContent = pad(Math.round(lerp(finishCountFrom, score, eased)));
    }
    function returnHome() {
      currentMode = null; score = 0; elapsed = 0; particles = []; rings = []; floaters = []; keys.clear();
      updateModeUI(); setState('idle'); $('stageMessage').textContent = 'INSERT CURIOSITY...';
    }
    function openHelp() {
      if (!currentMode) return;
      const help = HELP[currentMode]; helpWasPlaying = gameState === 'playing';
      if (helpWasPlaying) pauseGame(false);
      $('helpTitle').textContent = help.title; $('helpText').textContent = help.text;
      $('helpList').innerHTML = help.list.map(item => `<li>${item}</li>`).join('');
      $('helpPanel').hidden = false; $('helpClose').focus();
    }
    function closeHelp() {
      $('helpPanel').hidden = true;
      if (helpWasPlaying && gameState === 'paused') resumeGame();
      helpWasPlaying = false;
    }

    /* ---------------- input ---------------- */
    function movementKey(code) { return ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(code); }
    document.addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Escape' && !$('helpPanel').hidden) { e.preventDefault(); closeHelp(); return; }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (currentMode) { e.preventDefault(); if (gameState === 'playing') pauseGame(); else if (gameState === 'paused') resumeGame(); }
        return;
      }
      if (e.code === 'KeyR' && currentMode) { e.preventDefault(); resetGame(true); return; }
      if (!currentMode) return;
      if (movementKey(e.code)) {
        e.preventDefault(); keys.add(e.code);
        if (currentMode === 'maze' && !e.repeat) requestMazeMove({ ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }[e.code]);
        if (currentMode === 'marble' && gameState === 'playing' && marble && !marble.launched) {
          if (e.code === 'ArrowLeft' || e.code === 'KeyA') marble.aimAngle -= .08;
          if (e.code === 'ArrowRight' || e.code === 'KeyD') marble.aimAngle += .08;
          if (e.code === 'ArrowUp' || e.code === 'KeyW') marble.aimPower = clamp(marble.aimPower + .05, .1, 1);
          if (e.code === 'ArrowDown' || e.code === 'KeyS') marble.aimPower = clamp(marble.aimPower - .05, .1, 1);
        }
      }
      if (e.code === 'Space') {
        if (e.target && e.target.tagName === 'BUTTON') return;
        e.preventDefault();
        if (gameState === 'ready') startGame();
        else if (currentMode === 'marble' && gameState === 'playing' && marble && !marble.launched) launchMarble(marble.aimAngle, marble.aimPower);
      }
    });
    document.addEventListener('keyup', e => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); if (gameState === 'playing') pauseGame(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && gameState === 'playing') pauseGame(); });

    canvas.addEventListener('pointerdown', e => {
      if (!currentMode) return;
      if (gameState === 'ready') startGame();
      if (gameState !== 'playing') return;
      e.preventDefault(); canvas.focus({ preventScroll: true }); canvas.setPointerCapture(e.pointerId);
      pointer.down = true; pointer.id = e.pointerId; pointer.start = canvasPoint(e); pointer.current = pointer.start;
      if (currentMode === 'marble' && marble && !marble.launched) {
        const p = pointer.start, onMarble = distance(p, marble) < 34 && p.y <= marble.y + 8;
        const launcherZone = p.y >= marble.y + 8 && p.y > view.h - 135 && p.y < view.h - 8;
        if (onMarble) { marble.dragging = true; marble.dragStart = p; marble.dragCurrent = p; }
        else if (launcherZone) { marble.draggingPad = true; marble.padStartX = p.x; marble.padOriginX = marble.padX; }
      }
      if (currentMode === 'drop') drop.targetX = clamp(pointer.start.x, 80, 920);
      if (currentMode === 'collect') { collectGame.targetX = clamp(pointer.start.x, 45, 955); collectGame.targetY = clamp(pointer.start.y, 105, view.h - 70); }
    });
    canvas.addEventListener('pointermove', e => {
      if (!currentMode) return;
      if (gameState === 'ready') startGame();
      if (gameState !== 'playing') return;
      const p = canvasPoint(e); pointer.current = p;
      if (currentMode === 'marble') {
        if (marble.dragging) marble.dragCurrent = p;
        if (marble.draggingPad) {
          marble.padX = clamp(marble.padOriginX + p.x - marble.padStartX, 130, 870);
          marble.x = marble.padX; marble.y = view.h - 78;
        } else if (!marble.launched) marble.padHover = p.y > view.h - 135 && p.y < view.h - 8;
      }
      if (currentMode === 'maze' && !pointer.down && maze && !maze.player.moving) {
        const dx = p.x - maze.player.x, dy = p.y - maze.player.y;
        maze.hoverDir = Math.hypot(dx, dy) > 12 ? (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')) : null;
      }
      if (currentMode === 'drop' && (pointer.down || e.pointerType === 'mouse')) drop.targetX = clamp(p.x, 80, 920);
      if (currentMode === 'collect' && (pointer.down || e.pointerType === 'mouse')) { collectGame.targetX = clamp(p.x, 45, 955); collectGame.targetY = clamp(p.y, 105, view.h - 70); }
    });
    function endPointer(e) {
      if (!pointer.down) return;
      if (currentMode === 'marble' && marble && marble.draggingPad) {
        marble.draggingPad = false; toast('发射位置已调整 · 拖拽弹珠发射', 1200);
      } else if (currentMode === 'marble' && marble && marble.dragging && pointer.start && pointer.current) {
        const dx = pointer.start.x - pointer.current.x, dy = pointer.start.y - pointer.current.y, len = Math.hypot(dx, dy);
        if (len > 10) launchMarble(Math.atan2(dy, dx), len / 145);
        marble.dragging = false;
      }
      if (currentMode === 'maze' && pointer.start && pointer.current) {
        const dx = pointer.current.x - pointer.start.x, dy = pointer.current.y - pointer.start.y;
        if (Math.hypot(dx, dy) > 24) requestMazeMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
        else {
          const mx = pointer.current.x - maze.player.x, my = pointer.current.y - maze.player.y;
          if (Math.hypot(mx, my) > 12) requestMazeMove(Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'right' : 'left') : (my > 0 ? 'down' : 'up'));
        }
      }
      pointer.down = false; pointer.start = null; pointer.current = null; pointer.id = null;
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', () => { pointer.down = false; pointer.start = null; pointer.current = null; if (marble) { marble.dragging = false; marble.draggingPad = false; marble.padHover = false; } });
    canvas.addEventListener('pointerleave', () => { if (marble) marble.padHover = false; });

    document.querySelectorAll('.toy-card').forEach(btn => btn.addEventListener('click', () => selectMode(btn.dataset.mode, true)));
    document.querySelectorAll('.mode-button').forEach(btn => btn.addEventListener('click', () => activateMode(btn.dataset.mode)));
    $('startButton').addEventListener('click', startGame);
    $('pauseButton').addEventListener('click', () => gameState === 'paused' ? resumeGame() : pauseGame());
    $('resetButton').addEventListener('click', () => resetGame(false));
    $('resumeButton').addEventListener('click', resumeGame);
    $('finishAgain').addEventListener('click', () => resetGame(true));
    $('finishNext').addEventListener('click', () => selectMode(MODE_ORDER[(MODE_ORDER.indexOf(currentMode) + 1) % MODE_ORDER.length], true));
    $('helpButton').addEventListener('click', openHelp);
    $('hintButton').addEventListener('click', showCurrentHint);
    $('helpClose').addEventListener('click', closeHelp);
    $('soundToggle').addEventListener('click', () => audio.toggle());
    $('brandHome').addEventListener('click', e => { e.preventDefault(); returnHome(); });
    $('paramSlider').addEventListener('input', e => {
      const value = Number(e.target.value) / 100;
      $('paramValue').textContent = `${value.toFixed(2)}×`;
      if (currentMode === 'marble') settings.power = value;
      if (currentMode === 'maze') settings.speed = value;
      if (currentMode === 'drop') settings.speed = value;
      if (currentMode === 'collect') settings.density = value;
    });
    document.querySelectorAll('.dpad button').forEach(btn => btn.addEventListener('click', () => requestMazeMove(btn.dataset.dir)));
    document.querySelectorAll('.drop-pad button').forEach(btn => {
      const key = btn.dataset.key;
      btn.addEventListener('pointerdown', e => { e.preventDefault(); keys.add(key); btn.setPointerCapture(e.pointerId); });
      const release = () => keys.delete(key);
      btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('pointerleave', release);
      btn.addEventListener('click', () => { if (drop) drop.targetX = clamp(drop.targetX + (key === 'ArrowLeft' ? -85 : 85), 80, 920); });
    });

    /* ---------------- main loop ---------------- */
    function updateGame(dt) {
      if (currentMode === 'marble') updateMarble(dt);
      if (currentMode === 'maze') updateMaze(dt);
      if (currentMode === 'drop') updateDrop(dt);
      if (currentMode === 'collect') updateCollect(dt);
    }
    function draw(t) {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.fillStyle = '#dff5fa'; ctx.fillRect(0, 0, view.cssW, view.cssH);
      ctx.save(); ctx.translate(view.ox, view.oy); ctx.scale(view.scale, view.scale);
      drawBackdrop(t);
      if (!currentMode) drawLandingScene(t);
      else if (currentMode === 'marble') drawMarble(t);
      else if (currentMode === 'maze') drawMaze(t);
      else if (currentMode === 'drop') drawDrop(t);
      else if (currentMode === 'collect') drawCollect(t);
      drawEffects(); ctx.restore();
    }
    let lastTime = performance.now(), accumulator = 0;
    function frame(now) {
      const dt = Math.min((now - lastTime) / 1000, .05); lastTime = now;
      if (gameState === 'playing') {
        accumulator += dt; let steps = 0;
        while (accumulator >= 1 / 60 && steps < 3 && gameState === 'playing') {
          elapsed += 1 / 60; updateGame(1 / 60); accumulator -= 1 / 60; steps++;
        }
        if (gameState !== 'playing') accumulator = 0;
      } else accumulator = 0;
      if (gameState !== 'paused') updateEffects(dt);
      updateFinishCount(now); draw(now / 1000);
      if (now - hudTick > 80) { updateHUD(); hudTick = now; }
      requestAnimationFrame(frame);
    }

    if ('ResizeObserver' in window) new ResizeObserver(resizeCanvas).observe($('stage'));
    window.addEventListener('resize', resizeCanvas);
    updateModeUI(); setState('idle'); resizeCanvas(); requestAnimationFrame(frame);
  })();
