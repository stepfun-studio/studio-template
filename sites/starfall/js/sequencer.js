let noteId = 0;

const Sequencer = {
  pattern: Array.from({ length: 6 }, () => Array(8).fill(null)),
  notes: [],

  reset() {
    this.pattern = Array.from({ length: 6 }, () => Array(8).fill(null));
    this.notes = [];
  },

  // Maps a touch onto the hidden grid but keeps the true visual
  // coordinates — a star is never snapped to a cell centre.
  // Returns null (and deletes the existing note) when the cell is taken.
  place(x, y) {
    const step  = clamp(Math.floor(x / innerWidth  * 8), 0, 7);
    const voice = clamp(Math.floor(y / innerHeight * 6), 0, 5);
    const existing = this.pattern[voice][step];
    if (existing) { this.remove(existing); return null; }
    const note = {
      id: ++noteId, x, y, step, voice, rested: false,
      joinArmed: false, previewAt: 0, previewPending: false,
      phase: (((x * 0.37 + y * 0.71) % TAU) + TAU) % TAU,
    };
    this.pattern[voice][step] = note;
    this.notes.push(note);
    return note;
  },

  remove(note) {
    if (this.pattern[note.voice][note.step] === note) {
      this.pattern[note.voice][note.step] = null;
    }
    const i = this.notes.indexOf(note);
    if (i >= 0) this.notes.splice(i, 1);
    AudioEngine.cancelTag(note.id);          // no ghost notes from this cell
    StarSystem.cancelFalling(note);          // star still in the air fades out
    StarSystem.dissolve(note);               // marker (if any) disperses
  },

  cellAt(x, y) {
    const step  = clamp(Math.floor(x / innerWidth  * 8), 0, 7);
    const voice = clamp(Math.floor(y / innerHeight * 6), 0, 5);
    return this.pattern[voice][step];
  },

  hitTest(x, y) {
    const r = IS_TOUCH ? 36 : 28;            // generous hit area for tiny stars
    let best = null, bd = r;
    for (const n of this.notes) {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  },
};
