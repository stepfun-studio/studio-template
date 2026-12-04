(() => {
  'use strict';
  let W = window.MISPRINT_CONFIG.paper.portrait.width;
  let H = window.MISPRINT_CONFIG.paper.portrait.height;
  const SAMPLE_SRC = window.MISPRINT_CONFIG.assets.sample;
  const PAPER_SRC = window.MISPRINT_CONFIG.assets.paper;
  const LAYER_SCALE = 1.5;
  const TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const paperCanvas = $('paperCanvas');
  const printedCanvas = $('printedCanvas');
  const grainCanvas = $('grainCanvas');
  const previewCanvas = $('previewCanvas');
  const rollerCanvas = $('rollerCanvas');
  const paperCtx = paperCanvas.getContext('2d');
  const printedCtx = printedCanvas.getContext('2d');
  const grainCtx = grainCanvas.getContext('2d');
  const previewCtx = previewCanvas.getContext('2d');
  const rollerCtx = rollerCanvas.getContext('2d');
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COARSE = window.matchMedia('(pointer: coarse)').matches;

  const inkTemplates = window.MISPRINT_CONFIG.templates;

  const state = {
    ready:false,
    selectedId:'magenta',
    plates:[],
    history:[],
    sourceSequence:0,
    exporting:false,
    printing:false,
    templateId:'four-studio',
    mode:'four',
    orientation:'portrait',
    sourceLabel:'Sample · 梦幻水面流光.png'
  };

  let toastTimer = 0;
  let drag = null;
  let rollerFrame = 0;
  let pendingTemplateId = null;
  let embeddedPaperImage = null;

  function templateById(id = state.templateId) {
    return inkTemplates.find(template => template.id === id) || inkTemplates[0];
  }

  function createPlate(slot, index, master, dimensions, template) {
    const offsets = template.mode === 'four'
      ? [[-9,5],[8,-6],[-6,-7],[10,8]]
      : [[-7,4],[7,-4]];
    const offset = offsets[index] || [0,0];
    return {
      ...slot,
      mode:template.mode,
      templateId:template.id,
      slot:index,
      source:master.source,
      sourceName:master.sourceName,
      sourceKey:master.sourceKey,
      image:master.image,
      width:dimensions.width,
      height:dimensions.height,
      x:W / 2 + offset[0],
      y:H / 2 + offset[1],
      rotation:0,
      printed:false,
      layer:null,
      layerKey:'',
      mask:null,
      maskKey:'',
      maskStats:null,
      order:index
    };
  }

  function createPlatesForTemplate(template, master, dimensions) {
    return template.slots.map((slot, index) => createPlate(slot, index, master, dimensions, template));
  }

  function selectedPlate() {
    return state.plates.find(plate => plate.id === state.selectedId) || state.plates[0];
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image could not be decoded.'));
      image.src = src;
    });
  }

  function fitSource(image) {
    const landscape = W > H;
    const maxWidth = landscape ? 820 : 576;
    const maxHeight = landscape ? 576 : 768;
    const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    return {
      width:Math.max(1, Math.round(image.naturalWidth * scale)),
      height:Math.max(1, Math.round(image.naturalHeight * scale))
    };
  }

  function drawImageCover(context, image, targetWidth, targetHeight) {
    const scale = Math.max(targetWidth / image.naturalWidth, targetHeight / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, (targetWidth - width) / 2, (targetHeight - height) / 2, width, height);
  }

  function drawRegistrationMarks(context, colorLabel = 'FOUR SPOT COLORS') {
    context.save();
    context.strokeStyle = 'rgba(76,69,56,.42)';
    context.fillStyle = 'rgba(76,69,56,.52)';
    context.lineWidth = 0.8;
    const inset = 22;
    const arm = 7;
    for (const [x, y] of [[inset,inset],[W-inset,inset],[inset,H-inset],[W-inset,H-inset]]) {
      context.beginPath();
      context.arc(x, y, 3.2, 0, TAU);
      context.stroke();
      context.beginPath();
      context.moveTo(x-arm,y); context.lineTo(x+arm,y);
      context.moveTo(x,y-arm); context.lineTo(x,y+arm);
      context.stroke();
    }
    context.font = '500 8px Poppins, sans-serif';
    context.textAlign = 'left';
    context.fillText(`MISPRINT / ${colorLabel}`, 34, H-25);
    context.textAlign = 'right';
    context.fillText('EDITION 01', W-34, H-25);
    context.restore();
  }

  function buildGrain() {
    const image = grainCtx.createImageData(W, H);
    let seed = 0x6d2b79f5;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let pixel = 0; pixel < W * H; pixel++) {
      const offset = pixel * 4;
      const noise = random();
      if (noise > 0.72) {
        image.data[offset] = 74;
        image.data[offset + 1] = 65;
        image.data[offset + 2] = 50;
        image.data[offset + 3] = Math.floor(random() * 16);
      } else if (random() > 0.996) {
        image.data[offset] = 92;
        image.data[offset + 1] = 82;
        image.data[offset + 2] = 64;
        image.data[offset + 3] = 28;
      }
    }
    grainCtx.putImageData(image, 0, 0);
  }

  function drawPaper(image) {
    paperCtx.clearRect(0, 0, W, H);
    drawImageCover(paperCtx, image, W, H);
    drawRegistrationMarks(paperCtx, state.mode === 'four' ? 'FOUR SPOT COLORS' : 'TWO SPOT COLORS');
  }

  function redrawPaper() {
    if (embeddedPaperImage) drawPaper(embeddedPaperImage);
  }

  function resizeCanvases() {
    for (const canvas of [paperCanvas, printedCanvas, grainCanvas, previewCanvas, rollerCanvas]) {
      canvas.width = W;
      canvas.height = H;
    }
  }

  function updateOrientationUI() {
    $('paper').classList.toggle('landscape', state.orientation === 'landscape');
    for (const button of document.querySelectorAll('[data-orientation]')) {
      button.setAttribute('aria-pressed', String(button.dataset.orientation === state.orientation));
    }
  }

  function rotateRecordLayer(record, direction, newWidth, newHeight) {
    const layer = document.createElement('canvas');
    layer.width = newWidth;
    layer.height = newHeight;
    const context = layer.getContext('2d');
    if (direction === 1) {
      context.translate(newWidth, 0);
      context.rotate(Math.PI / 2);
    } else {
      context.translate(0, newHeight);
      context.rotate(-Math.PI / 2);
    }
    context.drawImage(record.layer, 0, 0);
    return layer;
  }

  function applyOrientation(orientation) {
    cancelRollerAnimation();
    if (!state.plates.length || !state.plates[0].image) return;
    const direction = orientation === 'landscape' ? 1 : -1;
    const oldWidth = W;
    const oldHeight = H;
    const newWidth = oldHeight;
    const newHeight = oldWidth;
    const transformPoint = (x, y) => direction === 1
      ? { x:oldHeight - y, y:x }
      : { x:y, y:oldWidth - x };
    const transformRotation = rotation => direction === 1
      ? (rotation + 90) % 360
      : (rotation + 270) % 360;

    state.orientation = orientation;
    W = newWidth;
    H = newHeight;
    resizeCanvases();
    buildGrain();
    redrawPaper();

    for (const plate of state.plates) {
      const point = transformPoint(plate.x, plate.y);
      plate.x = point.x;
      plate.y = point.y;
      plate.rotation = transformRotation(plate.rotation);
    }

    state.history = state.history.map(record => {
      const point = transformPoint(record.x, record.y);
      return Object.freeze({
        ...record,
        layer:rotateRecordLayer(record, direction, newWidth, newHeight),
        x:point.x,
        y:point.y,
        rotation:transformRotation(record.rotation)
      });
    });

    updateOrientationUI();
    renderAll();
    showToast(`${orientation === 'landscape' ? 'Landscape' : 'Portrait'} canvas ready. Plates and prints rotated together.`);
  }

  function requestOrientation(orientation) {
    if (orientation === state.orientation || state.printing || state.exporting) return;
    applyOrientation(orientation);
  }

  function capturePaperComposite() {
    const composite = document.createElement('canvas');
    composite.width = W;
    composite.height = H;
    const context = composite.getContext('2d');
    context.drawImage(paperCanvas, 0, 0);
    context.drawImage(printedCanvas, 0, 0);
    context.drawImage(grainCanvas, 0, 0);
    return composite;
  }

  function invalidatePlate(plate) {
    plate.layer = null;
    plate.layerKey = '';
    plate.mask = null;
    plate.maskKey = '';
    plate.maskStats = null;
  }

  function smoothstep(edge0, edge1, value) {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function computeCoverageMask(image, width, height, settings, sampleWidth = 360) {
    const sample = document.createElement('canvas');
    const sampleHeight = Math.max(1, Math.round(sampleWidth * height / width));
    sample.width = sampleWidth;
    sample.height = sampleHeight;
    const context = sample.getContext('2d', { willReadFrequently:true });
    context.drawImage(image, 0, 0, sampleWidth, sampleHeight);
    const pixels = context.getImageData(0, 0, sampleWidth, sampleHeight);
    sample.width = 1;
    sample.height = 1;

    const data = new Uint8ClampedArray(sampleWidth * sampleHeight);
    const curve = settings.curve ?? 1;
    const shadowExtract = settings.blackExtract ?? 0.85;
    const twoMode = settings.mode === 'two';
    let rangeLow = 0;
    let rangeHigh = 1;

    if (twoMode) {
      const histogram = new Uint32Array(256);
      for (let offset = 0; offset < pixels.data.length; offset += 4) {
        const gray = (0.2126 * pixels.data[offset] + 0.7152 * pixels.data[offset + 1] + 0.0722 * pixels.data[offset + 2]) / 255;
        histogram[Math.min(255, Math.round(gray * 255))]++;
      }
      const percentile = ratio => {
        const target = data.length * ratio;
        let cumulative = 0;
        for (let i = 0; i < histogram.length; i++) {
          cumulative += histogram[i];
          if (cumulative >= target) return i / 255;
        }
        return 1;
      };
      rangeLow = percentile(0.02);
      rangeHigh = percentile(0.98);
      if (rangeHigh - rangeLow < 0.08) {
        rangeLow = Math.max(0, rangeLow - 0.04);
        rangeHigh = Math.min(1, rangeHigh + 0.04);
      }
    }

    let total = 0;
    let peak = 0;
    let minX = sampleWidth;
    let minY = sampleHeight;
    let maxX = -1;
    let maxY = -1;

    for (let pixel = 0, offset = 0; pixel < data.length; pixel++, offset += 4) {
      const r = pixels.data[offset] / 255;
      const g = pixels.data[offset + 1] / 255;
      const b = pixels.data[offset + 2] / 255;
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const normalizedGray = twoMode ? clamp((gray - rangeLow) / Math.max(0.0001, rangeHigh - rangeLow), 0, 1) : gray;
      const darkness = 1 - normalizedGray;

      let coverage = 0;
      if (twoMode) {
        const first = smoothstep(0.02, 0.16, darkness) * (1 - smoothstep(0.58, 0.86, darkness));
        const second = smoothstep(0.26, 0.50, darkness) * shadowExtract;
        coverage = settings.channel === 'second' ? second : first;
      } else {
        const yellow = smoothstep(0.02, 0.08, darkness) * (1 - smoothstep(0.22, 0.36, darkness));
        const magenta = smoothstep(0.20, 0.34, darkness) * (1 - smoothstep(0.42, 0.58, darkness));
        const cyan = smoothstep(0.36, 0.52, darkness) * (1 - smoothstep(0.62, 0.78, darkness));
        const indigo = smoothstep(0.50, 0.68, darkness) * shadowExtract;
        if (settings.channel === 'magenta') coverage = magenta;
        else if (settings.channel === 'yellow') coverage = yellow;
        else if (settings.channel === 'cyan') coverage = cyan;
        else coverage = indigo;
      }

      coverage = Math.pow(clamp(coverage, 0, 1), curve);
      const value = Math.round(coverage * 255);
      data[pixel] = value;
      total += value;
      if (value > peak) peak = value;
      if (value > 6) {
        const x = pixel % sampleWidth;
        const y = Math.floor(pixel / sampleWidth);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    return {
      data,
      width:sampleWidth,
      height:sampleHeight,
      stats:{
        average:total / data.length / 255,
        peak:peak / 255,
        bounds:maxX >= 0 ? { x:minX / sampleWidth, y:minY / sampleHeight, width:(maxX - minX + 1) / sampleWidth, height:(maxY - minY + 1) / sampleHeight } : null,
        normalization:twoMode ? { low:rangeLow, high:rangeHigh } : null
      }
    };
  }

  function buildPlateMask(plate) {
    const key = [plate.sourceKey, plate.width, plate.height, plate.mode, plate.channel, plate.curve, plate.blackExtract].join('|');
    if (plate.mask && plate.maskKey === key) return plate.mask;
    if (!plate.image) return null;
    const mask = computeCoverageMask(plate.image, plate.width, plate.height, plate);
    plate.mask = mask;
    plate.maskKey = key;
    plate.maskStats = mask.stats;
    return mask;
  }

  function hashNoise(x, y) {
    const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return value - Math.floor(value);
  }

  function paintHalftone(context, mask, settings, centerX, centerY, rotation, width, height) {
    const angle = settings.screenAngle * Math.PI / 180;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const diagonal = Math.hypot(width, height);
    const start = -diagonal / 2 - settings.cell;
    const end = diagonal / 2 + settings.cell;
    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation * Math.PI / 180);
    context.beginPath();
    context.rect(-width / 2, -height / 2, width, height);
    context.clip();
    context.fillStyle = settings.color;
    let row = 0;

    for (let v = start; v <= end; v += settings.cell, row++) {
      let column = 0;
      for (let u = start; u <= end; u += settings.cell, column++) {
        const x = u * cosine - v * sine;
        const y = u * sine + v * cosine;
        if (x < -width / 2 || x > width / 2 || y < -height / 2 || y > height / 2) continue;

        const uvX = clamp((x + width / 2) / width, 0, 0.9999);
        const uvY = clamp((y + height / 2) / height, 0, 0.9999);
        const maskX = Math.floor(uvX * mask.width);
        const maskY = Math.floor(uvY * mask.height);
        const coverage = mask.data[maskY * mask.width + maskX] / 255;
        const tone = clamp(coverage * settings.density, 0, 1);
        const noise = hashNoise(column, row);
        const edgeDistance = Math.min(x + width / 2, width / 2 - x, y + height / 2, height / 2 - y);
        const bleed = clamp(1 - edgeDistance / 3.5, 0, 1);
        const mottle = 0.94 + Math.sin((x + width / 2) * 0.021 + y * 0.009) * 0.035 + Math.cos(y * 0.027 - x * 0.006) * 0.025;
        const radius = settings.cell * 0.70 * Math.sqrt(tone) * (0.95 + noise * 0.10) * mottle * (1 + bleed * 0.16);
        if (radius < 0.14) continue;

        context.globalAlpha = (0.82 + noise * 0.13) * (0.96 + bleed * 0.04);
        context.beginPath();
        context.arc(x, y, radius, 0, TAU);
        context.fill();
      }
    }
    context.restore();
  }

  function buildPlateLayer(plate) {
    const key = [plate.sourceKey, plate.color, plate.cell, plate.density, plate.screenAngle, plate.width, plate.height, plate.mode, plate.templateId, plate.channel, plate.curve, plate.blackExtract].join('|');
    if (plate.layer && plate.layerKey === key) return plate.layer;
    if (!plate.image) return null;

    const mask = buildPlateMask(plate);
    const layer = document.createElement('canvas');
    layer.width = Math.ceil(plate.width * LAYER_SCALE);
    layer.height = Math.ceil(plate.height * LAYER_SCALE);
    const context = layer.getContext('2d');
    context.scale(LAYER_SCALE, LAYER_SCALE);
    paintHalftone(context, mask, plate, plate.width / 2, plate.height / 2, 0, plate.width, plate.height);
    plate.layer = layer;
    plate.layerKey = key;
    return layer;
  }

  function renderPreview() {
    previewCtx.clearRect(0, 0, W, H);
    const plate = selectedPlate();
    if (!plate || plate.printed || !plate.image) return;

    const layer = buildPlateLayer(plate);
    previewCtx.save();
    previewCtx.translate(plate.x, plate.y);
    previewCtx.rotate(plate.rotation * Math.PI / 180);
    previewCtx.globalAlpha = 0.94;
    previewCtx.drawImage(layer, -plate.width / 2, -plate.height / 2, plate.width, plate.height);
    previewCtx.restore();

    previewCtx.save();
    previewCtx.translate(plate.x, plate.y);
    previewCtx.rotate(plate.rotation * Math.PI / 180);
    previewCtx.beginPath();
    previewCtx.rect(-plate.width / 2, -plate.height / 2, plate.width, plate.height);
    previewCtx.setLineDash([7, 5]);
    previewCtx.lineWidth = 3.5;
    previewCtx.strokeStyle = 'rgba(255,253,247,.88)';
    previewCtx.stroke();
    previewCtx.lineWidth = 1.25;
    previewCtx.strokeStyle = 'rgba(32,33,31,.82)';
    previewCtx.stroke();
    previewCtx.setLineDash([]);
    previewCtx.beginPath();
    previewCtx.moveTo(0, -plate.height / 2);
    previewCtx.lineTo(0, -plate.height / 2 - 18);
    previewCtx.strokeStyle = 'rgba(32,33,31,.82)';
    previewCtx.lineWidth = 1.25;
    previewCtx.stroke();
    previewCtx.beginPath();
    previewCtx.arc(0, -plate.height / 2 - 18, 8, 0, TAU);
    previewCtx.fillStyle = '#fffdf7';
    previewCtx.fill();
    previewCtx.strokeStyle = '#20211f';
    previewCtx.lineWidth = 1.5;
    previewCtx.stroke();
    previewCtx.restore();
  }

  function renderPrinted() {
    printedCtx.clearRect(0, 0, W, H);
    for (const record of state.history) {
      printedCtx.save();
      printedCtx.globalCompositeOperation = 'multiply';
      printedCtx.drawImage(record.layer, 0, 0);
      printedCtx.restore();
    }
  }

  function renderAll() {
    renderPrinted();
    renderPreview();
    updateUI();
  }

  function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function renderPlateList() {
    $('plateList').innerHTML = state.plates.map(plate => `
      <button class="plate-card" type="button" data-plate-id="${plate.id}" aria-pressed="false">
        <span class="name"><span class="swatch" style="background:${plate.color}"></span>${plate.name}</span>
        <span class="state">Ready · editable</span>
      </button>
    `).join('');
  }

  function renderTemplates() {
    $('templateGrid').innerHTML = inkTemplates.map(template => `
      <button class="template-button" type="button" data-template-id="${template.id}" aria-pressed="false">
        <span class="template-swatches">${template.colors.map(color => `<i style="background:${color}"></i>`).join('')}</span>
        <span class="template-name">${template.name}</span>
      </button>
    `).join('');
  }

  function updateTemplateUI() {
    for (const button of document.querySelectorAll('.template-button')) {
      button.setAttribute('aria-pressed', String(button.dataset.templateId === state.templateId));
    }
    $('templateMode').textContent = state.mode === 'four' ? 'Four ink' : 'Two ink';
    $('plateCountLabel').textContent = `${state.plates.length} independent screens`;
  }

  function applyTemplate(templateId) {
    cancelRollerAnimation();
    const template = templateById(templateId);
    const master = state.plates[0];
    if (!master || !master.image) return;
    const previousMode = state.mode;
    const hadHistory = state.history.length > 0;
    const selectedIndex = Math.max(0, state.plates.findIndex(plate => plate.id === state.selectedId));
    state.templateId = template.id;
    state.mode = template.mode;

    if (previousMode === template.mode && state.plates.length === template.slots.length) {
      state.plates.forEach((plate, index) => {
        Object.assign(plate, template.slots[index], { mode:template.mode, templateId:template.id, slot:index });
        invalidatePlate(plate);
      });
      state.selectedId = state.plates[Math.min(selectedIndex, state.plates.length - 1)].id;
    } else {
      const dimensions = fitSource(master.image);
      state.plates = createPlatesForTemplate(template, master, dimensions);
      state.selectedId = state.plates[0].id;
    }

    state.history.length = 0;
    for (const plate of state.plates) plate.printed = false;
    renderPlateList();
    renderTemplates();
    updateTemplateUI();
    redrawPaper();
    renderAll();
    showToast(hadHistory ? `${template.name} loaded as a new poster. Main image kept.` : `${template.name} loaded.`);
  }

  function requestTemplate(templateId) {
    const template = templateById(templateId);
    if (!template || template.id === state.templateId) return;
    if (state.history.length > 0) {
      pendingTemplateId = template.id;
      const dialog = $('newPosterDialog');
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else if (window.confirm('Start a new poster? Current print records will be cleared; your main image will be kept.')) {
        const pending = pendingTemplateId;
        pendingTemplateId = null;
        applyTemplate(pending);
      }
      return;
    }
    applyTemplate(template.id);
  }

  function updateSourceStatus() {
    const first = state.plates[0];
    const uniform = state.plates.every(plate => plate.sourceKey === first.sourceKey && plate.sourceName === first.sourceName);
    $('sourceStatus').textContent = uniform ? `${first.sourceName} · all plates` : 'Mixed plate sources';
    $('sourceStatus').title = $('sourceStatus').textContent;
  }

  function updateUI() {
    const plate = selectedPlate();
    if (!plate) return;

    updateOrientationUI();
    for (const button of document.querySelectorAll('[data-orientation]')) {
      button.disabled = state.printing || state.exporting;
    }

    for (const card of document.querySelectorAll('.plate-card')) {
      const cardPlate = state.plates.find(item => item.id === card.dataset.plateId);
      const active = cardPlate.id === state.selectedId;
      card.setAttribute('aria-pressed', String(active));
      card.classList.toggle('printed', cardPlate.printed);
      card.querySelector('.swatch').style.background = cardPlate.color;
      card.querySelector('.state').textContent = cardPlate.printed ? 'Printed · locked' : 'Ready · editable';
    }

    updateTemplateUI();
    $('selectedName').textContent = plate.name;
    $('selectedSwatch').style.background = plate.color;
    $('inkColor').value = plate.color;
    $('dotSize').value = plate.cell;
    $('density').value = plate.density;
    $('screenAngle').value = plate.screenAngle;
    $('coverageCurve').value = plate.curve;
    $('blackExtract').value = plate.blackExtract;
    $('dotSizeValue').textContent = plate.cell.toFixed(1);
    $('densityValue').textContent = plate.density.toFixed(2);
    $('screenAngleValue').textContent = `${plate.screenAngle}°`;
    $('coverageCurveValue').textContent = plate.curve.toFixed(2);
    $('blackExtractValue').textContent = plate.blackExtract.toFixed(2);
    $('xValue').textContent = plate.x.toFixed(1);
    $('yValue').textContent = plate.y.toFixed(1);
    $('rotationValue').textContent = `${plate.rotation.toFixed(1)}°`;
    $('previewName').textContent = `${plate.name} · ${plate.printed ? 'printed / locked' : 'not printed'}`;
    $('printCount').textContent = `${state.history.length} ${state.history.length === 1 ? 'layer' : 'layers'}`;
    $('undoPrint').disabled = state.history.length === 0 || state.exporting || state.printing;
    $('resetPoster').disabled = state.exporting || state.printing;
    $('uploadAll').disabled = state.exporting || state.printing;

    const locked = plate.printed || !state.ready || state.exporting || state.printing;
    $('replaceSelected').disabled = locked;
    $('printLayer').disabled = locked;
    $('printLayer').textContent = state.printing ? 'Printing…' : plate.printed ? 'Printed · Locked' : 'Print This Layer';
    $('exportPng').disabled = !state.ready || state.history.length === 0 || state.exporting || state.printing;
    $('exportPng').textContent = state.exporting ? 'Rendering PNG…' : 'Export PNG · 3×';
    $('exportPng').title = `Re-renders immutable print records at ${W * 3} × ${H * 3}`;
    for (const control of document.querySelectorAll('#inkColor,#dotSize,#density,#screenAngle,#coverageCurve,.nudge button,.rotate-button,#nudgeStep')) {
      control.disabled = locked;
    }
    $('blackExtractLabel').textContent = state.mode === 'four' ? 'Indigo extract' : 'Shadow extract';
    $('separationNote').textContent = state.mode === 'four' ? 'Grayscale tonal separation · four spot colors' : 'Two-ink grayscale separation · no white ink';
    const shadowPlate = state.mode === 'four' ? plate.tone === 'deep' : plate.channel === 'second';
    $('blackExtract').disabled = locked || !shadowPlate;

    updateSourceStatus();
  }

  function selectPlate(id) {
    if (!state.plates.some(plate => plate.id === id)) return;
    state.selectedId = id;
    renderAll();
  }

  function updateTransformReadouts() {
    const plate = selectedPlate();
    $('xValue').textContent = plate.x.toFixed(1);
    $('yValue').textContent = plate.y.toFixed(1);
    $('rotationValue').textContent = `${plate.rotation.toFixed(1)}°`;
  }

  function snapshot() {
    return {
      ready:state.ready,
      printing:state.printing,
      templateId:state.templateId,
      mode:state.mode,
      orientation:state.orientation,
      paper:{ width:W, height:H },
      selectedId:state.selectedId,
      history:state.history.map(record => ({
        plateId:record.plateId,
        x:record.x,
        y:record.y,
        rotation:record.rotation,
        color:record.color,
        cell:record.cell,
        density:record.density,
        screenAngle:record.screenAngle,
        curve:record.curve,
        blackExtract:record.blackExtract,
        mode:record.mode,
        templateId:record.templateId,
        sourceKey:record.sourceKey
      })),
      plates:state.plates.map(plate => ({
        id:plate.id,
        name:plate.name,
        mode:plate.mode,
        templateId:plate.templateId,
        slot:plate.slot,
        tone:plate.tone,
        sourceKey:plate.sourceKey,
        sourceName:plate.sourceName,
        sourceLength:plate.source.length,
        color:plate.color,
        cell:plate.cell,
        density:plate.density,
        screenAngle:plate.screenAngle,
        curve:plate.curve,
        blackExtract:plate.blackExtract,
        maskStats:plate.maskStats,
        width:plate.width,
        height:plate.height,
        x:plate.x,
        y:plate.y,
        rotation:plate.rotation,
        printed:plate.printed
      }))
    };
  }

  function previewInkDataURL() {
    const plate = selectedPlate();
    if (!plate || plate.printed || !plate.image) return '';
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const context = canvas.getContext('2d');
    const layer = buildPlateLayer(plate);
    context.translate(plate.x, plate.y);
    context.rotate(plate.rotation * Math.PI / 180);
    context.drawImage(layer, -plate.width / 2, -plate.height / 2, plate.width, plate.height);
    return canvas.toDataURL('image/png');
  }

  window.MISPRINT = Object.freeze({
    snapshot,
    printedDataURL:() => printedCanvas.toDataURL('image/png'),
    previewDataURL:() => previewCanvas.toDataURL('image/png'),
    previewInkDataURL,
    screenPaperDataURL:() => capturePaperComposite().toDataURL('image/png')
  });

  async function initialize() {
    try {
      const [paperImage, sampleImage] = await Promise.all([loadImage(PAPER_SRC), loadImage(SAMPLE_SRC)]);
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      embeddedPaperImage = paperImage;
      buildGrain();
      drawPaper(paperImage);
      const dimensions = fitSource(sampleImage);
      const master = { source:SAMPLE_SRC, sourceName:'梦幻水面流光.png', sourceKey:'sample', image:sampleImage };
      const template = templateById('four-studio');
      state.templateId = template.id;
      state.mode = template.mode;
      state.plates = createPlatesForTemplate(template, master, dimensions);
      renderTemplates();
      renderPlateList();
      state.ready = true;
      selectPlate(state.plates[0].id);
      document.body.dataset.ready = 'true';
    } catch (error) {
      $('sourceStatus').textContent = 'Sample failed to load';
      showToast(error.message);
      console.error(error);
    }
  }

  $('plateList').addEventListener('click', event => {
    const card = event.target.closest('[data-plate-id]');
    if (card) selectPlate(card.dataset.plateId);
  });

  $('templateGrid').addEventListener('click', event => {
    const button = event.target.closest('[data-template-id]');
    if (button) requestTemplate(button.dataset.templateId);
  });

  for (const button of document.querySelectorAll('[data-orientation]')) {
    button.addEventListener('click', () => requestOrientation(button.dataset.orientation));
  }

  $('newPosterDialog').addEventListener('close', () => {
    if ($('newPosterDialog').returnValue === 'confirm' && pendingTemplateId) {
      const templateId = pendingTemplateId;
      pendingTemplateId = null;
      applyTemplate(templateId);
    } else {
      pendingTemplateId = null;
    }
  });

  function cancelRollerAnimation() {
    if (rollerFrame) cancelAnimationFrame(rollerFrame);
    rollerFrame = 0;
    rollerCtx.clearRect(0, 0, W, H);
    if (state.printing) {
      state.printing = false;
      updateUI();
    }
  }

  function drawRoller(context, x, color) {
    const width = 82;
    context.save();
    context.fillStyle = color;
    context.fillRect(x, -10, width, H + 20);
    const gradient = context.createLinearGradient(x, 0, x + width, 0);
    gradient.addColorStop(0, 'rgba(0,0,0,.28)');
    gradient.addColorStop(.18, 'rgba(255,255,255,.08)');
    gradient.addColorStop(.52, 'rgba(255,255,255,.20)');
    gradient.addColorStop(.84, 'rgba(0,0,0,.06)');
    gradient.addColorStop(1, 'rgba(0,0,0,.30)');
    context.fillStyle = gradient;
    context.fillRect(x, -10, width, H + 20);
    context.strokeStyle = 'rgba(255,255,255,.12)';
    context.lineWidth = 1;
    for (let y = 4; y < H; y += 7) {
      context.beginPath();
      context.moveTo(x + 5, y);
      context.lineTo(x + width - 5, y);
      context.stroke();
    }
    context.fillStyle = '#1d1e1c';
    context.fillRect(x + width / 2 - 7, 8, 14, 34);
    context.fillStyle = 'rgba(255,253,247,.55)';
    context.fillRect(x + width / 2 - 2, 12, 4, 26);
    context.restore();
  }

  function playRollerAnimation(record, before, onDone) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      before.width = 1;
      before.height = 1;
      onDone();
      return;
    }

    state.printing = true;
    updateUI();
    const duration = 360;
    const started = performance.now();
    const rollerWidth = 82;
    const frame = now => {
      const progress = clamp((now - started) / duration, 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const x = -rollerWidth + (W + rollerWidth * 2) * eased;
      rollerCtx.clearRect(0, 0, W, H);
      rollerCtx.drawImage(before, 0, 0);
      rollerCtx.save();
      rollerCtx.globalCompositeOperation = 'destination-out';
      rollerCtx.fillRect(0, 0, x, H);
      rollerCtx.restore();
      drawRoller(rollerCtx, x, record.color);

      if (progress < 1) {
        rollerFrame = requestAnimationFrame(frame);
      } else {
        rollerCtx.clearRect(0, 0, W, H);
        rollerFrame = 0;
        state.printing = false;
        before.width = 1;
        before.height = 1;
        updateUI();
        onDone();
      }
    };
    rollerFrame = requestAnimationFrame(frame);
  }

  function printSelected() {
    const plate = selectedPlate();
    if (!state.ready || plate.printed || state.printing) return;
    const before = capturePaperComposite();
    const layer = buildPlateLayer(plate);
    const impression = document.createElement('canvas');
    impression.width = W;
    impression.height = H;
    const context = impression.getContext('2d');
    context.translate(plate.x, plate.y);
    context.rotate(plate.rotation * Math.PI / 180);
    context.drawImage(layer, -plate.width / 2, -plate.height / 2, plate.width, plate.height);

    const record = Object.freeze({
      plateId:plate.id,
      layer:impression,
      source:plate.source,
      sourceKey:plate.sourceKey,
      sourceName:plate.sourceName,
      color:plate.color,
      cell:plate.cell,
      density:plate.density,
      screenAngle:plate.screenAngle,
      curve:plate.curve,
      blackExtract:plate.blackExtract,
      channel:plate.channel,
      mode:plate.mode,
      templateId:plate.templateId,
      tone:plate.tone,
      x:plate.x,
      y:plate.y,
      rotation:plate.rotation,
      width:plate.width,
      height:plate.height
    });

    state.history.push(record);
    plate.printed = true;
    renderAll();
    playRollerAnimation(record, before, () => showToast(`${plate.name} printed and locked.`));
  }

  function undoLastPrint() {
    cancelRollerAnimation();
    const record = state.history.pop();
    if (!record) return;
    const plate = state.plates.find(item => item.id === record.plateId);
    if (plate) plate.printed = false;
    renderAll();
    showToast(`Undid ${plate ? plate.name : 'last'} print. Plate is editable again.`);
  }

  function resetPoster() {
    cancelRollerAnimation();
    state.history.length = 0;
    for (const plate of state.plates) plate.printed = false;
    renderAll();
    showToast('Poster cleared. Current image sources were kept.');
  }

  async function renderExportCanvas(scale = 3) {
    const output = document.createElement('canvas');
    output.width = W * scale;
    output.height = H * scale;
    const context = output.getContext('2d');
    context.scale(scale, scale);
    const paperImage = await loadImage(PAPER_SRC);
    drawImageCover(context, paperImage, W, H);
    drawRegistrationMarks(context, state.mode === 'four' ? 'FOUR SPOT COLORS' : 'TWO SPOT COLORS');

    for (const record of state.history) {
      const image = await loadImage(record.source);
      const mask = computeCoverageMask(image, record.width, record.height, record, 360);
      const layer = document.createElement('canvas');
      layer.width = W * scale;
      layer.height = H * scale;
      const layerContext = layer.getContext('2d');
      layerContext.scale(scale, scale);
      paintHalftone(layerContext, mask, record, record.x, record.y, record.rotation, record.width, record.height);

      context.save();
      context.globalCompositeOperation = 'multiply';
      context.drawImage(layer, 0, 0, W, H);
      context.restore();

      layer.width = 1;
      layer.height = 1;
      mask.data = null;
      await new Promise(resolve => window.setTimeout(resolve, 0));
    }

    context.save();
    context.globalCompositeOperation = 'multiply';
    context.drawImage(grainCanvas, 0, 0, W, H);
    context.restore();
    return output;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed.')), 'image/png');
    });
  }

  async function exportPNG() {
    if (!state.ready || state.history.length === 0 || state.exporting) return;
    state.exporting = true;
    updateUI();
    let output = null;
    try {
      output = await renderExportCanvas(3);
      const blob = await canvasToBlob(output);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `MISPRINT-poster-${W * 3}x${H * 3}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`Exported ${W * 3} × ${H * 3} PNG from print records.`);
    } catch (error) {
      showToast(error.message);
      console.error(error);
    } finally {
      if (output) {
        output.width = 1;
        output.height = 1;
      }
      state.exporting = false;
      updateUI();
    }
  }

  $('exportPng').addEventListener('click', exportPNG);
  $('printLayer').addEventListener('click', printSelected);
  $('undoPrint').addEventListener('click', undoLastPrint);
  $('resetPoster').addEventListener('click', resetPoster);

  $('inkColor').addEventListener('input', event => {
    const plate = selectedPlate();
    plate.color = event.target.value;
    invalidatePlate(plate);
    renderAll();
  });

  $('dotSize').addEventListener('input', event => {
    const plate = selectedPlate();
    plate.cell = Number(event.target.value);
    invalidatePlate(plate);
    renderAll();
  });

  $('density').addEventListener('input', event => {
    const plate = selectedPlate();
    plate.density = Number(event.target.value);
    invalidatePlate(plate);
    renderAll();
  });

  $('screenAngle').addEventListener('input', event => {
    const plate = selectedPlate();
    plate.screenAngle = Number(event.target.value);
    invalidatePlate(plate);
    renderAll();
  });

  $('coverageCurve').addEventListener('input', event => {
    const plate = selectedPlate();
    plate.curve = Number(event.target.value);
    invalidatePlate(plate);
    renderAll();
  });

  $('blackExtract').addEventListener('input', event => {
    const plate = selectedPlate();
    const shadowPlate = state.mode === 'four' ? plate.tone === 'deep' : plate.channel === 'second';
    if (!shadowPlate) return;
    plate.blackExtract = Number(event.target.value);
    invalidatePlate(plate);
    renderAll();
  });

  for (const button of document.querySelectorAll('.nudge button[data-dx]')) {
    button.addEventListener('click', () => {
      const plate = selectedPlate();
      if (plate.printed) return;
      const step = Number($('nudgeStep').value);
      plate.x += Number(button.dataset.dx) * step;
      plate.y += Number(button.dataset.dy) * step;
      renderPreview();
      updateTransformReadouts();
    });
  }

  function rotateSelected(amount) {
    const plate = selectedPlate();
    if (plate.printed) return;
    plate.rotation += amount;
    renderPreview();
    updateTransformReadouts();
  }

  $('rotateLeft').addEventListener('click', () => rotateSelected(-1));
  $('rotateRight').addEventListener('click', () => rotateSelected(1));

  function eventToPaperPoint(event) {
    const rect = previewCanvas.getBoundingClientRect();
    return {
      x:(event.clientX - rect.left) / rect.width * W,
      y:(event.clientY - rect.top) / rect.height * H
    };
  }

  function pointInPlate(point, plate) {
    const angle = -plate.rotation * Math.PI / 180;
    const dx = point.x - plate.x;
    const dy = point.y - plate.y;
    const localX = dx * Math.cos(angle) - dy * Math.sin(angle);
    const localY = dx * Math.sin(angle) + dy * Math.cos(angle);
    return Math.abs(localX) <= plate.width / 2 + 5 && Math.abs(localY) <= plate.height / 2 + 5;
  }

  function nearRotateHandle(point, plate) {
    const angle = -plate.rotation * Math.PI / 180;
    const dx = point.x - plate.x;
    const dy = point.y - plate.y;
    const localX = dx * Math.cos(angle) - dy * Math.sin(angle);
    const localY = dx * Math.sin(angle) + dy * Math.cos(angle);
    return Math.hypot(localX, localY + plate.height / 2 + 18) <= (COARSE ? 30 : 20);
  }

  previewCanvas.addEventListener('pointerdown', event => {
    const plate = selectedPlate();
    if (!state.ready || plate.printed) return;
    const point = eventToPaperPoint(event);
    const mode = nearRotateHandle(point, plate) ? 'rotate' : pointInPlate(point, plate) ? 'move' : null;
    if (!mode) return;
    event.preventDefault();
    previewCanvas.setPointerCapture(event.pointerId);
    drag = {
      pointerId:event.pointerId,
      mode,
      startPoint:point,
      startX:plate.x,
      startY:plate.y,
      lastAngle:Math.atan2(point.y - plate.y, point.x - plate.x)
    };
    previewCanvas.classList.add('dragging');
  });

  previewCanvas.addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const plate = selectedPlate();
    const point = eventToPaperPoint(event);
    if (drag.mode === 'move') {
      plate.x = drag.startX + point.x - drag.startPoint.x;
      plate.y = drag.startY + point.y - drag.startPoint.y;
    } else {
      const angle = Math.atan2(point.y - plate.y, point.x - plate.x);
      let delta = angle - drag.lastAngle;
      while (delta > Math.PI) delta -= TAU;
      while (delta < -Math.PI) delta += TAU;
      plate.rotation += delta * 180 / Math.PI;
      drag.lastAngle = angle;
    }
    event.preventDefault();
    renderPreview();
    updateTransformReadouts();
  });

  function endDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag = null;
    previewCanvas.classList.remove('dragging');
    if (previewCanvas.hasPointerCapture(event.pointerId)) previewCanvas.releasePointerCapture(event.pointerId);
  }

  previewCanvas.addEventListener('pointerup', endDrag);
  previewCanvas.addEventListener('pointercancel', endDrag);

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The selected file could not be read.'));
      reader.readAsDataURL(file);
    });
  }

  async function useImageForPlate(plate, dataURL, name, sourceKey) {
    const image = await loadImage(dataURL);
    const dimensions = fitSource(image);
    plate.source = dataURL;
    plate.sourceName = name;
    plate.sourceKey = sourceKey;
    plate.image = image;
    plate.width = dimensions.width;
    plate.height = dimensions.height;
    invalidatePlate(plate);
  }

  async function handleGlobalUpload(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return showToast('Please choose an image file.');
    if (file.size > 25 * 1024 * 1024) return showToast('Please choose an image under 25 MB.');
    try {
      const dataURL = await readFileAsDataURL(file);
      const image = await loadImage(dataURL);
      const dimensions = fitSource(image);
      const sourceKey = `upload-${++state.sourceSequence}`;
      for (const plate of state.plates) {
        plate.source = dataURL;
        plate.sourceName = file.name;
        plate.sourceKey = sourceKey;
        plate.image = image;
        plate.width = dimensions.width;
        plate.height = dimensions.height;
        plate.printed = false;
        invalidatePlate(plate);
      }
      state.history.length = 0;
      renderAll();
      showToast('New source loaded into all four plates. Print history cleared.');
    } catch (error) {
      showToast(error.message);
      console.error(error);
    }
  }

  async function handlePlateUpload(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const plate = selectedPlate();
    if (plate.printed) return;
    if (!file.type.startsWith('image/')) return showToast('Please choose an image file.');
    if (file.size > 25 * 1024 * 1024) return showToast('Please choose an image under 25 MB.');
    try {
      const dataURL = await readFileAsDataURL(file);
      await useImageForPlate(plate, dataURL, file.name, `plate-${plate.id}-${++state.sourceSequence}`);
      renderAll();
      showToast(`${plate.name} replaced. Other plates were not changed.`);
    } catch (error) {
      showToast(error.message);
      console.error(error);
    }
  }

  $('uploadAll').addEventListener('click', () => $('globalUpload').click());
  $('globalUpload').addEventListener('change', handleGlobalUpload);
  $('replaceSelected').addEventListener('click', () => $('plateUpload').click());
  $('plateUpload').addEventListener('change', handlePlateUpload);

  initialize();
})();
