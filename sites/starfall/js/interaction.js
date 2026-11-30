/* ==================================================================
   6. Interaction Manager — pointer events, position mapping
   ================================================================== */
const Interaction = {
  init() {
    const c = waterCanvas;
    c.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      AudioEngine.init();
      AudioEngine.resume();
      const rect = c.getBoundingClientRect();
      this.tap(e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });
    c.addEventListener('pointermove', e => {
      const rect = c.getBoundingClientRect();
      StarSystem.hoverNote = Sequencer.hitTest(e.clientX - rect.left, e.clientY - rect.top);
      c.style.cursor = StarSystem.hoverNote ? 'pointer' : 'crosshair';
    }, { passive: true });
    c.addEventListener('pointerleave', () => {
      StarSystem.hoverNote = null;
      c.style.cursor = 'crosshair';
    });
    c.addEventListener('contextmenu', e => e.preventDefault());
  },

  tap(x, y) {
    // 1) tapping an existing star is always a cancellation
    const hit = Sequencer.hitTest(x, y);
    if (hit) {
      Sequencer.remove(hit);
      StarSystem.removeFeedback(hit, x, y);
      hideHint();
      return;
    }

    // 2) tapping anywhere in an occupied hidden cell also cancels it
    const occupied = Sequencer.cellAt(x, y);
    if (occupied) {
      Sequencer.remove(occupied);
      StarSystem.removeFeedback(occupied, x, y);
      hideHint();
      return;
    }

    // 3) empty cell → create a note with warm, immediate feedback
    StarSystem.flash(x, y, 16, 240, true, false, false);
    const note = Sequencer.place(x, y);
    if (!note) { hideHint(); return; }

    const V = VOICES[note.voice];
    const ctx = AudioEngine.ctx;
    const now = ctx ? ctx.currentTime : 0;
    const impactWall = performance.now() + V.fallMs;
    const previewAt = now + V.fallMs / 1000 + 0.005;
    let formalTime = null;

    if (ctx && state.playing) {
      note.joinArmed = true;
      formalTime = nextPatternTime(note.step, now, V.fallMs / 1000 + 0.10);

      // If the lookahead scheduler already passed this slot, inject the
      // note into that exact future step so it does not wait a full loop.
      if (formalTime && formalTime < state.schedTime - 0.001) {
        const globalStep = state.playStep
          + Math.round((formalTime - state.playStepTime) / stepDuration());
        const g = ((globalStep % LOOP_STEPS) + LOOP_STEPS) % LOOP_STEPS;
        const bar = Math.floor(g / 8);
        AudioEngine.note(note.voice,
          voicePitch(note.voice, note.step, chordFor(bar, formalTime)),
          formalTime, note.id, true, false, bar, false);
        state.pendingVisuals.push({ impactAudio: formalTime, cell: note, accent: true });
        trackScheduledCell(g, formalTime, bar, note, true);
        note.joinArmed = false;
      }
    }

    // Keep the tap audition, but suppress it when the formal loop entry is
    // imminent — otherwise the same note would audibly double-trigger.
    const previewGap = formalTime ? formalTime - previewAt : Infinity;
    const previewGapLimit = 0.55 + V.dur * 0.35;
    if (previewGap > previewGapLimit) {
      StarSystem.spawnFalling(note.x, note.y, note.voice, impactWall, false, note, false);
      if (ctx) {
        const bar = (state.playing && state.playStep >= 0)
          ? Math.floor(state.playStep / 8) % BARS : 0;
        AudioEngine.note(note.voice,
          voicePitch(note.voice, note.step, chordFor(bar)),
          previewAt, note.id, false, true, bar, false);
        note.previewAt = previewAt;
        note.previewPending = true;
      }
    }
    hideHint();
  },
};
