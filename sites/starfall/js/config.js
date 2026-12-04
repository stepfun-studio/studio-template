/* ==================================================================
   0. Utilities & environment
   ================================================================== */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_TOUCH = window.matchMedia('(pointer: coarse)').matches;
const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
                  (IS_TOUCH && Math.min(innerWidth, innerHeight) < 820);

const WAVE_SLOTS  = 24;                    // shader uniform array size (fixed)
const MAX_WAVES   = IS_MOBILE ? 12 : 24;   // active ripple sources
const DPR_CAP     = IS_MOBILE ? 1.5 : 2;
const MAX_FALLING = 32;                    // concurrent falling stars
const LOOKAHEAD   = 0.55;                  // seconds of audio scheduled ahead

let DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);
let renderScale = IS_MOBILE ? 0.85 : 1.0;  // adaptive resolution factor
const SCALE_MIN = 0.55, SCALE_MAX = IS_MOBILE ? 0.9 : 1.0;

// Photographic water plate, resolved relative to this template directory.
const WATER_TEXTURE_SRC = 'assets/water-reference.png';


const DEFAULT_BPM = 96;
const MIN_BPM = 60;
const MAX_BPM = 140;
const STEPS_PER_BAR = 8;
const BARS = 4;
const LOOP_STEPS = STEPS_PER_BAR * BARS;   // 32 eighth-note steps

// All musical time derives from the live tempo. One step is an eighth note.
function stepDuration() { return 30 / state.bpm; }
function barDuration() { return stepDuration() * STEPS_PER_BAR; }
function loopDuration() { return stepDuration() * LOOP_STEPS; }

// C natural minor · four-bar loop (all triads: root / third / fifth)
const CHORDS = [
  { name: 'Cm', root: 60, tones: [0, 3, 7] },   // C  Eb G   — minor
  { name: 'Ab', root: 68, tones: [0, 4, 7] },   // Ab C  Eb  — major
  { name: 'Eb', root: 63, tones: [0, 4, 7] },   // Eb G  Bb  — major
  { name: 'Bb', root: 58, tones: [0, 4, 7] },   // Bb D  F   — major
];

const CHORD_LIBRARY = {
  Cm: { name: 'Cm', root: 60, tones: [0, 3, 7] },
  Ab: { name: 'Ab', root: 68, tones: [0, 4, 7] },
  Eb: { name: 'Eb', root: 63, tones: [0, 4, 7] },
  Bb: { name: 'Bb', root: 58, tones: [0, 4, 7] },
  Fm: { name: 'Fm', root: 65, tones: [0, 3, 7] },
  Gm: { name: 'Gm', root: 67, tones: [0, 3, 7] },
};
const DEFAULT_CHORD_NAMES = ['Cm', 'Ab', 'Eb', 'Bb'];
const DEFAULT_RESONANCE = 0.45;

// motif[i] selects a chord tone: 0 = root, 1 = third, 2 = fifth.
// Each voice also carries its own visual identity (size, fall, ripple).
const VOICES = [
  { key: 'SHIMMER',  oct:  24, motif: [0,2,1,2,0,2,1,2],
    gain: 0.32, dur: 1.05, rev: 0.34, del: 0.08, pan:  0.28,
    size: 5.0, rest: 2.6, fallMs: 250, wave: 0.55, glow: 1.15 },
  { key: 'ECHO',     oct:   7, motif: [1,2,2,1,1,2,2,1],
    gain: 0.28, dur: 1.25, rev: 0.30, del: 0.28, pan: -0.32,
    size: 5.8, rest: 3.0, fallMs: 300, wave: 0.70, glow: 1.00 },
  { key: 'MELODY',   oct:   0, motif: [0,2,1,2,0,1,0,2],
    gain: 0.46, dur: 0.90, rev: 0.22, del: 0.10, pan:  0.08,
    size: 6.4, rest: 3.3, fallMs: 300, wave: 0.90, glow: 1.05 },
  { key: 'ARPEGGIO', oct:  12, motif: [0,1,2,1,0,1,2,1],
    gain: 0.30, dur: 0.32, rev: 0.12, del: 0.14, pan: -0.18,
    size: 5.4, rest: 2.8, fallMs: 265, wave: 0.80, glow: 0.95 },
  { key: 'PULSE',    oct: -12, motif: [0,0,2,2,0,0,2,2],
    gain: 0.42, dur: 0.46, rev: 0.04, del: 0.00, pan:  0.00,
    size: 7.0, rest: 3.6, fallMs: 330, wave: 1.15, glow: 0.90 },
  { key: 'DEPTH',    oct: -24, motif: [0,0,0,2,0,0,2,0],
    gain: 0.55, dur: 1.15, rev: 0.03, del: 0.00, pan: -0.06,
    size: 8.2, rest: 4.2, fallMs: 400, wave: 1.60, glow: 0.80 },
];

const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);

function voicePitch(voice, step, chord) {
  const V = VOICES[voice];
  return midiToFreq(chord.root + V.oct + chord.tones[V.motif[step]]);
}
