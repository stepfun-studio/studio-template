/* ==================================================================
   Lookahead scheduler — one music clock for sound and visuals
   ================================================================== */
function updatePlayPosition(now) {
  if (!state.playing || !AudioEngine.ctx || state.loopStartTime <= 0) return;
  if (now < state.loopStartTime) {
    state.playStep = -1;
    state.playStepTime = 0;
    return;
  }
  const n = Math.floor((now - state.loopStartTime) / stepDuration());
  state.playStep = (state.loopStartStep + n) % LOOP_STEPS;
  state.playStepTime = state.loopStartTime + n * stepDuration();
}

function barStartFrom(step, stepTime, bar, includeCurrent) {
  const currentBar = Math.floor(step / 8);
  const currentBarStart = stepTime - (step % 8) * stepDuration();
  if (bar === currentBar) {
    return includeCurrent ? currentBarStart : currentBarStart + loopDuration();
  }
  if (bar > currentBar) return currentBarStart + (bar - currentBar) * barDuration();
  return currentBarStart + (BARS - currentBar + bar) * barDuration();
}

// Resolve harmony at the note's actual audio time, not at the moment the
// lookahead scheduler happens to touch it.
function chordNameFor(bar, time = AudioEngine.ctx ? AudioEngine.ctx.currentTime : 0) {
  const pending = state.pendingChords[bar];
  if (pending && time >= pending.at - 0.001) return pending.name;
  return state.chordNames[bar] || DEFAULT_CHORD_NAMES[bar];
}

function chordFor(bar, time) {
  return CHORD_LIBRARY[chordNameFor(bar, time)] || CHORDS[bar];
}

function nextBarStart(bar, now) {
  updatePlayPosition(now);
  if (!state.playing) return now;
  if (state.playStep >= 0) {
    return barStartFrom(state.playStep, state.playStepTime, bar, false);
  }
  return barStartFrom(state.loopStartStep, state.loopStartTime, bar,
                      state.loopStartStep % 8 === 0);
}

function rebasePendingChords() {
  for (let bar = 0; bar < BARS; bar++) {
    const pending = state.pendingChords[bar];
    if (!pending) continue;
    pending.at = barStartFrom(state.schedStep, state.schedTime, bar,
                              state.schedStep % 8 === 0);
  }
}

function syncTempoUI() {
  const range = $('tempoRange');
  if (range) range.value = String(state.bpm);
  const output = $('tempoValue');
  if (output) output.textContent = `${state.bpm} BPM`;
}

function setTempo(value) {
  const parsed = Number(value);
  const bpm = clamp(Number.isFinite(parsed) ? Math.round(parsed) : DEFAULT_BPM,
                    MIN_BPM, MAX_BPM);
  if (bpm === state.bpm) {
    syncTempoUI();
    return;
  }

  const ctx = AudioEngine.ctx;
  const now = ctx ? ctx.currentTime : 0;
  const wasPlaying = state.playing && ctx;
  const oldDuration = stepDuration();
  if (wasPlaying) updatePlayPosition(now);

  // Accents already consumed by lookahead scheduling must survive the rebuild.
  if (wasPlaying) {
    for (const step of state.scheduledSteps) {
      if (step.t <= now) continue;
      for (const entry of step.cells) {
        if (!entry.accent) continue;
        const cell = entry.cell;
        if (Sequencer.pattern[cell.voice][cell.step] === cell) cell.joinArmed = true;
      }
    }
  }

  state.bpm = bpm;
  const newDuration = stepDuration();

  if (wasPlaying) {
    if (state.playStep >= 0) {
      const phase = clamp((now - state.playStepTime) / oldDuration, 0, 1);
      const newStepTime = now - phase * newDuration;
      state.playStepTime = newStepTime;
      state.loopStartStep = state.playStep;
      state.loopStartTime = newStepTime;
      state.schedStep = (state.playStep + 1) % LOOP_STEPS;
      state.schedTime = newStepTime + newDuration;
    } else {
      state.schedStep = state.loopStartStep;
      state.schedTime = state.loopStartTime;
      state.playStep = -1;
      state.playStepTime = 0;
    }

    AudioEngine.cancelFuture(now, true);
    StarSystem.cancelFormalPreviews();
    for (let i = state.pendingVisuals.length - 1; i >= 0; i--) {
      if (state.pendingVisuals[i].impactAudio > now) state.pendingVisuals.splice(i, 1);
    }
    state.scheduledSteps = [];
    rebasePendingChords();
    updatePlayPosition(now);
    if (ctx.state === 'running') schedulerTick();
  }

  state.energyPulse++;
  syncTempoUI();
}

function setChord(bar, name) {
  if (!CHORD_LIBRARY[name]) return;
  state.selectedChordNames[bar] = name;
  if (!state.playing || !AudioEngine.ctx) {
    state.chordNames[bar] = name;
    state.pendingChords[bar] = null;
    Compose.sync();
    return;
  }
  const now = AudioEngine.ctx.currentTime;
  const at = nextBarStart(bar, now);
  state.pendingChords[bar] = { name, at };

  // Rebuild only the upcoming occurrence that is already inside the lookahead
  // window. Accents and visual events stay attached to their original times.
  const stale = state.scheduledSteps.filter(s =>
    s.bar === bar && s.t >= at - 0.001
  );
  for (const step of stale) rebuildScheduledStep(step, name);
  state.scheduledSteps = state.scheduledSteps.filter(s => s.cells.length);
  state.energyPulse++;
  Compose.sync();
}

function applyPendingChords(now) {
  for (let bar = 0; bar < BARS; bar++) {
    const p = state.pendingChords[bar];
    if (p && now >= p.at - 0.001) {
      state.chordNames[bar] = p.name;
      state.pendingChords[bar] = null;
      state.energyPulse++;
      Compose.sync();
    }
  }
}

function nextPatternTime(step, now, minLead) {
  updatePlayPosition(now);
  if (!state.playing || state.playStep < 0) return null;
  const elapsed = Math.max(0, now - state.playStepTime);
  const elapsedSteps = Math.floor(elapsed / stepDuration());
  const currentGlobal = state.playStep + elapsedSteps;
  const currentStep = ((currentGlobal % 8) + 8) % 8;
  let delta = (step - currentStep + 8) % 8;
  if (delta === 0) delta = 8;                 // current step already started
  let t = state.playStepTime + (elapsedSteps + delta) * stepDuration();
  while (t < now + minLead) t += 8 * stepDuration(); // leave enough time for the star
  return t;
}

function trackScheduledCell(g, t, bar, cell, accent) {
  let step = state.scheduledSteps.find(s => s.g === g && Math.abs(s.t - t) < 0.001);
  if (!step) {
    step = { g, t, bar, cells: [] };
    state.scheduledSteps.push(step);
  }
  step.cells.push({ cell, accent: !!accent });
}

function rebuildScheduledStep(step, name) {
  const chord = CHORD_LIBRARY[name] || chordFor(step.bar, step.t);
  const ps = step.g % 8;
  const downbeat = ps === 0;
  const kept = [];
  for (const entry of step.cells) {
    const cell = entry.cell;
    if (Sequencer.pattern[cell.voice][cell.step] !== cell) continue;
    AudioEngine.cancelTag(cell.id, step.t);
    AudioEngine.note(cell.voice, voicePitch(cell.voice, ps, chord), step.t, cell.id,
                     entry.accent, false, step.bar, downbeat);
    kept.push(entry);
  }
  step.cells = kept;
}

function scheduleStep(g, t) {
  const bar = Math.floor(g / 8) % BARS;
  const chord = chordFor(bar, t);
  const ps = g % 8;
  const downbeat = ps === 0;
  const scheduled = { g, t, bar, cells: [] };
  for (let v = 0; v < 6; v++) {
    const cell = Sequencer.pattern[v][ps];
    if (!cell) continue;

    // A tap audition that has just sounded owns this moment. Skip a formal
    // entry that would double-trigger; the following occurrence plays normally.
    if (cell.previewPending) {
      if (t < cell.previewAt + 0.45) continue;
      cell.previewPending = false;
    }

    const accent = !!cell.joinArmed;
    AudioEngine.note(v, voicePitch(v, ps, chord), t, cell.id,
                     accent, false, bar, downbeat);
    state.pendingVisuals.push({ impactAudio: t, cell, accent });
    scheduled.cells.push({ cell, accent });
    if (accent) cell.joinArmed = false;
    state.energyPulse++;
  }
  if (scheduled.cells.length) state.scheduledSteps.push(scheduled);
}

function schedulerTick() {
  if (!state.playing || !AudioEngine.ctx) return;
  const ctx = AudioEngine.ctx;
  if (ctx.state !== 'running') return;             // suspended (tab hidden)
  const now = ctx.currentTime;
  updatePlayPosition(now);
  if (state.schedTime < now - 0.25) {              // clock jumped → realign
    state.schedStep = state.playStep >= 0 ? (state.playStep + 1) % LOOP_STEPS : state.schedStep;
    state.schedTime = now + 0.10;
    state.loopStartStep = state.schedStep;
    state.loopStartTime = state.schedTime;
    state.playStep = -1;
    state.playStepTime = 0;
    rebasePendingChords();
    updatePlayPosition(now);
  }
  applyPendingChords(now);
  if (state.scheduledSteps.length) {
    state.scheduledSteps = state.scheduledSteps.filter(s => s.t >= now - 0.5);
  }
  let guard = 0;
  while (state.schedTime < now + LOOKAHEAD && guard++ < 64) {
    const t = state.schedTime, g = state.schedStep;
    scheduleStep(g, t);
    state.schedStep = (g + 1) % LOOP_STEPS;
    state.schedTime = t + stepDuration();
  }
}

function processPending(now) {
  if (!state.pendingVisuals.length) return;
  if (!state.playing) { state.pendingVisuals.length = 0; return; }
  for (let i = state.pendingVisuals.length - 1; i >= 0; i--) {
    const pv = state.pendingVisuals[i];
    const cell = pv.cell;
    if (Sequencer.pattern[cell.voice][cell.step] !== cell) {
      state.pendingVisuals.splice(i, 1);           // note was removed meanwhile
      continue;
    }
    const spawnWall = audioToWall(pv.impactAudio - VOICES[cell.voice].fallMs / 1000);
    if (now >= spawnWall) {
      StarSystem.spawnFalling(cell.x, cell.y, cell.voice,
        spawnWall + VOICES[cell.voice].fallMs, true, cell, !!pv.accent);
      state.pendingVisuals.splice(i, 1);
    }
  }
}

function playhead() {
  if (AudioEngine.ctx) updatePlayPosition(AudioEngine.ctx.currentTime);
  if (!state.playing || !AudioEngine.ctx || AudioEngine.ctx.state !== 'running'
      || state.playStep < 0) return -1;
  const el = Math.max(0, AudioEngine.ctx.currentTime - state.playStepTime);
  const g = (state.playStep + Math.floor(el / stepDuration())) % LOOP_STEPS;
  const frac = (el / stepDuration()) % 1;
  return clamp((g % 8 + frac) / 8, 0, 1);
}
