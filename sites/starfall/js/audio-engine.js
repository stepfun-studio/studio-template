/* ==================================================================
   2. Audio Engine — six synthesised voices, one music clock
   ================================================================== */
const AudioEngine = {
  ctx: null, master: null, comp: null, monitor: null, bus: null, pan: null,
  revIn: null, delayIn: null, active: [], muted: false, ready: false,
  resonance: DEFAULT_RESONANCE, revLevel: 1, delayLevel: 1,

  init() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    let ctx;
    try { ctx = new AC(); } catch (e) { return false; }
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.72;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -12;
    this.comp.knee.value = 12;
    this.comp.ratio.value = 2.5;
    this.comp.attack.value = 0.006;
    this.comp.release.value = 0.25;
    this.master.connect(this.comp);
    this.monitor = ctx.createGain();
    this.monitor.gain.value = 0.72;
    this.comp.connect(this.monitor);
    this.monitor.connect(ctx.destination);

    // per-voice bus → high-pass → stereo panner → master.
    // The high-passes keep the six voices in separate frequency bands.
    const hasPan = typeof ctx.createStereoPanner === 'function';
    const hpFreq = [520, 190, 125, 260, 65, 28];
    this.bus = VOICES.map((V, v) => {
      const g = ctx.createGain();
      g.gain.value = V.gain;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = hpFreq[v];
      hp.Q.value = 0.5;
      g.connect(hp);
      if (hasPan) {
        const p = ctx.createStereoPanner();
        p.pan.value = V.pan;
        hp.connect(p); p.connect(this.master);
      } else {
        hp.connect(this.master);
      }
      return g;
    });

    // reverb bus (short enough to keep the grid readable)
    this.revIn = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = this.makeIR(2.0, 2.8);
    const rf = ctx.createBiquadFilter();
    rf.type = 'lowpass'; rf.frequency.value = 2200;
    const ro = ctx.createGain();
    ro.gain.value = 0.38;
    this.revIn.connect(conv); conv.connect(rf); rf.connect(ro); ro.connect(this.master);

    // feedback delay bus
    this.delayIn = ctx.createGain();
    const dly = ctx.createDelay(1.5);
    dly.delayTime.value = 0.375;
    const dfilt = ctx.createBiquadFilter();
    dfilt.type = 'lowpass'; dfilt.frequency.value = 1600;
    const dfb = ctx.createGain();
    dfb.gain.value = 0.28;
    const dOut = ctx.createGain();
    dOut.gain.value = 0.24;
    this.delayIn.connect(dly); dly.connect(dfilt); dfilt.connect(dfb); dfb.connect(dly);
    dfilt.connect(dOut); dOut.connect(this.master);

    this.revLevel = 0.38;
    this.delayLevel = 0.24;
    this.setResonance(this.resonance, true);
    this.ready = true;
    return true;
  },

  setResonance(value, immediate = false) {
    this.resonance = clamp(value, 0, 1);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.revLevel = 0.16 + this.resonance * 0.30;
    this.delayLevel = 0.08 + this.resonance * 0.24;
    for (const [node, level] of [[this.revIn, this.revLevel], [this.delayIn, this.delayLevel]]) {
      if (!node) continue;
      node.gain.cancelScheduledValues(now);
      if (immediate) node.gain.setValueAtTime(level, now);
      else node.gain.setTargetAtTime(level, now, 0.08);
    }
  },

  resume() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume();
  },

  makeIR(seconds, decay) {
    const ctx = this.ctx, rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  },

  envelope(env, t, attack, dur, peak, level = 1) {
    const g = env.gain;
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(peak * level, t + attack);
    g.exponentialRampToValueAtTime(0.0001, t + dur);
  },

  // tag lets a single pending note be cancelled when its star is removed.
  // accent = first formal loop entry, preview = immediate tap audition.
  note(voice, freq, t, tag, accent = false, preview = false, bar = 0, downbeat = false) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const V = VOICES[voice];
    const tail = 0.68 + this.resonance * 0.62;
    const dur = V.dur * tail;
    const stopAt = t + dur + 0.1;
    const warm = (Math.random() - 0.5) * 7;   // few cents of analog drift
    const level = (accent ? 1.20 : 1) * (preview ? 0.78 : 1) * (downbeat ? 1.05 : 1);
    const barTone = [0.92, 1.0, 1.10, 0.96][bar % 4];
    const revAmt = V.rev * (preview ? 0.55 : 1) * barTone * (0.55 + this.resonance * 0.65);
    const delAmt = V.del * (preview ? 0.50 : 1) * [0.75, 1.10, 0.90, 1.20][bar % 4]
                * (0.45 + this.resonance * 0.75);

    const env = ctx.createGain();
    env.gain.value = 0.0001;
    env.connect(this.bus[voice]);

    const send = (dest, amt) => {
      if (amt <= 0 || !dest) return;
      const g = ctx.createGain();
      g.gain.value = amt;
      env.connect(g);
      g.connect(dest);
    };

    const track = osc => {
      this.active.push({ env, osc, stopAt, startAt: t, tag, preview: !!preview });
      osc.onended = () => {
        const i = this.active.findIndex(a => a.osc === osc);
        if (i >= 0) this.active.splice(i, 1);
      };
    };
    const start = (osc, type, f, detune) => {
      osc.type = type;
      osc.frequency.value = f;
      osc.detune.value = (detune || 0) + warm;
      osc.start(t); osc.stop(stopAt); track(osc);
      return osc;
    };

    switch (voice) {
      case 0: { // SHIMMER — light crystal bell
        const o1 = start(ctx.createOscillator(), 'sine', freq);
        const o2 = start(ctx.createOscillator(), 'sine', freq * 2.01);
        const o3 = start(ctx.createOscillator(), 'triangle', freq * 3.02);
        const g2 = ctx.createGain(); g2.gain.value = 0.20;
        const g3 = ctx.createGain(); g3.gain.value = 0.05;
        o1.connect(env);
        o2.connect(g2); g2.connect(env);
        o3.connect(g3); g3.connect(env);
        this.envelope(env, t, 0.003, dur, 0.9, level);
        break;
      }
      case 1: { // ECHO — soft ethereal pad
        const o1 = start(ctx.createOscillator(), 'triangle', freq);
        const o2 = start(ctx.createOscillator(), 'sawtooth', freq, 8);
        const g2 = ctx.createGain(); g2.gain.value = 0.22;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 1400 * barTone; f.Q.value = 0.7;
        o1.connect(env); o2.connect(g2); g2.connect(f); f.connect(env);
        this.envelope(env, t, 0.09, dur, 0.85, level);
        break;
      }
      case 2: { // MELODY — warm music box / mallet
        const o1 = start(ctx.createOscillator(), 'sine', freq);
        const o2 = start(ctx.createOscillator(), 'sine', freq * 2.0);
        const o3 = start(ctx.createOscillator(), 'sine', freq * 3.01);
        const g2 = ctx.createGain(); g2.gain.value = 0.14;
        const g3 = ctx.createGain(); g3.gain.value = 0.045;
        o1.connect(env);
        o2.connect(g2); g2.connect(env);
        o3.connect(g3); g3.connect(env);
        this.envelope(env, t, 0.002, dur, 1.0, level);
        break;
      }
      case 3: { // ARPEGGIO — clear filtered pluck
        const o = start(ctx.createOscillator(), 'sawtooth', freq);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.Q.value = 4;
        f.frequency.setValueAtTime(3000 * barTone, t);
        f.frequency.exponentialRampToValueAtTime(480 * barTone, t + 0.28);
        o.connect(f); f.connect(env);
        this.envelope(env, t, 0.003, dur, 0.9, level);
        break;
      }
      case 4: { // PULSE — warm, rounded mid pulse
        const o  = start(ctx.createOscillator(), 'triangle', freq);
        const sw = start(ctx.createOscillator(), 'sawtooth', freq, 5);
        const sb = start(ctx.createOscillator(), 'sine', freq / 2);
        const gsw = ctx.createGain(); gsw.gain.value = 0.32;
        const gsb = ctx.createGain(); gsb.gain.value = 0.5;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 720 * barTone; f.Q.value = 0.9;
        o.connect(f); sw.connect(gsw); gsw.connect(f);
        sb.connect(gsb); gsb.connect(f); f.connect(env);
        this.envelope(env, t, 0.015, dur, 0.95, level);
        break;
      }
      case 5: { // DEPTH — round deep bass with audible harmonics
        const o  = start(ctx.createOscillator(), 'sine', freq);
        const h2 = start(ctx.createOscillator(), 'sine', freq * 2);
        const h3 = start(ctx.createOscillator(), 'triangle', freq * 3);
        const g2 = ctx.createGain(); g2.gain.value = 0.20;
        const g3 = ctx.createGain(); g3.gain.value = 0.07;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 320;
        o.connect(f); h2.connect(g2); g2.connect(f);
        h3.connect(g3); g3.connect(f); f.connect(env);
        this.envelope(env, t, 0.025, dur, 1.0, level);
        break;
      }
    }

    send(this.revIn, revAmt);
    send(this.delayIn, delAmt);
    if (voice === 5) this.duckEffects(t);   // gentle space for the low end
  },

  // subtle 1.5 dB effect dip on bass hits — clears masking without pumping
  duckEffects(at) {
    if (!this.ctx) return;
    for (const node of [this.revIn, this.delayIn]) {
      if (!node) continue;
      const g = node.gain;
      g.cancelScheduledValues(at);
      g.setTargetAtTime(0.84, at, 0.025);
      g.setTargetAtTime(node === this.revIn ? this.revLevel : this.delayLevel, at + 0.11, 0.09);
    }
  },

  // Cancel a cell's pending notes. When `at` is supplied, only the formal
  // occurrence at that exact audio time is touched (used by harmony changes).
  cancelTag(tag, at = null) {
    if (!this.ctx || tag == null) return;
    const now = this.ctx.currentTime;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      if (a.tag !== tag || a.startAt <= now) continue;
      if (at != null && Math.abs(a.startAt - at) > 0.001) continue;
      try {
        a.env.gain.cancelScheduledValues(now);
        a.env.gain.setTargetAtTime(0.0001, now, 0.01);
        a.osc.stop(now + 0.05);
      } catch (e) { /* already stopped */ }
      this.active.splice(i, 1);
    }
  },

  // Cancel pending notes and any future effect-duck automation. Ringing
  // notes keep their tails; this is used when the tempo grid is rebuilt.
  cancelFuture(fromTime, formalOnly = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      if (a.startAt <= fromTime) continue;
      if (formalOnly && a.preview) continue;
      try {
        a.env.gain.cancelScheduledValues(now);
        a.env.gain.setTargetAtTime(0.0001, now, 0.008);
        a.osc.stop(now + 0.04);
      } catch (e) { /* already stopped */ }
      this.active.splice(i, 1);
    }
    for (const node of [this.revIn, this.delayIn]) {
      if (!node) continue;
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(node === this.revIn ? this.revLevel : this.delayLevel, now, 0.03);
    }
  },

  // stop everything: pending notes are cut, ringing notes fade smoothly
  cancelAll(fast = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const ringFade = fast ? 0.012 : 0.035;
    const ringStop = fast ? 0.10 : 0.25;
    for (const a of this.active) {
      try {
        a.env.gain.cancelScheduledValues(now);
        if (a.startAt > now) {
          a.env.gain.setTargetAtTime(0.0001, now, 0.008);
          a.osc.stop(now + 0.05);
        } else {
          a.env.gain.setTargetAtTime(0.0001, now, ringFade);
          a.osc.stop(now + ringStop);
        }
      } catch (e) { /* already stopped */ }
    }
    this.active = [];
    if (this.revIn) this.revIn.gain.cancelScheduledValues(now);
    if (this.delayIn) this.delayIn.gain.cancelScheduledValues(now);
    if (this.revIn) this.revIn.gain.setTargetAtTime(this.revLevel, now, 0.03);
    if (this.delayIn) this.delayIn.gain.setTargetAtTime(this.delayLevel, now, 0.03);
  },

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.monitor.gain.cancelScheduledValues(now);
    this.monitor.gain.setValueAtTime(this.monitor.gain.value, now);
    this.monitor.gain.linearRampToValueAtTime(m ? 0.0001 : 0.72, now + 0.18);
  },
};
