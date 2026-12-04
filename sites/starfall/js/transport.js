/* ==================================================================
   7. UI Controller + Transport — play / pause / mute / clear
   ------------------------------------------------------------------
   Two independent cursors:
     · schedStep / schedTime — lookahead scheduling cursor (may run ahead)
     · playStep  / playStepTime — the step actually sounding right now
   Indicators and resume always follow the REAL playback position.
   ================================================================== */
const state = {
  playing: false, muted: false,
  playStep: -1, playStepTime: 0,
  schedStep: 0, schedTime: 0,
  loopStartStep: 0, loopStartTime: 0,
  pendingVisuals: [], lastAmbient: 0, stepShown: -2,
  energy: 0, energyPulse: 0,
  bpm: DEFAULT_BPM,
  resonance: DEFAULT_RESONANCE,
  selectedChordNames: DEFAULT_CHORD_NAMES.slice(),
  chordNames: DEFAULT_CHORD_NAMES.slice(),
  pendingChords: Array(BARS).fill(null),
  scheduledSteps: [],
};

let hintHidden = false;
function hideHint() {
  if (hintHidden) return;
  hintHidden = true;
  $('hint').classList.add('gone');
}

const Transport = {
  toggle() { state.playing ? this.pause() : this.play(); },

  play() {
    AudioEngine.init();
    AudioEngine.resume();
    if (state.playing || !AudioEngine.ctx) return;
    state.playing = true;
    state.schedTime = AudioEngine.ctx.currentTime + 0.10;
    state.loopStartStep = state.schedStep;
    state.loopStartTime = state.schedTime;
    state.playStep = -1;
    state.playStepTime = 0;
    state.scheduledSteps = [];
    rebasePendingChords();
    UI.syncButtons();
  },

  pause() {
    if (!state.playing) return;
    updatePlayPosition(AudioEngine.ctx ? AudioEngine.ctx.currentTime : 0);
    state.playing = false;
    AudioEngine.cancelAll();
    StarSystem.cancelPreviews();
    state.pendingVisuals.length = 0;
    state.scheduledSteps = [];
    // resume exactly where the sound stopped, never at the scheduling cursor
    if (state.playStep >= 0) state.schedStep = (state.playStep + 1) % LOOP_STEPS;
    UI.syncButtons();
  },

  clear() {
    state.playing = false;
    AudioEngine.cancelAll(true);                        // no ghost notes, always
    state.pendingVisuals.length = 0;
    state.scheduledSteps = [];
    Sequencer.reset();
    StarSystem.falling.length = 0;
    StarSystem.dissolving.length = 0;
    StarSystem.flashes.length = 0;
    StarSystem.droplets.length = 0;
    StarSystem.waveQueue.length = 0;
    Water.clearWaves();
    state.playStep = -1; state.playStepTime = 0;
    state.schedStep = 0; state.schedTime = 0;
    state.loopStartStep = 0; state.loopStartTime = 0;
    state.stepShown = -2;
    state.energy = 0; state.energyPulse = 0;
    state.lastAmbient = clockTime();
    UI.syncButtons();
  },

  setMuted(m) {
    state.muted = m;
    AudioEngine.setMuted(m);
    UI.syncButtons();
  },
};
