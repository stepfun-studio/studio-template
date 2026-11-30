/* ==================================================================
   3. Recorder — composite canvas + master audio → downloadable video
   ================================================================== */
const Recorder = {
  supported: typeof window.MediaRecorder === 'function' &&
             !!(window.AudioContext || window.webkitAudioContext),
  recording: false, recorder: null, stream: null, audioDest: null,
  canvas: null, ctx: null, chunks: [], mimeType: '', lastBlob: null,
  extension: 'webm', startedAt: 0, finishing: false, hasVideo: false,

  pickMimeType(video) {
    const candidates = video ? [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4;codecs=h264,aac',
      'video/mp4',
    ] : [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/mp4;codecs=mp4a.40.2',
    ];
    for (const type of candidates) {
      if (typeof window.MediaRecorder.isTypeSupported !== 'function' ||
          window.MediaRecorder.isTypeSupported(type)) return type;
    }
    return '';
  },

  resize() {
    if (!this.canvas) return;
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(1, 1280 / Math.max(w, h));
    this.canvas.width = Math.max(2, Math.round(w * scale / 2) * 2);
    this.canvas.height = Math.max(2, Math.round(h * scale / 2) * 2);
  },

  start() {
    if (this.recording || !this.supported || !AudioEngine.init()) return;
    AudioEngine.resume();
    this.lastBlob = null;
    this.chunks = [];
    this.finishing = false;
    this.audioDest = AudioEngine.ctx.createMediaStreamDestination();
    AudioEngine.comp.connect(this.audioDest);

    let stream = null;
    let hasVideo = false;
    if (typeof HTMLCanvasElement !== 'undefined' &&
        typeof HTMLCanvasElement.prototype.captureStream === 'function') {
      this.canvas = document.createElement('canvas');
      this.resize();
      this.ctx = this.canvas.getContext('2d');
      try {
        stream = this.canvas.captureStream(30);
        hasVideo = stream.getVideoTracks().length > 0;
      } catch (_) { stream = null; }
    }

    let mimeType = this.pickMimeType(hasVideo);
    if (!mimeType && hasVideo) {
      if (stream) stream.getTracks().forEach(track => track.stop());
      stream = null;
      hasVideo = false;
      mimeType = this.pickMimeType(false);
    }
    if (!mimeType) { this.cleanup(); this.syncUI(); return; }

    if (!stream) stream = this.audioDest.stream;
    else for (const track of this.audioDest.stream.getAudioTracks()) stream.addTrack(track);
    this.stream = stream;
    this.hasVideo = hasVideo;
    this.mimeType = mimeType;

    try {
      this.recorder = new window.MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 5_000_000,
        audioBitsPerSecond: 128_000,
      });
    } catch (_) {
      try { this.recorder = new window.MediaRecorder(stream, { mimeType }); }
      catch (error) { console.warn('STARFALL: recorder init failed', error); this.cleanup(); this.syncUI(); return; }
    }

    this.recorder.ondataavailable = event => {
      if (event.data && event.data.size) this.chunks.push(event.data);
    };
    this.recorder.onstop = () => this.finish();
    this.recorder.onerror = event => {
      console.warn('STARFALL: recorder error', event.error || event);
      this.recording = false;
      this.syncUI();
      if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
      else this.finish();
    };
    try {
      this.recorder.start(250);
    } catch (error) {
      console.warn('STARFALL: recorder start failed', error);
      this.cleanup();
      this.syncUI();
      return;
    }
    this.recording = true;
    this.startedAt = performance.now();
    this.syncUI();
  },

  stop() {
    if (!this.recording) return;
    this.recording = false;
    this.syncUI();
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    else this.finish();
  },

  toggle() { this.recording ? this.stop() : this.start(); },

  finish() {
    if (this.finishing) return;
    this.finishing = true;
    if (this.chunks.length) {
      this.lastBlob = new Blob(this.chunks, { type: this.mimeType });
      this.extension = this.mimeType.includes('mp4') ? 'mp4' : 'webm';
    } else {
      this.lastBlob = null;
    }
    this.chunks = [];
    this.recording = false;
    this.cleanup();
    this.finishing = false;
    this.syncUI();
  },

  cleanup() {
    if (this.stream) this.stream.getTracks().forEach(track => track.stop());
    if (this.audioDest) {
      try { AudioEngine.comp.disconnect(this.audioDest); } catch (_) {}
    }
    this.stream = null;
    this.audioDest = null;
    this.recorder = null;
    this.canvas = null;
    this.ctx = null;
    this.hasVideo = false;
  },

  drawFrame() {
    if (!this.recording || !this.hasVideo || !this.ctx) return;
    const w = this.canvas.width, h = this.canvas.height;
    this.ctx.drawImage(waterCanvas, 0, 0, w, h);
    this.ctx.drawImage(starCanvas, 0, 0, w, h);
  },

  export() {
    if (!this.lastBlob || this.recording) return false;
    const url = URL.createObjectURL(this.lastBlob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    link.href = url;
    link.download = `starfall-${stamp}.${this.extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  },

  syncUI() {
    const button = $('recordBtn');
    const label = $('recordLabel');
    if (button) {
      button.disabled = !this.supported;
      button.classList.toggle('recording', this.recording);
      button.classList.toggle('toggled', this.recording);
      button.setAttribute('aria-pressed', this.recording ? 'true' : 'false');
      button.setAttribute('aria-label', this.recording ? 'Stop recording' : 'Start recording');
      button.title = this.supported
        ? (this.recording ? 'Stop recording' : 'Record picture and sound')
        : 'Recording is not supported in this browser';
    }
    if (label) label.textContent = this.recording ? 'Stop' : 'Record';
    const exportButton = $('exportBtn');
    if (exportButton) {
      exportButton.disabled = this.recording || !this.lastBlob;
      exportButton.title = this.lastBlob ? 'Download the last recording' : 'Record something first';
    }
  },
};
