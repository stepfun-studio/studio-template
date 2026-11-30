/* PIXEL LOOM · 核心编织逻辑
 * WeaveModel 只维护数据；renderer 仅根据数据绘制，二者互不依赖 DOM。
 * 行序：从织口向下依次排列，最新一行在末尾，布料自然向下生长。
 */
(function () {
  'use strict';

  const SIZE = 32;
  const $ = (selector) => document.querySelector(selector);

  /* -------------------- 数据层 -------------------- */
  class WeaveModel {
    constructor() {
      this.rows = [];
      this.warp = new Array(SIZE).fill(false);
      this.warpColors = new Array(SIZE).fill(null);
      this.editMode = 'warp';
      this.color = '#b5563f';
      this.colorName = '砖红';
      this.direction = 1;
      this.resetWarp();
    }

    // 先放好几根经线作为起点，剩余虚线由用户沿着静态指引逐根串满。
    resetWarp() {
      this.rows = [];
      this.warp.fill(false);
      this.warpColors.fill(null);
      this.editMode = 'warp';
      this.direction = 1;
      for (let x = 0; x < 8; x += 2) {
        this.warpColors[x] = this.color;
        this.warp[x] = Math.floor(x / 2) % 2 === 0;
      }
    }

    get warpReady() {
      for (let x = 0; x < SIZE; x += 2) {
        if (!this.warpColors[x]) return false;
      }
      return true;
    }

    get strungWarpCount() {
      return this.warpColors.filter(Boolean).length;
    }

    nextWarpIndex() {
      for (let x = 0; x < SIZE; x += 2) {
        if (!this.warpColors[x]) return x;
      }
      return -1;
    }

    stringWarp(index, color) {
      if (index < 0 || index >= SIZE || index % 2 === 1 || this.warpReady || this.warpColors[index]) return false;
      this.warpColors[index] = color;
      this.warp[index] = Math.floor(index / 2) % 2 === 0;
      return true;
    }

    nextRowY() {
      for (let y = 0; y < SIZE; y++) {
        if (!this.rows.some((row) => row.y === y)) return y;
      }
      return SIZE - 1;
    }

    setColor(color, name) {
      this.color = color;
      this.colorName = name;
    }

    startRow() {
      const row = {
        color: this.color,
        // 每一行可包含多段颜色，便于织到中途松手换色后继续。
        segments: [{ from: 0, to: 0, color: this.color }],
        // 保存交织结果：true = 经线覆盖，false = 纬线覆盖。
        over: this.warp.slice(),
        // 锁定本次编织使用的经线颜色，后续编辑不影响已完成织物。
        warpColors: this.warpColors.slice(),
        length: 0,
        fromLeft: this.direction === 1,
        completed: false,
        sample: false,
        loose: false,
        locked: true,
        y: this.nextRowY()
      };
      this.rows.push(row);
      if (this.rows.length > SIZE) this.rows.shift();
      return row;
    }

    extendRow(row, length, color = row.color) {
      const nextLength = Math.max(row.length, Math.min(SIZE, length));
      if (nextLength > row.length) {
        if (!Array.isArray(row.segments) || !row.segments.length) {
          row.segments = [{ from: 0, to: row.length, color: row.color }];
        }
        const last = row.segments[row.segments.length - 1];
        if (last.color === color && last.to === row.length) {
          last.to = nextLength;
        } else {
          row.segments.push({ from: row.length, to: nextLength, color });
        }
      }
      row.length = nextLength;
      row.color = color;
      if (row.length >= SIZE && !row.completed) {
        row.completed = true;
        this.direction *= -1;
      }
    }

    undo() {
      // 竖经是起点，只撤销用户后来织入的行。
      return this.rows.length > 0 && !this.rows[this.rows.length - 1].sample ? this.rows.pop() : null;
    }

    clear() {
      this.resetWarp();
    }
  }

  const model = new WeaveModel();
  let isWeaving = false;
  let soundEnabled = true;
  let audioContext = null;

  /* -------------------- 声音反馈 -------------------- */
  function getAudio() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioContext = new AudioContextClass();
    }
    if (audioContext && audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  }

  function playNoise(duration, frequency, volume) {
    if (!soundEnabled) return;
    const audio = getAudio();
    if (!audio) return;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  }

  function playWood() {
    if (!soundEnabled) return;
    const audio = getAudio();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(150, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(55, audio.currentTime + 0.12);
    gain.gain.setValueAtTime(0.16, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.14);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.15);
  }

  const soundToggle = $('#soundToggle');
  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute('aria-label', soundEnabled ? '关闭音效' : '开启音效');
    $('#soundLabel').textContent = soundEnabled ? '音效 开' : '音效 关';
    if (soundEnabled) playWood();
  });

  /* -------------------- 渲染层 -------------------- */
  const weaveCanvas = $('#weaveCanvas');
  const previewCanvas = $('#previewCanvas');
  const finishCanvas = $('#finishCanvas');
  const weaveCtx = weaveCanvas.getContext('2d');
  const previewCtx = previewCanvas.getContext('2d');
  const finishCtx = finishCanvas.getContext('2d');
  weaveCtx.imageSmoothingEnabled = false;
  previewCtx.imageSmoothingEnabled = false;
  finishCtx.imageSmoothingEnabled = false;

  const WARP_COLORS = ['#d8c9a8', '#b8a77f', '#8c7b59', '#d8c9a8', '#b8a77f', '#8c7b59', '#d8c9a8', '#b8a77f'];
  const EMPTY = '#efe6d2';
  const CELL = 8;
  const CANVAS_SIZE = SIZE * CELL;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function shadeColor(hex, amount) {
    const value = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (value >> 16) + amount));
    const g = Math.max(0, Math.min(255, ((value >> 8) & 255) + amount));
    const b = Math.max(0, Math.min(255, (value & 255) + amount));
    return `rgb(${r},${g},${b})`;
  }

  // 每个经纬格绘制为一段有高光、阴影和纤维细节的纱线。
  function paintThread(ctx, x, y, color, vertical, alpha = 1) {
    const px = x * CELL;
    const py = y * CELL;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = shadeColor(color, -42);
    ctx.fillRect(px, py, CELL, CELL);
    if (vertical) {
      ctx.fillStyle = color;
      ctx.fillRect(px + 1, py, CELL - 2, CELL);
      ctx.fillStyle = shadeColor(color, 34);
      ctx.fillRect(px + 1, py, 1, CELL);
      ctx.fillStyle = shadeColor(color, -24);
      ctx.fillRect(px + CELL - 3, py, 2, CELL);
      ctx.fillStyle = shadeColor(color, 20);
      ctx.fillRect(px + 3, py + ((x * 3 + y * 5) % 5), 1, 2);
    } else {
      ctx.fillStyle = color;
      ctx.fillRect(px, py + 1, CELL, CELL - 2);
      ctx.fillStyle = shadeColor(color, 34);
      ctx.fillRect(px, py + 1, CELL, 1);
      ctx.fillStyle = shadeColor(color, -24);
      ctx.fillRect(px, py + CELL - 3, CELL, 2);
      ctx.fillStyle = shadeColor(color, 20);
      ctx.fillRect(px + ((x * 5 + y * 3) % 5), py + 3, 2, 1);
    }
    ctx.restore();
  }

  function warpColor(row, x) {
    return (row ? row.warpColors[x] : model.warpColors[x]) || WARP_COLORS[x % WARP_COLORS.length];
  }

  function weftColorAt(row, progressIndex) {
    if (!row.segments || !row.segments.length) return row.color;
    const segment = row.segments.find((item) => progressIndex >= item.from && progressIndex < item.to);
    return segment ? segment.color : row.color;
  }

  function rowColors(row) {
    return row.segments && row.segments.length ? row.segments.map((segment) => segment.color) : [row.color];
  }

  // 竖经是底布：未串的经位显示虚线导槽，串好后锁定颜色。
  // 织机画面只把“下一根”标成低饱和橄榄色，不闪烁、不发亮。
  function paintWarpBase(ctx, alpha = 0.9, showNextGuide = false) {
    const nextWarp = showNextGuide && model.editMode === 'warp' && !model.warpReady
      ? model.nextWarpIndex()
      : -1;
    for (let x = 0; x < SIZE; x += 2) {
      const color = model.warpColors[x];
      if (color) {
        for (let y = 0; y < SIZE; y++) paintThread(ctx, x, y, color, true, alpha);
      } else if (x === nextWarp) {
        ctx.save();
        ctx.globalAlpha *= 0.16;
        ctx.fillStyle = '#6f7549';
        ctx.fillRect(x * CELL, 0, CELL, CANVAS_SIZE);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#6f7549';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x * CELL - 1, 2, CELL + 2, CANVAS_SIZE - 4);
        ctx.setLineDash([]);
        ctx.fillStyle = '#6f7549';
        ctx.beginPath();
        ctx.moveTo(x * CELL + 1, 4);
        ctx.lineTo(x * CELL + 7, 4);
        ctx.lineTo(x * CELL + 4, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(x * CELL + 2, CANVAS_SIZE - 8, 4, 4);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha *= 0.48;
        ctx.strokeStyle = '#a88c68';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.strokeRect(x * CELL - 1, 2, CELL + 2, CANVAS_SIZE - 4);
        ctx.restore();
      }
    }
  }

  // mix=0 为纬线覆盖，mix=1 为经线覆盖，中间值用于平滑替换。
  function paintWeft(ctx, row, y, mix) {
    const filled = row.length === undefined ? SIZE : row.length;
    const fromLeft = row.fromLeft !== false;
    for (let x = 0; x < SIZE; x++) {
      const woven = fromLeft ? x < filled : x >= SIZE - filled;
      if (!woven) continue;
      const progressIndex = fromLeft ? x : SIZE - 1 - x;
      const threadColor = weftColorAt(row, progressIndex);
      const over = x % 2 === 1 ? 0 : (mix ? mix[x] : (row.over[x] ? 1 : 0));
      if (over > 0 && over < 1) {
        paintThread(ctx, x, y, threadColor, false);
        paintThread(ctx, x, y, warpColor(row, x), true, over);
      } else {
        paintThread(ctx, x, y, over ? warpColor(row, x) : threadColor, over === 1);
      }
    }
  }

  function renderLoom() {
    weaveCtx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    weaveCtx.fillStyle = EMPTY;
    weaveCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // 先画带间距的竖经，再逐行覆盖纬线。
    paintWarpBase(weaveCtx, 0.9, true);
    model.rows.forEach((row, index) => {
      const y = row.y ?? index;
      paintWeft(weaveCtx, row, y);
    });

  }

  function renderPreview() {
    previewCtx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    previewCtx.fillStyle = EMPTY;
    previewCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    paintWarpBase(previewCtx, 0.9);
    model.rows.forEach((row, index) => {
      const y = row.y ?? index;
      paintWeft(previewCtx, row, y);
    });
  }

  function renderStatus() {
    $('#specRows').textContent = String(model.rows.length).padStart(2, '0');
    const used = [...new Set(model.rows.flatMap(rowColors))];
    $('#specColors').textContent = used.length ? String(used.length).padStart(2, '0') : '—';
    $('#paletteUsed').innerHTML = Array.from({ length: 4 }, (_, index) => {
      const color = used[index];
      return color
        ? `<span class="chip" style="background:${color}"></span>`
        : '<span class="chip is-empty"></span>';
    }).join('');
    $('#previewEmpty').style.display = model.rows.length ? 'none' : 'flex';
    const hasStringedWarp = model.warpColors.some(Boolean);
    $('#warpStringHint').hidden = model.editMode !== 'warp' || model.warpReady || hasStringedWarp;
    if (!model.rows.length) {
      const previewLabels = $('#previewEmpty').querySelectorAll('span');
      previewLabels[0].textContent = model.warpReady ? '竖经就位' : '经位待串';
      previewLabels[1].textContent = model.warpReady
        ? '选择纬线颜色'
        : `还剩 ${SIZE / 2 - model.strungWarpCount} 根经线`;
    }
    const latest = model.rows[model.rows.length - 1];
    const hasOpenRow = !!(latest && !latest.completed && latest.length < SIZE);
    const edgeRows = hasOpenRow ? latest.y : model.nextRowY();
    const edgePercent = Math.min(94, Math.max(3, edgeRows / SIZE * 100));
    $('#cloth').style.setProperty('--weave-edge', `${edgePercent}%`);
    const canSwitchRow = !!(latest && !latest.completed && latest.length > 0 && model.rows.length < SIZE);
    const hasUserWeave = model.rows.some((row) => !row.sample);
    $('#btnNextRow').disabled = isWeaving || !canSwitchRow;
    $('#btnUndo').disabled = isWeaving || !hasUserWeave;
    $('#btnFinish').disabled = isWeaving || !hasUserWeave;
    $('#statusPos').textContent = `第 ${String(model.rows.length).padStart(2, '0')} / 32 行`;
    $('#weftDirection').textContent = model.direction === 1 ? '纬线 →' : '纬线 ←';
    $('.status-led').style.background = model.rows.length === SIZE ? '#b5563f' : '#6f7549';
    updateModeUI();
    syncGuideCopy();
  }

  function render() {
    renderLoom();
    renderPreview();
    renderStatus();
  }

  /* -------------------- 分步操作指引 -------------------- */
  let guideStep = 0;
  let guideHideTimer = null;
  let guideNotice = '';
  let guideNoticeTimer = null;
  const guideTargets = ['#weaveCanvas', '#weftMode', '#spoolList .spool:not(.is-active)', '#shuttle', null];

  function positionCue() {
    const cue = $('#tutorialCue');
    if (cue.hidden || guideStep >= 4 || !$('#finishOverlay').hidden) return;
    const target = $(guideTargets[guideStep]);
    if (!target) {
      cue.hidden = true;
      return;
    }
    const rect = target.getBoundingClientRect();
    const cueRect = cue.getBoundingClientRect();
    cue.classList.remove('is-inside');
    if (guideStep === 1) {
      const clothRect = $('#cloth').getBoundingClientRect();
      const left = Math.max(12, Math.min(window.innerWidth - cueRect.width - 12, clothRect.left + clothRect.width / 2 - cueRect.width / 2));
      const top = Math.max(12, Math.min(clothRect.top + 58, window.innerHeight - cueRect.height - 12));
      cue.style.left = `${left}px`;
      cue.style.top = `${top}px`;
      cue.classList.remove('is-above');
      cue.classList.add('is-inside');
      return;
    }
    const panel = target.closest('.panel');
    const panelRect = panel ? panel.getBoundingClientRect() : null;
    const toolbarRect = $('.toolbar').getBoundingClientRect();
    const viewportBottom = toolbarRect.top > 0 && toolbarRect.bottom <= window.innerHeight + 1
      ? toolbarRect.top - 10
      : window.innerHeight - 12;
    const gap = 16;
    const panelGap = 26;
    const edge = 14;
    const belowTop = rect.bottom + gap;
    const aboveTop = rect.top - cueRect.height - gap;
    const fitsBelow = !panelRect || belowTop + cueRect.height <= panelRect.bottom - edge;
    const fitsAbove = !panelRect || aboveTop >= panelRect.top + edge;
    let top = belowTop;
    let above = false;

    if (!fitsBelow && fitsAbove) {
      top = aboveTop;
      above = true;
    } else if (!fitsBelow && panelRect) {
      const spaceBelow = viewportBottom - (panelRect.bottom + panelGap);
      const spaceAbove = (panelRect.top - panelGap) - cueRect.height;
      if (spaceBelow >= cueRect.height || spaceBelow >= spaceAbove) {
        top = panelRect.bottom + panelGap;
      } else {
        top = panelRect.top - cueRect.height - panelGap;
        above = true;
      }
    }

    if (top + cueRect.height > viewportBottom) {
      top = rect.top - cueRect.height - gap;
      above = true;
    }
    if (top < 12) {
      top = Math.max(12, Math.min(rect.bottom + gap, viewportBottom - cueRect.height));
      above = false;
    }
    const left = Math.max(12, Math.min(window.innerWidth - cueRect.width - 12, rect.left + rect.width / 2 - cueRect.width / 2));
    cue.style.left = `${left}px`;
    cue.style.top = `${top}px`;
    cue.classList.toggle('is-above', above);
  }

  function getGuideCopy() {
    if (guideStep === 0) {
      const count = model.strungWarpCount;
      const remaining = SIZE / 2 - count;
      return ['接着串经', `已经穿好 ${count} 根，还剩 ${remaining} 根，继续努力试着穿完吧！`];
    }
    if (guideStep === 1) return ['经线齐了', '切换到纬线，开始织横线'];
    if (guideStep === 2) return ['挑个纬线颜色', '点线轴，梭子会换上对应颜色'];
    if (guideStep === 3) {
      const latest = model.rows[model.rows.length - 1];
      if (latest && !latest.completed && latest.length > 0) {
        return ['织第一行', `这一行已织 ${latest.length}/32 格，继续按住梭子`];
      }
      return ['织第一行', '按住梭子或下方按钮，织满一行'];
    }
    return ['自由编织', '每行自动换边，想换色就点线轴'];
  }

  function syncGuideCopy() {
    const [title, text] = getGuideCopy();
    $('#contextGuideTitle').textContent = title;
    $('#contextGuideText').textContent = guideNotice || text;
  }

  function showGuideNotice(text, duration = 2600) {
    window.clearTimeout(guideNoticeTimer);
    guideNotice = text;
    syncGuideCopy();
    guideNoticeTimer = window.setTimeout(() => {
      guideNotice = '';
      syncGuideCopy();
    }, duration);
  }

  function renderGuide() {
    window.clearTimeout(guideHideTimer);
    document.querySelectorAll('.guide-focus').forEach((el) => el.classList.remove('guide-focus'));
    const cue = $('#tutorialCue');
    cue.classList.remove('is-free');
    cue.hidden = !$('#finishOverlay').hidden;
    $('#contextGuideStep').textContent = guideStep >= 4 ? '✓' : String(guideStep + 1);
    syncGuideCopy();
    if (guideStep >= 4) {
      cue.hidden = false;
      cue.classList.add('is-free');
      guideHideTimer = window.setTimeout(() => { cue.hidden = true; }, 3200);
      return;
    }
    requestAnimationFrame(positionCue);
  }
  function setGuideStep(step) {
    guideStep = step;
    guideNotice = '';
    window.clearTimeout(guideNoticeTimer);
    renderGuide();
  }
  window.addEventListener('resize', positionCue);
  window.addEventListener('scroll', positionCue, true);
  renderGuide();

  /* -------------------- 交互层 -------------------- */
  const spoolList = $('#spoolList');
  const shuttle = $('#shuttle');
  let modeNotice = '';
  let modeNoticeTimer = null;

  function showModeNotice(text, duration = 2600) {
    window.clearTimeout(modeNoticeTimer);
    modeNotice = text;
    updateModeUI();
    modeNoticeTimer = window.setTimeout(() => {
      modeNotice = '';
      updateModeUI();
    }, duration);
  }

  for (let i = 0; i < SIZE; i++) {
    const line = document.createElement('i');
    warpLines.appendChild(line);
  }

  function selectSpool(button) {
    if (isWeaving) return;
    const previousColor = model.color;
    spoolList.querySelectorAll('.spool').forEach((el) => el.classList.remove('is-active'));
    button.classList.add('is-active');
    model.setColor(button.dataset.color, button.dataset.name.split(' ')[0]);
    $('.shuttle-cores').style.fill = model.color;
    $('#hintColor').textContent = model.colorName;
    if (model.editMode === 'weft' && guideStep === 2) setGuideStep(3);
    if (previousColor !== model.color) {
      if (model.editMode === 'warp' && !model.warpReady) {
        showModeNotice(`已抽出旧线，换上${model.colorName}，继续串经`);
        showGuideNotice(`已换成${model.colorName}，接着串下一根`);
      } else if (model.editMode === 'weft') {
        const latest = model.rows[model.rows.length - 1];
        const canContinueRow = !!(latest && !latest.completed && latest.length > 0 && latest.length < SIZE);
        if (canContinueRow) latest.color = model.color;
        showModeNotice(canContinueRow
          ? `已换上${model.colorName}，继续织会用新颜色`
          : `已换上${model.colorName}，下一行用新颜色`);
      }
    }
    render();
  }

  spoolList.addEventListener('click', (event) => {
    const button = event.target.closest('.spool');
    if (button) selectSpool(button);
  });

  document.addEventListener('keydown', (event) => {
    if (!$('#finishOverlay').hidden) {
      if (event.key === 'Escape') closeFinish();
      return;
    }
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || isWeaving) return;
    event.preventDefault();
    const buttons = Array.from(spoolList.querySelectorAll('.spool'));
    const current = spoolList.querySelector('.is-active');
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    selectSpool(buttons[(buttons.indexOf(current) + direction + buttons.length) % buttons.length]);
  });

  function updateModeUI() {
    const warpReady = model.warpReady;
    const strungWarp = model.warpColors.filter(Boolean).length;
    const totalWarp = SIZE / 2;
    document.querySelectorAll('.edit-mode').forEach((button) => {
      const active = button.dataset.mode === model.editMode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      button.disabled = isWeaving || (button.dataset.mode === 'weft' && !warpReady);
      if (button.dataset.mode === 'weft') {
        button.title = warpReady ? '切换到纬线' : `已穿好 ${strungWarp}/${totalWarp} 根，还差 ${totalWarp - strungWarp} 根`;
      }
    });
    weaveCanvas.style.cursor = model.editMode === 'warp' && !warpReady ? 'crosshair' : 'default';
    const hasUserWeave = model.rows.length > 0;
    const warpHint = warpReady
      ? '经线齐了，切换到纬线'
      : `已经穿好 ${strungWarp} 根，还剩 ${totalWarp - strungWarp} 根，继续努力试着穿完吧！`;
    const defaultHint = model.editMode === 'warp'
      ? warpHint
      : (hasUserWeave ? '织到一半可松手换色，再继续' : '经线已就位，选色后织第一行');
    $('#modeHint').textContent = modeNotice || defaultHint;
    $('#modeStatus').textContent = model.editMode === 'warp'
      ? (warpReady ? '经线就位' : '串经线')
      : (hasUserWeave ? '纬线待织' : '竖经就位');
  }

  function activateWeftMode() {
    if (!model.warpReady) {
      model.editMode = 'warp';
      updateModeUI();
      renderLoom();
      return false;
    }
    model.editMode = 'weft';
    modeNotice = '';
    window.clearTimeout(modeNoticeTimer);
    updateModeUI();
    renderLoom();
    if (guideStep === 1) setGuideStep(2);
    return true;
  }

  document.querySelectorAll('.edit-mode').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.mode === 'weft') activateWeftMode();
      else {
        model.editMode = 'warp';
        modeNotice = '';
        window.clearTimeout(modeNoticeTimer);
        updateModeUI();
        renderLoom();
      }
    });
  });

  // 串经阶段：点击或拖动逐根串起竖经；串满后颜色锁定。
  let stringingWarp = false;
  let lastStringedWarp = -1;
  function stringWarpAt(event) {
    if (model.editMode !== 'warp' || isWeaving || model.warpReady) return;
    const rect = weaveCanvas.getBoundingClientRect();
    const rawX = Math.floor((event.clientX - rect.left) / rect.width * SIZE);
    const x = Math.min(SIZE - 2, Math.max(0, Math.round(rawX / 2) * 2));
    if (x === lastStringedWarp) return;
    if (lastStringedWarp < 0) {
      model.stringWarp(x, model.color);
    } else {
      const step = x > lastStringedWarp ? 2 : -2;
      for (let column = lastStringedWarp + step; ; column += step) {
        model.stringWarp(column, model.color);
        if (column === x) break;
      }
    }
    lastStringedWarp = x;
    render();
    if (model.warpReady && guideStep === 0) setGuideStep(1);
  }
  weaveCanvas.addEventListener('pointerdown', (event) => {
    if (model.editMode !== 'warp' || isWeaving || model.warpReady) return;
    event.preventDefault();
    stringingWarp = true;
    lastStringedWarp = -1;
    weaveCanvas.setPointerCapture(event.pointerId);
    stringWarpAt(event);
  });
  weaveCanvas.addEventListener('pointermove', (event) => {
    if (stringingWarp) stringWarpAt(event);
  });
  weaveCanvas.addEventListener('pointerup', () => {
    stringingWarp = false;
  });
  weaveCanvas.addEventListener('pointercancel', () => {
    stringingWarp = false;
  });

  const WEAVE_HOLD_MS = 620;
  let activeWeave = null;
  let weaveFrame = null;
  let finishTimer = null;

  function setWeavingUI(busy) {
    document.body.classList.toggle('is-busy', busy);
    $('#btnShuttle').disabled = busy;
    $('#btnUndo').disabled = busy;
    $('#btnClear').disabled = busy;
    $('#btnNextRow').disabled = busy;
    $('#btnFinish').disabled = busy || model.rows.length === 0;
    document.querySelectorAll('.edit-mode').forEach((button) => { button.disabled = busy; });
  }

  function resetShuttle() {
    shuttle.style.transition = 'none';
    shuttle.style.transform = '';
    shuttle.style.left = model.direction === 1 ? '8%' : 'auto';
    shuttle.style.right = model.direction === 1 ? 'auto' : '8%';
  }

  function startWeaveHold() {
    if (isWeaving) return;
    const latest = model.rows[model.rows.length - 1];
    if (model.rows.length >= SIZE && !(latest && latest.length < SIZE && !latest.completed)) return;
    activateWeftMode();
    if (model.editMode !== 'weft') return;
    const continuing = !!(latest && latest.length < SIZE && !latest.completed);
    const row = continuing ? latest : model.startRow();
    const cloth = $('#cloth');
    const thread = $('#weftThread');
    const travel = Math.max(0, cloth.clientWidth * 0.84 - shuttle.offsetWidth);
    const initialProgress = row.length / SIZE;

    activeWeave = {
      row,
      continuing,
      startLength: row.length,
      startTime: performance.now(),
      duration: WEAVE_HOLD_MS * (SIZE - row.length) / SIZE,
      travel,
      fromLeft: row.fromLeft,
      auto: false
    };
    isWeaving = true;
    setWeavingUI(true);
    $('#loom').classList.add('is-weaving');
    shuttle.style.transition = 'none';
    shuttle.style.left = row.fromLeft ? '8%' : 'auto';
    shuttle.style.right = row.fromLeft ? 'auto' : '8%';
    shuttle.style.transform = `translateX(${(row.fromLeft ? 1 : -1) * travel * initialProgress}px)`;
    thread.style.left = row.fromLeft ? '8%' : 'auto';
    thread.style.right = row.fromLeft ? 'auto' : '8%';
    thread.style.width = `${84 * initialProgress}%`;
    thread.style.backgroundColor = row.color;

    const threads = warpLines.children;
    for (let i = 0; i < SIZE; i++) {
      threads[i].classList.toggle('is-raised', row.over[i]);
      threads[i].classList.toggle('is-lowered', !row.over[i]);
    }
    playNoise(0.08, 1500, 0.035);
    weaveFrame = requestAnimationFrame(updateWeaveHold);
  }

  function updateWeaveHold(time) {
    if (!activeWeave) return;
    const hold = activeWeave;
    const progress = Math.min(1, (time - hold.startTime) / hold.duration);
    const nextLength = hold.startLength + Math.floor(progress * (SIZE - hold.startLength));
    model.extendRow(hold.row, nextLength);
    const totalProgress = hold.row.length / SIZE;
    shuttle.style.transform = `translateX(${(hold.fromLeft ? 1 : -1) * hold.travel * totalProgress}px)`;
    $('#weftThread').style.width = `${84 * totalProgress}%`;
    renderLoom();
    renderPreview();
    renderStatus();
    if (progress >= 1) {
      playWood();
      if (hold.auto) finishWeaveHold();
      return;
    }
    weaveFrame = requestAnimationFrame(updateWeaveHold);
  }

  function finishWeaveHold() {
    if (!activeWeave) return;
    const hold = activeWeave;
    if (weaveFrame) cancelAnimationFrame(weaveFrame);
    weaveFrame = null;

    // 快速点按也至少穿入一格，但不会直接织满一行。
    if (hold.row.length === hold.startLength) {
      model.extendRow(hold.row, hold.startLength + 1);
    }
    if (!hold.continuing && hold.row.length === 0) {
      const index = model.rows.indexOf(hold.row);
      if (index >= 0) model.rows.splice(index, 1);
    }

    const completed = hold.row.length >= SIZE;
    if (guideStep === 3) {
      if (completed) setGuideStep(4);
      else $('#contextGuideText').textContent = '继续按住，织满这一行';
    }

    playNoise(0.1, 900, 0.05);
    $('#weftThread').style.width = '0';
    $('#loom').classList.remove('is-weaving');
    resetShuttle();
    activeWeave = null;
    isWeaving = false;
    setWeavingUI(false);
    render();
  }

  function weaveFullRow() {
    startWeaveHold();
    if (activeWeave) activeWeave.auto = true;
  }

  // 自由穿线时手动收尾：保留当前已织长度，反向准备下一行。
  function switchToNextRow() {
    if (isWeaving) return;
    const latest = model.rows[model.rows.length - 1];
    if (!latest || latest.completed || latest.length === 0 || model.rows.length >= SIZE) return;
    latest.completed = true;
    model.direction *= -1;
    resetShuttle();
    playWood();
    render();
  }

  function undoRow() {
    if (isWeaving || !model.undo()) return;
    shuttle.style.left = model.direction === 1 ? '8%' : 'auto';
    shuttle.style.right = model.direction === 1 ? 'auto' : '8%';
    render();
  }

  function savePreview() {
    previewCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'pixel-loom-preview.png';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }

  function renderFinishFabric(userRows) {
    finishCtx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    finishCtx.fillStyle = EMPTY;
    finishCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    paintWarpBase(finishCtx, 0.28);
    model.rows.forEach((row, index) => {
      const y = row.y ?? index;
      paintWeft(finishCtx, row, y);
    });
    const userPositions = userRows.map((row) => row.y ?? 0);
    const highlightedY = Math.min(...userPositions) * CELL;
    const highlightedHeight = (Math.max(...userPositions) - Math.min(...userPositions) + 1) * CELL;
    finishCtx.save();
    finishCtx.strokeStyle = '#f8f1e2';
    finishCtx.lineWidth = 6;
    finishCtx.strokeRect(3, highlightedY + 3, CANVAS_SIZE - 6, highlightedHeight - 6);
    finishCtx.strokeStyle = '#b5563f';
    finishCtx.lineWidth = 3;
    finishCtx.strokeRect(3, highlightedY + 3, CANVAS_SIZE - 6, highlightedHeight - 6);
    finishCtx.restore();
  }

  function openFinish() {
    const userRows = model.rows.filter((row) => !row.sample);
    if (!userRows.length || isWeaving || !$('#finishOverlay').hidden) return;
    window.clearTimeout(finishTimer);
    $('#loom').classList.add('is-finishing');
    document.body.classList.add('is-finishing');
    $('#tutorialCue').hidden = true;

    const reveal = () => {
      renderFinishFabric(userRows);
      $('#finishOverlay').hidden = false;
      $('#loom').classList.remove('is-finishing');
      document.body.classList.remove('is-finishing');
      $('#finishContinue').focus();
    };

    finishTimer = window.setTimeout(reveal, reduceMotion ? 0 : 900);
  }

  function closeFinish() {
    window.clearTimeout(finishTimer);
    finishTimer = null;
    $('#finishOverlay').hidden = true;
    $('#loom').classList.remove('is-finishing');
    document.body.classList.remove('is-finishing');
    renderGuide();
    $('#btnFinish').focus();
  }

  $('#btnFinish').addEventListener('click', openFinish);
  $('#finishContinue').addEventListener('click', closeFinish);
  $('#finishSave').addEventListener('click', savePreview);
  $('#finishOverlay').addEventListener('click', (event) => {
    if (event.target === $('#finishOverlay')) closeFinish();
  });

  function bindWeaveHold(element, stopPropagation = false) {
    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      if (stopPropagation) event.stopPropagation();
      if (element.setPointerCapture) element.setPointerCapture(event.pointerId);
      startWeaveHold();
    });
    element.addEventListener('pointerup', (event) => {
      event.preventDefault();
      if (stopPropagation) event.stopPropagation();
      finishWeaveHold();
    });
    element.addEventListener('pointercancel', finishWeaveHold);
    element.addEventListener('lostpointercapture', finishWeaveHold);
    element.addEventListener('click', (event) => {
      if (event.detail === 0) weaveFullRow();
    });
  }

  bindWeaveHold($('#btnShuttle'));
  bindWeaveHold(shuttle, true);
  $('#btnNextRow').addEventListener('click', switchToNextRow);
  $('#btnUndo').addEventListener('click', undoRow);
  $('#btnClear').addEventListener('click', () => {
    model.clear();
    shuttle.style.left = '8%';
    shuttle.style.right = 'auto';
    guideStep = 0;
    modeNotice = '';
    guideNotice = '';
    window.clearTimeout(modeNoticeTimer);
    window.clearTimeout(guideNoticeTimer);
    lastStringedWarp = -1;
    updateModeUI();
    renderGuide();
    render();
  });

  document.addEventListener('keydown', (event) => {
    if (!$('#finishOverlay').hidden) {
      if (event.key === 'Escape') closeFinish();
      return;
    }
    if (event.code === 'KeyN' && !event.repeat) {
      event.preventDefault();
      switchToNextRow();
      return;
    }
    if (event.code !== 'Space' || event.repeat) return;
    event.preventDefault();
    startWeaveHold();
  });
  document.addEventListener('keyup', (event) => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    finishWeaveHold();
  });

  render();
})();
