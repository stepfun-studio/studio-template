/* ==================================================================
   8. Compose — harmony + tempo + resonance, collapsed by default
   ================================================================== */
const Compose = {
  selects: [], currentBar: -1,

  init() {
    const grid = $('harmonyGrid');
    for (let bar = 0; bar < BARS; bar++) {
      const label = document.createElement('label');
      label.className = 'bar-control';
      const cap = document.createElement('span');
      cap.textContent = String(bar + 1).padStart(2, '0');
      const select = document.createElement('select');
      select.setAttribute('aria-label', `Bar ${bar + 1} chord`);
      for (const name of Object.keys(CHORD_LIBRARY)) {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        select.appendChild(opt);
      }
      select.value = state.selectedChordNames[bar];
      select.addEventListener('change', () => setChord(bar, select.value));
      label.appendChild(cap);
      label.appendChild(select);
      grid.appendChild(label);
      this.selects.push(select);
    }

    const toggle = $('composeToggle');
    const panel = $('composePanel');
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    const setOpen = open => {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    toggle.addEventListener('click', () => setOpen(panel.hidden));
    $('composeClose').addEventListener('click', () => setOpen(false));

    const tempoRange = $('tempoRange');
    if (tempoRange) {
      tempoRange.value = String(state.bpm);
      tempoRange.addEventListener('input', () => setTempo(Number(tempoRange.value)));
    }
    syncTempoUI();

    const range = $('resonanceRange');
    range.value = String(Math.round(state.resonance * 100));
    const applyResonance = () => {
      const v = Number(range.value) / 100;
      state.resonance = v;
      AudioEngine.setResonance(v);
      Water.setResonance(v);
      $('resonanceValue').textContent = `${range.value}%`;
    };
    range.addEventListener('input', applyResonance);
    $('resonanceValue').textContent = `${range.value}%`;

    $('composeReset').addEventListener('click', () => {
      setTempo(DEFAULT_BPM);
      for (let bar = 0; bar < BARS; bar++) setChord(bar, DEFAULT_CHORD_NAMES[bar]);
      state.resonance = DEFAULT_RESONANCE;
      AudioEngine.setResonance(DEFAULT_RESONANCE);
      Water.setResonance(DEFAULT_RESONANCE);
      range.value = String(Math.round(DEFAULT_RESONANCE * 100));
      $('resonanceValue').textContent = `${range.value}%`;
      this.sync();
    });
    this.sync();
  },

  sync() {
    for (let bar = 0; bar < BARS; bar++) {
      if (this.selects[bar]) this.selects[bar].value = state.selectedChordNames[bar];
      const el = this.selects[bar] && this.selects[bar].parentElement;
      if (el) el.classList.toggle('pending', !!state.pendingChords[bar]);
    }
    this.updateCurrentBar(this.currentBar);
  },

  updateCurrentBar(bar) {
    if (bar === this.currentBar) return;
    this.currentBar = bar;
    for (let i = 0; i < this.selects.length; i++) {
      const el = this.selects[i].parentElement;
      if (el) el.classList.toggle('current', i === bar);
    }
  },
};
