(() => {
  'use strict';

  const COPY = {
    controls: {
      generator: 'Generator',
      reset: 'Reset all',
      behaviour: 'Behaviour',
      modes: ['Vortex', 'Streams', 'Swarm'],
      seed: 'Composition seed',
      replay: 'Replay',
      variation: 'New seed',
      seedHelp: 'Use 1–999999. Press Enter to replay these settings from the start.',
      flowSpeed: 'Flow speed',
      camera: 'Enable camera ↗',
      camnote: 'Mouse and touch active. Camera motion is processed on this device.',
      save: 'Export A3 image P ↓',
      record: 'Record 12s film ○',
      notice: 'Move to pull the vortex. Hold to push it apart.'
    },
    modes: [
      {
        parameter: 'Vorticity',
        hint: 'Higher values tighten the turns in the flow.',
        caption: 'Circulation from local motion.',
        algorithm: 'velocity = curl(stream_function);\nparticle += velocity * delta_time;\nfield += gesture * influence;'
      },
      {
        parameter: 'Stream tension',
        hint: 'Higher values pull displaced streams back into line faster.',
        caption: 'Separate currents become a shared flow.',
        algorithm: 'velocity = advect(along_stream);\nstream += local_perturbation;\nflow += gesture * influence;'
      },
      {
        parameter: 'Cohesion',
        hint: 'Higher values draw neighbouring particles closer together.',
        caption: 'Alignment. Cohesion. Separation.',
        algorithm: 'velocity += alignment(neighbours);\nvelocity += cohesion - separation;\nparticle += velocity * delta_time;'
      }
    ],
    states: {
      pause: ['Pause motion Ⅱ', 'Resume motion ▷'],
      fullscreen: ['Enter fullscreen ↗', 'Exit fullscreen ↙'],
      camera: ['Enable camera ↗', 'Disable camera ×'],
      field: [
        'Autonomous field',
        'Attracting / move to sculpt',
        'Repelling / hold to scatter',
        'Recovering / autonomous field',
        'Motion detected',
        'Camera listening'
      ],
      seedInvalid: 'Enter a whole number from 1 to 999999.',
      replay: '{mode} / Seed {seed} restarted.',
      reset: 'Defaults restored / Vortex / Seed 3817.',
      cameraDenied: 'Camera unavailable or permission denied. Mouse and touch remain active.',
      cameraActive: 'Move a hand to pull the field. Larger movements disperse it. Motion sensing, not finger recognition.',
      poster: [
        'Preparing A3 / 3508 × 4961 pixels…',
        'A3 image exported. Print at 297 × 420 mm.',
        'Export failed. Please try again.'
      ],
      record: [
        'Recording…',
        'Recording the landscape artwork for 12 seconds. Interact now.',
        'Film exported.'
      ]
    }
  };

  const MODE_NAMES = COPY.controls.modes;
  const STEP = 1 / 30;
  const $ = (id) => document.getElementById(id);
  const canvas = $('art');
  const stage = $('stage');
  const cursor = $('cursor');
  const panel = $('panel');
  const modeButtons = Array.from(document.querySelectorAll('[data-mode]'));
  const seedInput = $('seedInput');
  const tensionInput = $('tension');
  const energyInput = $('energy');
  const pauseButton = $('pause');
  const cameraButton = $('camera');
  const saveButton = $('save');
  const recordButton = $('record');
  const fullscreenButton = $('fullscreen');
  const notice = $('notice');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const state = {
    mode: 0,
    seed: 3817,
    strength: 52,
    speed: 35,
    paused: reducedMotion.matches,
    camera: false,
    recording: false,
    exporting: false
  };

  const field = createParticleField(canvas);
  let pointerInside = false;
  let pointerDown = false;
  let activePointerId = null;
  let lastPointer = null;
  let recovering = false;
  let recoverTimer = 0;
  let lastFrame = performance.now();
  let accumulator = 0;
  let lastStatsUpdate = 0;
  let resizeFrame = 0;

  let cameraStream = null;
  let cameraTimer = 0;
  let cameraEpoch = 0;
  let previousCameraFrame = null;
  let lastCameraMotion = 0;
  const cameraVideo = document.createElement('video');
  cameraVideo.autoplay = true;
  cameraVideo.muted = true;
  cameraVideo.playsInline = true;
  const cameraSample = document.createElement('canvas');
  cameraSample.width = 80;
  cameraSample.height = 60;
  const cameraContext = cameraSample.getContext('2d', { willReadFrequently: true });

  let mediaRecorder = null;
  let mediaStream = null;
  let recordTimer = 0;
  let recordChunks = [];

  function speedMultiplier(value = state.speed) {
    return (0.5 + value * 0.019).toFixed(2);
  }

  function setNotice(message) {
    notice.textContent = message;
  }

  function setButtonText(button, text) {
    button.textContent = text;
  }

  function updateStats() {
    const stats = field.stats;
    $('stats').textContent = `${stats.count.toLocaleString('en-US')} particles / ${stats.time.toFixed(1)} s`;
    $('playback').textContent = `${stats.speed}×`;
  }

  function updateFieldState() {
    let text = COPY.states.field[0];
    if (pointerDown) {
      text = COPY.states.field[2];
    } else if (pointerInside) {
      text = COPY.states.field[1];
    } else if (state.camera) {
      text = performance.now() - lastCameraMotion < 650 ? COPY.states.field[4] : COPY.states.field[5];
    } else if (recovering) {
      text = COPY.states.field[3];
    }
    $('fieldstate').textContent = text;
  }

  function updateUI() {
    const study = COPY.modes[state.mode];
    $('study').textContent = `${MODE_NAMES[state.mode]} / Seed ${state.seed}`;
    $('modecaption').textContent = study.caption;
    $('modecaption').className = state.mode === 0 ? 'circulation' : state.mode === 1 ? 'streams' : '';
    $('algorithm').textContent = study.algorithm;
    $('tensionLabel').textContent = study.parameter;
    $('strengthHint').textContent = study.hint;
    $('tensionvalue').textContent = `${state.strength}%`;
    $('energyvalue').textContent = `${speedMultiplier()}×`;
    tensionInput.value = String(state.strength);
    energyInput.value = String(state.speed);
    seedInput.value = String(state.seed);
    seedInput.removeAttribute('aria-invalid');
    modeButtons.forEach((button, index) => {
      const selected = index === state.mode;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    setButtonText(pauseButton, COPY.states.pause[state.paused ? 1 : 0]);
    setButtonText(cameraButton, COPY.states.camera[state.camera ? 1 : 0]);
    if (!state.recording) setButtonText(recordButton, COPY.controls.record);
    updateStats();
    updateFieldState();
  }

  function resetField(showReplay = false) {
    field.leave();
    field.release();
    field.reset({
      mode: state.mode,
      seed: state.seed,
      strength: state.strength,
      speed: state.speed
    });
    updateUI();
    if (showReplay) {
      setNotice(COPY.states.replay.replace('{mode}', MODE_NAMES[state.mode]).replace('{seed}', String(state.seed)));
    }
  }

  function fitCanvas() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      resetField(false);
    }
  }

  function scheduleFit() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(fitCanvas);
  }

  function setPaused(paused) {
    state.paused = paused;
    accumulator = 0;
    lastFrame = performance.now();
    setButtonText(pauseButton, COPY.states.pause[paused ? 1 : 0]);
  }

  function selectMode(index) {
    if (index === state.mode) return;
    state.mode = index;
    resetField(false);
  }

  function applySeed() {
    const value = Number(seedInput.value);
    if (!Number.isInteger(value) || value < 1 || value > 999999) {
      seedInput.setAttribute('aria-invalid', 'true');
      setNotice(COPY.states.seedInvalid);
      seedInput.focus();
      return;
    }
    state.seed = value;
    resetField(true);
  }

  function newSeed() {
    let next = state.seed;
    while (next === state.seed) next = 1 + Math.floor(Math.random() * 999999);
    state.seed = next;
    resetField(true);
  }

  function resetAll() {
    stopCamera();
    state.mode = 0;
    state.seed = 3817;
    state.strength = 52;
    state.speed = 35;
    setPaused(reducedMotion.matches);
    recovering = false;
    pointerInside = false;
    pointerDown = false;
    activePointerId = null;
    lastPointer = null;
    cursor.classList.remove('visible', 'pushing');
    resetField(false);
    setNotice(COPY.states.reset);
  }

  function updateParameter(kind, value) {
    if (kind === 'strength') {
      state.strength = Math.max(0, Math.min(100, Number(value)));
      $('tensionvalue').textContent = `${state.strength}%`;
    } else {
      state.speed = Math.max(0, Math.min(100, Number(value)));
      $('energyvalue').textContent = `${speedMultiplier()}×`;
    }
    field.setParameters(state.strength, state.speed);
    if (state.paused) resetField(false);
    updateStats();
  }

  function normalizedPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
      localX: event.clientX - rect.left,
      localY: event.clientY - rect.top
    };
  }

  function positionCursor(point) {
    cursor.style.left = `${point.localX}px`;
    cursor.style.top = `${point.localY}px`;
  }

  function clearRecoveryTimer() {
    clearTimeout(recoverTimer);
    recoverTimer = 0;
  }

  function markRecovering() {
    recovering = true;
    clearRecoveryTimer();
    recoverTimer = window.setTimeout(() => {
      if (!pointerInside && !state.camera) {
        recovering = false;
        updateFieldState();
      }
    }, 1800);
    updateFieldState();
  }

  function handlePointerMove(event) {
    if (activePointerId !== null && event.pointerId !== activePointerId) return;
    const point = normalizedPoint(event);
    const now = performance.now();
    let vx = 0;
    let vy = 0;
    if (lastPointer) {
      const dt = Math.max(0.008, (now - lastPointer.time) / 1000);
      vx = (point.x - lastPointer.x) / dt;
      vy = (point.y - lastPointer.y) / dt;
    }
    lastPointer = { x: point.x, y: point.y, time: now };
    pointerInside = true;
    recovering = false;
    clearRecoveryTimer();
    positionCursor(point);
    cursor.classList.add('visible');
    field.gesture(point.x, point.y, vx, vy, pointerDown);
    updateFieldState();
  }

  function handlePointerDown(event) {
    if (event.button !== 0 || activePointerId !== null) return;
    event.preventDefault();
    activePointerId = event.pointerId;
    pointerDown = true;
    pointerInside = true;
    recovering = false;
    clearRecoveryTimer();
    const point = normalizedPoint(event);
    lastPointer = { x: point.x, y: point.y, time: performance.now() };
    positionCursor(point);
    cursor.classList.add('visible', 'pushing');
    try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
    field.gesture(point.x, point.y, 0, 0, true);
    updateFieldState();
  }

  function finishPointer(event) {
    if (activePointerId !== null && event.pointerId !== activePointerId) return;
    pointerDown = false;
    activePointerId = null;
    cursor.classList.remove('pushing');
    field.release();
    try {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    } catch (_) {}
    if (pointerInside) {
      updateFieldState();
    } else {
      markRecovering();
    }
  }

  function handlePointerLeave() {
    if (pointerDown) return;
    pointerInside = false;
    lastPointer = null;
    cursor.classList.remove('visible');
    field.leave();
    markRecovering();
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch (_) {}
  }

  function updateFullscreenLabel() {
    setButtonText(fullscreenButton, COPY.states.fullscreen[document.fullscreenElement ? 1 : 0]);
  }

  async function startCamera() {
    if (state.camera) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setNotice(COPY.states.cameraDenied);
      return;
    }
    const epoch = ++cameraEpoch;
    cameraButton.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      if (epoch !== cameraEpoch) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStream = stream;
      cameraVideo.srcObject = stream;
      await cameraVideo.play();
      previousCameraFrame = null;
      lastCameraMotion = 0;
      state.camera = true;
      setButtonText(cameraButton, COPY.states.camera[1]);
      setNotice(COPY.states.cameraActive);
      cameraTimer = window.setInterval(sampleCamera, 70);
      updateFieldState();
    } catch (_) {
      if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
      state.camera = false;
      setButtonText(cameraButton, COPY.states.camera[0]);
      setNotice(COPY.states.cameraDenied);
      updateFieldState();
    } finally {
      if (epoch === cameraEpoch) cameraButton.disabled = false;
    }
  }

  function stopCamera() {
    cameraEpoch++;
    clearInterval(cameraTimer);
    cameraTimer = 0;
    if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
    cameraVideo.pause();
    cameraVideo.srcObject = null;
    previousCameraFrame = null;
    state.camera = false;
    cameraButton.disabled = false;
    setButtonText(cameraButton, COPY.states.camera[0]);
    if (!pointerInside) field.leave();
    updateFieldState();
  }

  function sampleCamera() {
    if (!state.camera || cameraVideo.readyState < 2) return;
    try {
      cameraContext.drawImage(cameraVideo, 0, 0, cameraSample.width, cameraSample.height);
      const frame = cameraContext.getImageData(0, 0, cameraSample.width, cameraSample.height).data;
      if (previousCameraFrame) {
        let motionPixels = 0;
        let sumX = 0;
        let sumY = 0;
        for (let y = 0; y < cameraSample.height; y++) {
          for (let x = 0; x < cameraSample.width; x++) {
            const index = (y * cameraSample.width + x) * 4;
            const difference = Math.abs(frame[index] - previousCameraFrame[index])
              + Math.abs(frame[index + 1] - previousCameraFrame[index + 1])
              + Math.abs(frame[index + 2] - previousCameraFrame[index + 2]);
            if (difference > 95) {
              motionPixels++;
              sumX += x;
              sumY += y;
            }
          }
        }
        if (motionPixels > 18) {
          const x = 1 - sumX / motionPixels / (cameraSample.width - 1);
          const y = sumY / motionPixels / (cameraSample.height - 1);
          field.camera(x, y, Math.min(1, motionPixels / 250));
          lastCameraMotion = performance.now();
          if (!pointerInside && !pointerDown) updateFieldState();
        } else if (!pointerInside && !pointerDown && performance.now() - lastCameraMotion >= 650) {
          updateFieldState();
        }
      }
      previousCameraFrame = new Uint8ClampedArray(frame);
    } catch (_) {
      stopCamera();
      setNotice(COPY.states.cameraDenied);
    }
  }

  function nextPaint() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function exportPoster() {
    if (state.exporting) return;
    state.exporting = true;
    saveButton.disabled = true;
    setNotice(COPY.states.poster[0]);
    try {
      await nextPaint();
      if (document.fonts && document.fonts.load) {
        await Promise.all([
          document.fonts.load('400 100px "Field Display"'),
          document.fonts.load('400 20px "Bodoni Moda"'),
          document.fonts.ready
        ]);
      }
      const printCanvas = document.createElement('canvas');
      printCanvas.width = 3508;
      printCanvas.height = 4961;
      await nextPaint();
      field.poster(printCanvas);
      const blob = await new Promise((resolve) => printCanvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG encoding failed');
      downloadBlob(blob, `Emergence-${MODE_NAMES[state.mode]}-${state.seed}-A3.png`);
      setNotice(COPY.states.poster[1]);
    } catch (_) {
      setNotice(COPY.states.poster[2]);
    } finally {
      state.exporting = false;
      saveButton.disabled = false;
    }
  }

  function supportedRecordingType() {
    if (!window.MediaRecorder || !canvas.captureStream) return '';
    return [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4'
    ].find((type) => MediaRecorder.isTypeSupported(type)) || '';
  }

  function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  }

  function startRecording() {
    if (state.recording) return;
    const mimeType = supportedRecordingType();
    if (!mimeType) {
      recordButton.disabled = true;
      return;
    }
    try {
      mediaStream = canvas.captureStream(30);
      recordChunks = [];
      mediaRecorder = new MediaRecorder(mediaStream, { mimeType, videoBitsPerSecond: 12000000 });
      mediaRecorder.addEventListener('dataavailable', (event) => {
        if (event.data && event.data.size) recordChunks.push(event.data);
      });
      mediaRecorder.addEventListener('stop', () => {
        const type = mediaRecorder.mimeType || mimeType;
        const blob = new Blob(recordChunks, { type });
        const extension = type.includes('mp4') ? 'mp4' : 'webm';
        if (blob.size) downloadBlob(blob, `Emergence-${MODE_NAMES[state.mode]}-${state.seed}-12s.${extension}`);
        mediaStream.getTracks().forEach((track) => track.stop());
        mediaStream = null;
        mediaRecorder = null;
        recordChunks = [];
        state.recording = false;
        recordButton.disabled = false;
        setButtonText(recordButton, COPY.controls.record);
        setNotice(COPY.states.record[2]);
      });
      mediaRecorder.start(250);
      state.recording = true;
      recordButton.disabled = true;
      setButtonText(recordButton, COPY.states.record[0]);
      setNotice(COPY.states.record[1]);
      recordTimer = window.setTimeout(stopRecording, 12000);
    } catch (_) {
      state.recording = false;
      recordButton.disabled = false;
      setButtonText(recordButton, COPY.controls.record);
      if (mediaStream) mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
      mediaRecorder = null;
    }
  }

  function animate(now) {
    const elapsed = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!state.paused) {
      accumulator += elapsed;
      let steps = 0;
      while (accumulator >= STEP && steps < 3) {
        field.step();
        accumulator -= STEP;
        steps++;
      }
      if (steps === 3 && accumulator >= STEP) accumulator = 0;
    } else {
      accumulator = 0;
    }
    if (now - lastStatsUpdate > 180) {
      updateStats();
      lastStatsUpdate = now;
    }
    requestAnimationFrame(animate);
  }

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => selectMode(Number(button.dataset.mode)));
  });
  $('applySeed').addEventListener('click', applySeed);
  $('variation').addEventListener('click', newSeed);
  $('reset').addEventListener('click', resetAll);
  seedInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      applySeed();
    }
  });
  tensionInput.addEventListener('input', () => updateParameter('strength', tensionInput.value));
  energyInput.addEventListener('input', () => updateParameter('speed', energyInput.value));
  pauseButton.addEventListener('click', () => setPaused(!state.paused));
  cameraButton.addEventListener('click', () => state.camera ? stopCamera() : startCamera());
  saveButton.addEventListener('click', exportPoster);
  recordButton.addEventListener('click', startRecording);
  fullscreenButton.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFullscreenLabel);

  canvas.addEventListener('pointerenter', handlePointerMove);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('pointerleave', handlePointerLeave);
  canvas.addEventListener('lostpointercapture', (event) => {
    if (activePointerId === event.pointerId) finishPointer(event);
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (
      target.matches('input, textarea, select') || target.isContentEditable
    );
    if (typing || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.key.toLowerCase() === 'p') {
      event.preventDefault();
      exportPoster();
    }
  });

  window.addEventListener('resize', scheduleFit);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleFit).observe(stage);
  document.addEventListener('visibilitychange', () => {
    lastFrame = performance.now();
    accumulator = 0;
  });
  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener('change', (event) => {
      if (event.matches) setPaused(true);
    });
  }
  window.addEventListener('pagehide', () => {
    stopCamera();
    stopRecording();
  });

  updateUI();
  fitCanvas();
  requestAnimationFrame(animate);

  window.__emergence = {
    field,
    state,
    copy: COPY,
    reset: resetField,
    selectMode,
    applySeed,
    newSeed,
    resetAll,
    setPaused,
    exportPoster,
    startRecording,
    stopRecording,
    startCamera,
    stopCamera,
    getSnapshot() {
      const rect = canvas.getBoundingClientRect();
      return {
        state: { ...state },
        stats: { ...field.stats },
        canvas: { width: canvas.width, height: canvas.height, cssWidth: rect.width, cssHeight: rect.height },
        cursor: { visible: cursor.classList.contains('visible'), pushing: cursor.classList.contains('pushing') },
        fieldState: $('fieldstate').textContent
      };
    }
  };
})();
