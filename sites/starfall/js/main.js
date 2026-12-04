/* ==================================================================
   Main loop
   ================================================================== */
let waterCanvas = $('water');
const starCanvas = $('stars');
const starCtx = starCanvas.getContext('2d');
let raf = 0;
let prevW = innerWidth, prevH = innerHeight;
let emaFrame = 16, lastScaleCheck = 0, lastFrameTime = 0;

function setRenderScale(s) {
  renderScale = clamp(s, SCALE_MIN, SCALE_MAX);
  resize();
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const t = now / 1000;
  const dt = lastFrameTime ? Math.min(100, now - lastFrameTime) : 16;
  lastFrameTime = now;
  emaFrame = emaFrame * 0.92 + dt * 0.08;

  // adaptive resolution: protect 60fps on weak GPUs
  if (now - lastScaleCheck > 1500) {
    lastScaleCheck = now;
    if (emaFrame > 23 && renderScale > SCALE_MIN + 0.01) setRenderScale(renderScale - 0.1);
    else if (emaFrame < 13.5 && renderScale < SCALE_MAX - 0.01) setRenderScale(renderScale + 0.1);
  }

  if (AudioEngine.ctx) clockOffset = now - AudioEngine.ctx.currentTime * 1000;
  if (AudioEngine.ctx) updatePlayPosition(AudioEngine.ctx.currentTime);

  processPending(now);
  StarSystem.update(now, t);

  // musical density drives how alive the water looks
  state.energy = state.energy * 0.94 + Math.min(1, state.energyPulse * 0.5);
  state.energyPulse = 0;

  // the water keeps breathing while idle
  if (!state.playing && Sequencer.notes.length === 0 && t - state.lastAmbient > 7.5) {
    state.lastAmbient = t;
    const hx = fract01(Math.sin(t * 12.9898) * 43758.5453);
    const hy = fract01(Math.sin(t * 78.233 + 1.7) * 43758.5453);
    Water.addWave(0.15 + hx * 0.7, 0.2 + hy * 0.6, 0.22, t);
  }

  Water.render(t, playhead(), state.energy);
  StarSystem.draw(now, t);
  Recorder.drawFrame();
  UI.updateDots();
}

function resize() {
  const w = innerWidth, h = innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  const scale = DPR * renderScale;
  const bw = Math.max(1, Math.round(w * scale));
  const bh = Math.max(1, Math.round(h * scale));
  for (const c of [waterCanvas, starCanvas]) {
    c.width = bw; c.height = bh;
    c.style.width = w + 'px'; c.style.height = h + 'px';
  }
  starCtx.setTransform(scale, 0, 0, scale, 0, 0);
  Water.setSize(w, h);
  StarSystem.w = w; StarSystem.h = h;
  if (Recorder.recording) Recorder.resize();

  const sx = w / prevW, sy = h / prevH;
  if (sx !== 1 || sy !== 1) {
    for (const n of Sequencer.notes) { n.x *= sx; n.y *= sy; }
    for (const f of StarSystem.falling) { f.x *= sx; f.y *= sy; f.sx *= sx; f.sy *= sy; }
    for (const d of StarSystem.dissolving) { d.x *= sx; d.y *= sy; }
    for (const fl of StarSystem.flashes) { fl.x *= sx; fl.y *= sy; }
    for (const dr of StarSystem.droplets) { dr.x *= sx; dr.y *= sy; }
  }
  prevW = w; prevH = h;
}

/* ==================================================================
   Init
   ================================================================== */
function init() {
  Water.init(waterCanvas);
  StarSystem.init(starCanvas);
  Interaction.init();
  UI.init();
  AudioEngine.setResonance(state.resonance, true);
  Water.setResonance(state.resonance);
  resize();

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 150));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      Recorder.stop();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (AudioEngine.ctx && AudioEngine.ctx.state === 'running') AudioEngine.ctx.suspend();
    } else {
      if (AudioEngine.ctx && state.playing && AudioEngine.ctx.state !== 'running') {
        AudioEngine.ctx.resume();
      }
      if (!raf) raf = requestAnimationFrame(frame);
    }
  });

  setInterval(schedulerTick, 25);

  // entrance: one natural ambient ripple at ~1.0s
  setTimeout(() => {
    Water.addWave(0.34, 0.62, 0.40, clockTime());
  }, 1000);

  raf = requestAnimationFrame(frame);
}

init();
