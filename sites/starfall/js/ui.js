const UI = {
  dots: [], bars: [],

  init() {
    Compose.init();
    const dotsEl = $('dots'), barsEl = $('bars');
    for (let i = 0; i < 8; i++) {
      const d = document.createElement('div');
      d.className = 'dot';
      dotsEl.appendChild(d);
      this.dots.push(d);
    }
    for (let i = 0; i < 4; i++) {
      const d = document.createElement('div');
      d.className = 'bar';
      barsEl.appendChild(d);
      this.bars.push(d);
    }
    $('playBtn').addEventListener('click', () => Transport.toggle());
    $('muteBtn').addEventListener('click', () => {
      AudioEngine.init();
      Transport.setMuted(!state.muted);
    });
    $('clearBtn').addEventListener('click', () => Transport.clear());
    const recordBtn = $('recordBtn');
    const exportBtn = $('exportBtn');
    if (recordBtn) recordBtn.addEventListener('click', () => Recorder.toggle());
    if (exportBtn) exportBtn.addEventListener('click', () => Recorder.export());
    Recorder.syncUI();
    this.syncButtons();
  },

  syncButtons() {
    $('playBtn').classList.toggle('toggled', state.playing);
    $('playLabel').textContent = state.playing ? 'Pause' : 'Play';
    $('muteBtn').classList.toggle('toggled', state.muted);
    $('muteLabel').textContent = state.muted ? 'Muted' : 'Sound';
  },

  // the step that is really sounding (never the lookahead cursor)
  currentStep() {
    if (AudioEngine.ctx) updatePlayPosition(AudioEngine.ctx.currentTime);
    if (state.playing && AudioEngine.ctx && AudioEngine.ctx.state === 'running'
        && state.playStep >= 0) {
      const el = Math.max(0, AudioEngine.ctx.currentTime - state.playStepTime);
      return (state.playStep + Math.floor(el / stepDuration()) + LOOP_STEPS * 2) % LOOP_STEPS;
    }
    return state.playStep < 0 ? 0 : state.playStep;
  },

  updateDots() {
    const g = this.currentStep();
    if (g === state.stepShown) return;
    state.stepShown = g;
    const s = g % 8, b = Math.floor(g / 8);
    this.dots.forEach((d, i) => d.classList.toggle('on', i === s));
    this.bars.forEach((d, i) => d.classList.toggle('on', i === b));
    Compose.updateCurrentBar(b);
  },
};
