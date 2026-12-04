/* 风格试衣间 · 交互与状态 */
(function () {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const icon = (name, className = "") => `<svg class="icon ${className}" aria-hidden="true"><use href="assets/icons.svg#${name}"></use></svg>`;

  const categories = [
    { id: "all", name: "全部风格" },
    { id: "photo", name: "摄影调色" },
    { id: "retro", name: "复古数码" },
    { id: "poster", name: "图形海报" },
    { id: "anime", name: "漫画动画" },
    { id: "paper", name: "手绘纸艺" },
    { id: "material", name: "立体材质" }
  ];

  const range = (key, label, min, max, step, value, help, suffix = "") => ({ key, label, type: "range", min, max, step, value, help, suffix });
  const color = (key, label, value, help = "") => ({ key, label, type: "color", value, help });

  const presets = [
    {
      id: "warmFilm", name: "暖调胶片", category: "photo", categoryName: "摄影调色", engine: "local",
      description: "暖色偏移、柔和黑位与细腻颗粒，像一册被阳光晒过的相簿。",
      swatch: ["#c99062", "#ecd3a7"], texture: "repeating-radial-gradient(circle at 30% 40%, transparent 0 2px, rgba(74,42,22,.28) 3px 4px)", opacity: .45,
      params: [range("warmth", "暖调强度", 0, 100, 1, 62, "同时影响红色偏移与高光色温。", "%"), range("grain", "胶片颗粒", 0, 100, 1, 28, "颗粒越重，数字感越弱。", "%"), range("fade", "褪色程度", 0, 100, 1, 35, "抬升黑位，并增强边缘暗角。", "%")]
    },
    {
      id: "coldCinema", name: "冷调电影", category: "photo", categoryName: "摄影调色", engine: "local",
      description: "青蓝阴影与克制高光，让画面像一帧尚未散场的电影。",
      swatch: ["#163c4b", "#7fa8aa"], texture: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,.35) 48%, transparent 62%)", opacity: .5,
      params: [range("temperature", "冷调强度", 0, 100, 1, 65, "阴影向青蓝偏移，高光保留微暖。", "%"), range("contrast", "电影对比", 0, 100, 1, 58, "控制明暗分离与中间调收紧。", "%"), range("grain", "数字颗粒", 0, 100, 1, 20, "加入轻微影院式噪点。", "%")]
    },
    {
      id: "handheldPixel", name: "掌机像素", category: "retro", categoryName: "复古数码", engine: "local",
      description: "把照片压缩成低分辨率色块，保留一口气就能认出的轮廓。",
      swatch: ["#34452f", "#b7cf6b"], texture: "conic-gradient(from 90deg at 50% 50%, rgba(0,0,0,.28) 25%, transparent 0 50%, rgba(0,0,0,.28) 0 75%, transparent 0)", opacity: .7,
      params: [range("pixelSize", "像素尺寸", 2, 24, 1, 8, "每个像素块覆盖的原图边长。", " px"), range("palette", "色数", 4, 32, 1, 16, "从照片中提取的主色数量。", " 色"), range("dither", "抖动混色", 0, 100, 1, 18, "用有序抖动缓解大面积色带。", "%")]
    },
    {
      id: "vhsTape", name: "VHS 磁带", category: "retro", categoryName: "复古数码", engine: "local",
      description: "扫描线、色散与追踪带，复刻家用录像带的温暖失误。",
      swatch: ["#472b62", "#dc7a91"], texture: "repeating-linear-gradient(0deg, rgba(20,10,30,.45) 0 1px, transparent 1px 4px)", opacity: .75,
      params: [range("distortion", "磁带失真", 0, 100, 1, 45, "控制横向抖动与追踪带强度。", "%"), range("scanline", "扫描线", 0, 100, 1, 55, "每三行衰减一次的电视扫描纹理。", "%"), range("noise", "录像噪点", 0, 100, 1, 30, "增加模拟信号噪声。", "%")]
    },
    {
      id: "duotoneSilhouette", name: "双色剪影", category: "poster", categoryName: "图形海报", engine: "local",
      description: "只留两种颜色与一道清晰边界，把主体变成海报符号。",
      swatch: ["#20263a", "#f0d9b5"], texture: "linear-gradient(90deg, transparent 48%, rgba(240,217,181,.3) 49% 51%, transparent 52%)", opacity: .4,
      params: [range("threshold", "明暗分界", 60, 200, 1, 128, "决定哪些区域落入深色。"), range("contrast", "边界硬度", 0, 100, 1, 55, "改变分界前的明暗拉伸。", "%"), color("inkColor", "深色油墨", "#20263a"), color("paperColor", "纸张颜色", "#f0d9b5")]
    },
    {
      id: "lowPolygon", name: "低多边形", category: "poster", categoryName: "图形海报", engine: "local",
      description: "用三角面重新拼贴光影，熟悉的世界突然有了切面。",
      swatch: ["#d97a4a", "#4d7180"], texture: "conic-gradient(from 30deg at 40% 50%, #d97a4a, #e7bd72, #4d7180, #253e4b, #d97a4a)", opacity: .85,
      params: [range("density", "网格密度", 8, 40, 1, 18, "横向三角网格数量。", " 格"), range("saturation", "色彩浓度", 0, 180, 1, 125, "提升或压低每个面的饱和度。", "%"), range("jitter", "顶点扰动", 0, 100, 1, 55, "让网格摆脱机械排列。", "%")]
    },
    {
      id: "monochromeManga", name: "黑白漫画", category: "anime", categoryName: "漫画动画", engine: "local",
      description: "清晰墨线、硬黑白与半调灰点，把照片画进分镜里。",
      swatch: ["#f3efe6", "#252525"], texture: "radial-gradient(circle, #252525 1px, transparent 1.5px) 0 0/6px 6px", opacity: .55,
      params: [range("inkThreshold", "墨线阈值", 60, 210, 1, 146, "控制黑白分界与阴影起点。"), range("edgeStrength", "描边强度", 0, 100, 1, 78, "提取并加粗主体轮廓。", "%"), range("screentone", "网点与排线", 0, 100, 1, 68, "在中间调叠加网点与阴影排线。", "%"), range("contrast", "黑白对比", 0, 100, 1, 72, "控制黑白分界的硬朗程度。", "%")]
    },
    {
      id: "cel", name: "赛璐璐动画", category: "anime", categoryName: "漫画动画", engine: "hybrid",
      description: "干净线稿与分层阴影，让主体走进一部彩色动画。",
      swatch: ["#8ec9e8", "#f4cf6d"], texture: "linear-gradient(160deg, rgba(255,255,255,.5) 0 34%, transparent 35% 60%, rgba(30,60,90,.22) 61%)", opacity: .7,
      prompt: "Redraw the input image as a polished cel-shaded anime illustration. Use clean confident linework, flat controlled shadow shapes, a limited saturated palette, and crisp readable features. Preserve the exact number of subjects, recognizable facial features, hairstyle, clothing, pose, hand structure, object placement, camera framing, and composition. Do not crop, do not add subjects, do not add text or watermark. Style strength {strength}%; preserve source detail {detail}%.",
      params: [range("strength", "风格强度", 0, 100, 1, 72, "越高越接近动画语言。", "%"), range("detail", "主体细节保留", 50, 100, 1, 88, "保留可辨认特征与纹理信息。", "%")]
    },
    {
      id: "watercolor", name: "透明水彩", category: "paper", categoryName: "手绘纸艺", engine: "hybrid",
      description: "透明颜料在纸面相遇，边缘呼吸，光影变得轻柔。",
      swatch: ["#d7e5df", "#d7a6a0"], texture: "radial-gradient(ellipse at 30% 30%, rgba(255,255,255,.65), transparent 55%), radial-gradient(ellipse at 70% 70%, rgba(83,131,139,.35), transparent 60%)", opacity: .75,
      prompt: "Redraw the input image as a transparent watercolor painting on cold-pressed paper. Use luminous layered washes, soft pigment blooms, granulation, visible paper tooth, and preserved white highlights. Keep edges delicate but the subject immediately recognizable. Preserve the exact number of subjects, facial identity cues, hairstyle, clothing colors, pose, object placement, framing, and composition. Do not crop, do not add subjects, do not add text or watermark. Style strength {strength}%; preserve source detail {detail}%.",
      params: [range("strength", "水彩浓度", 0, 100, 1, 68, "控制叠色与 pigment bloom。", "%"), range("detail", "轮廓保留", 50, 100, 1, 86, "保留主体结构与关键特征。", "%")]
    },
    {
      id: "papercut", name: "立体剪纸", category: "paper", categoryName: "手绘纸艺", engine: "hybrid",
      description: "层层卡纸被精确裁切，投下真实而温柔的硬边阴影。",
      swatch: ["#d96c4f", "#f1c85b"], texture: "repeating-linear-gradient(135deg, transparent 0 12px, rgba(75,39,28,.18) 13px 15px, transparent 16px 28px)", opacity: .55,
      prompt: "Redraw the input image as an intricate layered paper-cut relief made from colored cardstock. Use clean scissor-cut contours, stacked paper layers, subtle fiber texture, and soft directional cast shadows between layers. Use exactly three paper colors: dark {darkColor}, middle {midColor}, and light {lightColor}. Keep the original scene readable and graphic. Preserve the exact number of subjects, recognizable features, clothing, pose, object placement, camera framing, and composition. Do not crop, do not add subjects, do not add text or watermark. Style strength {strength}%; preserve source detail {detail}%.",
      params: [range("strength", "层次强度", 0, 100, 1, 70, "控制纸层错位与硬边投影。", "%"), range("detail", "细节保留", 50, 100, 1, 85, "保留面部与场景关键细节。", "%"), color("darkColor", "深色纸张", "#5b3a2e"), color("midColor", "中间色纸", "#c96f4a"), color("lightColor", "浅色纸张", "#f1d8a6")]
    },
    {
      id: "metalRelief", name: "金属浮雕", category: "material", categoryName: "立体材质", engine: "local",
      description: "从明暗起伏里挤出一块金属，让光沿着轮廓行走。",
      swatch: ["#697781", "#d8e0e2"], texture: "linear-gradient(105deg, #697781, #f3f6f5 35%, #8f9ba1 55%, #d8e0e2 80%, #697781)", opacity: .85,
      params: [range("lightAngle", "光照方向", 0, 360, 1, 135, "改变浮雕的受光面与投影方向。", "°"), range("depth", "浮雕深度", 0, 100, 1, 55, "增强起伏与高光强度。", "%"), color("tint", "金属色调", "#b7c3cc")]
    },
    {
      id: "clay", name: "软陶定格", category: "material", categoryName: "立体材质", engine: "hybrid",
      description: "柔软陶土、指纹与定格摄影的轻微不完美。",
      swatch: ["#e7b39d", "#9fbd9b"], texture: "radial-gradient(ellipse at 35% 35%, rgba(255,255,255,.55), transparent 50%), repeating-radial-gradient(circle at 70% 70%, transparent 0 5px, rgba(90,60,45,.08) 6px 7px)", opacity: .7,
      prompt: "Redraw the input image as a handcrafted soft clay stop-motion maquette photographed on a miniature set. Use matte tactile clay surfaces, subtle fingerprints, gently rounded forms, felt and paper set details, and warm directional studio lighting. Preserve the exact number of subjects, recognizable facial features, hairstyle, clothing, pose, object placement, camera framing, and composition. Do not crop, do not add subjects, do not add text or watermark. Style strength {strength}%; preserve source detail {detail}%.",
      params: [range("strength", "陶土质感", 0, 100, 1, 74, "控制圆润造型与指纹可见度。", "%"), range("detail", "特征保留", 50, 100, 1, 88, "保持主体数量与可辨认特征。", "%")]
    }
  ];

  const presetMap = new Map(presets.map((p) => [p.id, p]));
  const paramsById = Object.fromEntries(presets.map((p) => [p.id, Object.fromEntries(p.params.map((param) => [param.key, param.value]))]));
  const state = {
    source: null,
    sourceName: "",
    sourceThumb: "",
    selected: ["warmFilm", "coldCinema", "handheldPixel", "lowPolygon"],
    category: "all",
    activeId: null,
    localCache: new Map(),
    serverResults: new Map(),
    serverDirty: new Set(),
    serviceConfigured: false,
    serviceMessage: "未配置图片服务",
    generating: false
  };

  const els = {
    categoryTabs: $("#categoryTabs"), styleShelf: $("#styleShelf"), selectedCount: $("#selectedCount"),
    galleryGrid: $("#galleryGrid"), galleryEmpty: $("#galleryEmpty"), galleryCount: $("#galleryCount"),
    gallerySubtitle: $("#gallerySubtitle"), sourceThumb: $("#sourceThumb"), sourceName: $("#sourceName"), sourceMeta: $("#sourceMeta"),
    fileInput: $("#fileInput"), uploadCard: $("#uploadCard"), lightbox: $("#lightbox"), originalCanvas: $("#originalCanvas"),
    resultCanvas: $("#resultCanvas"), compareStage: $("#compareStage"), compareRange: $("#compareRange"), compareDivider: $("#compareDivider"),
    compareToggle: $("#compareToggle"), compareHint: $("#compareHint"), parameterList: $("#parameterList"),
    generateButton: $("#generateButton"), downloadButton: $("#downloadButton"), serverPending: $("#serverPending"),
    generationError: $("#generationError"), generationNote: $("#generationNote"), canvasMeta: $("#canvasMeta"),
    settingsDialog: $("#settingsDialog"), helpDialog: $("#helpDialog"), serviceStatus: $("#serviceStatus"), toast: $("#toast")
  };

  let toastTimer;
  let renderTimer;
  let lastFocusedElement = null;

  const isAIPreset = (preset) => preset.engine === "hybrid" || preset.engine === "server";
  const usesLocalEngine = (preset) => preset.engine === "local" || (preset.engine === "hybrid" && !state.serviceConfigured);
  const engineLabel = (preset) => usesLocalEngine(preset) ? (isAIPreset(preset) ? "本地预览" : "本地") : "AI 重绘";

  function toast(message) {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add("show");
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2600);
  }

  function getDefaults(id) {
    return Object.fromEntries(presetMap.get(id).params.map((param) => [param.key, param.value]));
  }

  function updateSelectionUI() {
    els.selectedCount.textContent = state.selected.length;
    els.galleryCount.textContent = `${state.selected.length} 款风格`;
    els.galleryEmpty.hidden = state.selected.length !== 0;
    els.galleryGrid.hidden = state.selected.length === 0;
    $$(".style-card").forEach((card) => card.setAttribute("aria-pressed", String(state.selected.includes(card.dataset.id))));
  }

  function renderCategories() {
    els.categoryTabs.innerHTML = categories.map((category) => {
      const count = category.id === "all" ? presets.length : presets.filter((p) => p.category === category.id).length;
      return `<button class="category-tab" type="button" role="tab" id="tab-${category.id}" aria-selected="${state.category === category.id}" aria-controls="styleShelf" data-category="${category.id}">${category.name}<span class="tab-count">${String(count).padStart(2, "0")}</span></button>`;
    }).join("");
    $$(".category-tab", els.categoryTabs).forEach((tab) => {
      tab.addEventListener("click", () => {
        state.category = tab.dataset.category;
        renderCategories();
        renderShelf();
      });
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const tabs = $$(".category-tab", els.categoryTabs);
        const index = tabs.indexOf(tab);
        const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].click(); tabs[next].focus();
      });
    });
  }

  function renderShelf() {
    const visible = state.category === "all" ? presets : presets.filter((p) => p.category === state.category);
    els.styleShelf.classList.toggle("filtered", state.category !== "all");
    els.styleShelf.innerHTML = visible.map((preset) => {
      const selected = state.selected.includes(preset.id);
      const serviceLabel = engineLabel(preset);
      return `<button class="style-card" type="button" data-id="${preset.id}" aria-pressed="${selected}" aria-label="${selected ? "取消" : "选择"}${preset.name}，${serviceLabel}">
        <span class="selection-check" aria-hidden="true">${icon("check")}</span>
        <span class="style-swatch" style="--swatch:linear-gradient(135deg,${preset.swatch[0]},${preset.swatch[1]});--swatch-texture:${preset.texture};--swatch-opacity:${preset.opacity}"></span>
        <span class="style-card-copy"><strong>${preset.name}</strong><small><span>${preset.categoryName}</span><span>${serviceLabel}</span></small></span>
      </button>`;
    }).join("");
    $$(".style-card", els.styleShelf).forEach((card) => card.addEventListener("click", () => togglePreset(card.dataset.id)));
    updateSelectionUI();
  }

  function togglePreset(id) {
    if (state.selected.includes(id)) {
      state.selected = state.selected.filter((item) => item !== id);
    } else {
      if (state.selected.length >= 4) { toast("最多同时试四款，先取消一款再换装。"); return; }
      state.selected.push(id);
    }
    renderShelf();
    renderGallery();
  }

  function createResultCard(preset, index) {
    const article = document.createElement("article");
    article.className = "result-card";
    article.dataset.resultId = preset.id;
    article.style.animationDelay = `${index * 55}ms`;
    const localMode = usesLocalEngine(preset);
    const hasServerResult = state.serverResults.has(preset.id);
    const showResult = localMode || hasServerResult;
    const badge = localMode ? (isAIPreset(preset) ? "本地预览" : "本地效果") : "AI 重绘";
    article.innerHTML = `<button class="result-open" type="button" aria-label="放大查看${preset.name}">
      <div class="result-frame">
        <canvas class="result-canvas" ${showResult ? "" : "hidden"} aria-label="${preset.name}效果"></canvas>
        ${showResult ? "" : `<div class="result-pending"><span class="pending-icon" aria-hidden="true">${icon("sparkles")}</span><strong>等待一次重绘</strong><p>${state.serviceConfigured ? "点开并点击生成，服务端会保留主体与构图。" : "图片服务尚未配置。本地 12 款预览仍可正常使用。"}</p><span class="outline-button compact">点开查看</span></div>`}
        <span class="result-number">第 ${String(index + 1).padStart(2, "0")} 款</span>
        <span class="result-badge">${badge}</span>
        <span class="result-overlay"><span>${icon("maximize-2")}放大看看</span></span>
      </div>
      <div class="result-caption"><div><h3>${preset.name}</h3><p>${preset.categoryName} · ${localMode ? "本地实时渲染" : "服务端图生图"}</p></div><span class="caption-arrow" aria-hidden="true">${icon("arrow-up-right")}</span></div>
    </button>`;
    $(".result-open", article).addEventListener("click", () => openLightbox(preset.id));
    return article;
  }

  function renderGallery() {
    updateSelectionUI();
    els.galleryGrid.innerHTML = "";
    if (!state.selected.length) return;
    state.selected.forEach((id, index) => {
      const preset = presetMap.get(id);
      const card = createResultCard(preset, index);
      els.galleryGrid.appendChild(card);
      const canvas = $(".result-canvas", card);
      if (!canvas || canvas.hidden) return;
      if (!usesLocalEngine(preset)) {
        paintCanvas(canvas, state.serverResults.get(id));
      } else {
        setTimeout(() => {
          try {
            const result = getLocalResult(id);
            paintCanvas(canvas, result);
          } catch (error) {
            showCardError(card, error);
          }
        }, index * 25);
      }
    });
  }

  function paintCanvas(target, source) {
    if (!source) return;
    target.width = source.width;
    target.height = source.height;
    const ctx = target.getContext("2d");
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(source, 0, 0);
    target.hidden = false;
  }

  function showCardError(card, error) {
    const frame = $(".result-frame", card);
    const canvas = $(".result-canvas", card);
    if (canvas) canvas.hidden = true;
    const message = document.createElement("div");
    message.className = "result-pending";
    message.innerHTML = `<span class="pending-icon" aria-hidden="true">${icon("circle-alert")}</span><strong>这款没能穿上</strong><p>${error.message}</p>`;
    frame.appendChild(message);
  }

  function getLocalResult(id) {
    const key = `${id}:${JSON.stringify(paramsById[id])}`;
    if (!state.localCache.has(key)) {
      state.localCache.set(key, window.StyleEffects.apply(state.source, id, paramsById[id]));
      if (state.localCache.size > 40) state.localCache.delete(state.localCache.keys().next().value);
    }
    return state.localCache.get(key);
  }

  function updateGalleryResult(id, canvas) {
    const card = $(`[data-result-id="${id}"]`);
    if (!card) return;
    let target = $(".result-canvas", card);
    if (!target) {
      const pending = $(".result-pending", card);
      if (pending) pending.remove();
      target = document.createElement("canvas");
      target.className = "result-canvas";
      target.setAttribute("aria-label", `${presetMap.get(id).name}效果`);
      $(".result-frame", card).prepend(target);
    }
    paintCanvas(target, canvas);
  }

  async function loadSource(src, name, thumbSrc) {
    try {
      toast("正在展开照片…");
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = src;
      await image.decode();
      const maxEdge = 2000;
      const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = window.StyleEffects.makeCanvas(image.naturalWidth * scale, image.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      state.source = canvas;
      state.sourceName = name;
      state.sourceThumb = thumbSrc || src;
      state.localCache.clear();
      state.serverResults.clear();
      state.serverDirty.clear();
      els.sourceName.textContent = name;
      els.sourceMeta.textContent = `${canvas.width} × ${canvas.height} · 原比例`;
      els.sourceThumb.src = state.sourceThumb;
      els.gallerySubtitle.textContent = `「${name}」的四种试穿。`;
      renderGallery();
      toast("照片就位，挑四款试试。");
    } catch (error) {
      toast("照片读取失败，请换一张 JPG、PNG 或 WEBP。");
      console.error(error);
    }
  }

  function loadDemo(kind) {
    if (kind === "landscape") loadSource("assets/landscape.webp", "风景演示", "assets/landscape.webp");
    else if (kind === "animal") loadSource("assets/animal.webp", "动物演示", "assets/animal.webp");
    else loadSource("assets/portrait.webp", "人像演示", "assets/portrait.webp");
  }

  async function handleFile(file) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) { toast("请选择 JPG、PNG、WEBP 或 AVIF 图片。"); return; }
    if (file.size > 20 * 1024 * 1024) { toast("照片超过 20 MB，请压缩后再试。"); return; }
    const url = URL.createObjectURL(file);
    try { await loadSource(url, file.name.replace(/\.[^.]+$/, ""), url); }
    finally { setTimeout(() => URL.revokeObjectURL(url), 1500); }
  }

  function setCompare(value) {
    const pos = Math.max(0, Math.min(100, Number(value)));
    els.compareRange.value = pos;
    els.resultCanvas.style.clipPath = `inset(0 ${100 - pos}% 0 0)`;
    els.compareDivider.style.left = `${pos}%`;
  }

  function renderParameters() {
    const preset = presetMap.get(state.activeId);
    if (!preset) return;
    $("#lightboxTitle").textContent = preset.name;
    $("#lightboxIndex").textContent = `第 ${String(state.selected.indexOf(preset.id) + 1).padStart(2, "0")} 款 / ${preset.categoryName}`;
    const localMode = usesLocalEngine(preset);
    $("#parameterMode").textContent = localMode ? "本地实时渲染" : "服务端 AI 重绘";
    $("#parameterDescription").textContent = localMode ? "调节后即时重绘，照片不会离开浏览器。" : "调整参数后，点击生成才会发送当前照片。";
    els.parameterList.innerHTML = preset.params.map((param) => {
      const value = paramsById[preset.id][param.key];
      if (param.type === "color") {
        return `<div class="parameter-row"><label for="param-${param.key}">${param.label}<input id="param-${param.key}" data-param="${param.key}" type="color" value="${value}"></label>${param.help ? `<p class="parameter-help">${param.help}</p>` : ""}</div>`;
      }
      return `<div class="parameter-row"><label for="param-${param.key}">${param.label}<output class="parameter-value" id="value-${param.key}">${value}${param.suffix || ""}</output></label><input id="param-${param.key}" data-param="${param.key}" type="range" min="${param.min}" max="${param.max}" step="${param.step}" value="${value}"><p class="parameter-help">${param.help || ""}</p></div>`;
    }).join("");
    $$("[data-param]", els.parameterList).forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.param;
        const value = input.type === "range" ? Number(input.value) : input.value;
        paramsById[preset.id][key] = value;
        const output = $(`#value-${key}`);
        if (output) output.textContent = `${value}${preset.params.find((p) => p.key === key).suffix || ""}`;
        if (usesLocalEngine(preset)) {
          clearTimeout(renderTimer);
          renderTimer = setTimeout(() => {
            try {
              const result = getLocalResult(preset.id);
              paintPreview(result);
              updateGalleryResult(preset.id, result);
            } catch (error) { toast(`重绘失败：${error.message}`); }
          }, 70);
        } else {
          state.serverDirty.add(preset.id);
          els.generationNote.hidden = false;
          els.generationNote.textContent = "参数已更改。点击生成后，新参数才会应用到照片。";
        }
      });
    });
    els.generationNote.hidden = usesLocalEngine(preset);
    els.generationNote.textContent = "每次生成都会使用当前照片与参数。请求只在你点击生成后发送。";
  }

  function paintPreview(result) {
    if (!result) return;
    requestAnimationFrame(() => {
      window.StyleEffects.drawContained(els.originalCanvas, state.source);
      window.StyleEffects.drawContained(els.resultCanvas, result);
      els.canvasMeta.textContent = `${result.width} × ${result.height} · 原比例 PNG`;
    });
  }

  function updateModalState() {
    const preset = presetMap.get(state.activeId);
    if (!preset) return;
    const localMode = usesLocalEngine(preset);
    const hasResult = localMode || state.serverResults.has(preset.id);
    els.generateButton.hidden = localMode;
    els.generateButton.disabled = state.generating || !state.serviceConfigured;
    const generateIcon = state.generating ? icon("loader-circle", "spin") : icon("sparkles");
    const generateText = state.generating ? "正在重绘…" : state.serviceConfigured ? (state.serverResults.has(preset.id) ? "重新生成" : "生成这款风格") : "待配置";
    els.generateButton.innerHTML = `${generateIcon}<span>${generateText}</span>`;
    els.downloadButton.disabled = !hasResult || state.generating;
    els.serverPending.hidden = localMode || (hasResult && state.serviceConfigured);
    $("#pendingSettings").innerHTML = `${icon(state.serviceConfigured ? "sparkles" : "settings")}<span>${state.serviceConfigured ? (state.serverResults.has(preset.id) ? "重新生成" : "生成") : "查看配置"}</span>`;
    els.compareRange.disabled = !hasResult;
    $(".after-label").textContent = hasResult ? "效果" : "待生成";
    els.compareToggle.disabled = !hasResult;
    if (!hasResult) {
      els.compareStage.classList.remove("compare-off");
      $("span", els.compareToggle).textContent = "对比已开启";
      els.compareToggle.setAttribute("aria-pressed", "true");
      setCompare(100);
      requestAnimationFrame(() => window.StyleEffects.drawContained(els.originalCanvas, state.source));
      els.canvasMeta.textContent = `${state.source.width} × ${state.source.height} · 等待生成`;
    }
  }

  function openLightbox(id) {
    const preset = presetMap.get(id);
    if (!preset || !state.source) return;
    lastFocusedElement = document.activeElement;
    state.activeId = id;
    els.generationError.hidden = true;
    renderParameters();
    const result = usesLocalEngine(preset) ? getLocalResult(id) : state.serverResults.get(id);
    els.lightbox.showModal();
    document.body.style.overflow = "hidden";
    updateModalState();
    if (result) {
      paintPreview(result);
      setCompare(52);
    } else {
      requestAnimationFrame(() => window.StyleEffects.drawContained(els.originalCanvas, state.source));
    }
  }

  function closeLightbox() {
    if (els.lightbox.open) els.lightbox.close();
  }

  function buildPrompt(preset) {
    const values = paramsById[preset.id];
    let prompt = preset.prompt;
    for (const [key, value] of Object.entries(values)) prompt = prompt.split(`{${key}}`).join(String(value));
    return prompt;
  }

  function blobToCanvas(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("服务返回的图片无法读取")); };
      image.src = url;
    });
  }

  function normalizeServerImage(image) {
    const sourceRatio = state.source.width / state.source.height;
    const imageRatio = image.naturalWidth / image.naturalHeight;
    if (Math.abs(sourceRatio - imageRatio) < .01) {
      const canvas = window.StyleEffects.makeCanvas(state.source.width, state.source.height);
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    }
    const canvas = window.StyleEffects.makeCanvas(state.source.width, state.source.height);
    const ctx = canvas.getContext("2d");
    const cover = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    const bw = image.naturalWidth * cover, bh = image.naturalHeight * cover;
    ctx.filter = "blur(24px) brightness(.72)";
    ctx.drawImage(image, (canvas.width - bw) / 2, (canvas.height - bh) / 2, bw, bh);
    ctx.filter = "none";
    const contain = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    const w = image.naturalWidth * contain, h = image.naturalHeight * contain;
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    return canvas;
  }

  async function generateServerResult() {
    const preset = presetMap.get(state.activeId);
    if (!preset || !isAIPreset(preset) || usesLocalEngine(preset) || state.generating) return;
    if (!state.serviceConfigured) { els.settingsDialog.showModal(); return; }
    state.generating = true;
    els.generationError.hidden = true;
    updateModalState();
    try {
      const blob = await new Promise((resolve) => state.source.toBlob(resolve, "image/png"));
      const form = new FormData();
      form.append("image", blob, "source.png");
      form.append("prompt", buildPrompt(preset));
      form.append("strength", String(paramsById[preset.id].strength));
      form.append("detail", String(paramsById[preset.id].detail));
      const response = await fetch("/api/generate", { method: "POST", body: form });
      if (!response.ok) {
        let message = `生成失败（${response.status}）`;
        try { const data = await response.json(); if (data.error) message = data.error; } catch (_) {}
        throw new Error(message);
      }
      let resultBlob;
      if (response.headers.get("content-type")?.includes("application/json")) {
        const data = await response.json();
        const item = data?.data?.[0];
        const raw = item?.b64_json || data?.image || data?.b64_json;
        if (!raw) throw new Error("接口没有返回图片数据");
        const base64 = raw.startsWith("data:") ? raw.split(",")[1] : raw;
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        resultBlob = new Blob([bytes], { type: item?.mime_type || "image/png" });
      } else {
        resultBlob = await response.blob();
      }
      const image = await blobToCanvas(resultBlob);
      const normalized = normalizeServerImage(image);
      state.serverResults.set(preset.id, normalized);
      state.serverDirty.delete(preset.id);
      updateModalState();
      paintPreview(normalized);
      setCompare(52);
      renderGallery();
      toast("重绘完成，已保持原图长宽比。");
    } catch (error) {
      els.generationError.textContent = error.message || "网络请求失败，请稍后重试。";
      els.generationError.hidden = false;
    } finally {
      state.generating = false;
      updateModalState();
    }
  }

  async function downloadPNG() {
    const preset = presetMap.get(state.activeId);
    if (!preset) return;
    const result = usesLocalEngine(preset) ? getLocalResult(preset.id) : state.serverResults.get(preset.id);
    if (!result) return;
    try {
      const blob = await new Promise((resolve) => result.toBlob(resolve, "image/png"));
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeName = state.sourceName.replace(/[\\/:*?"<>|]/g, "-").slice(0, 40) || "照片";
      link.href = url;
      link.download = `${safeName}-${preset.name}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast("PNG 已导出，构图与长宽比保持不变。");
    } catch (_) { toast("导出失败，请重试。"); }
  }

  async function checkService() {
    try {
      const response = await fetch("/api/config", { cache: "no-store" });
      if (!response.ok) throw new Error("服务未连接");
      const data = await response.json();
      state.serviceConfigured = Boolean(data.configured);
      state.serviceMessage = state.serviceConfigured ? (data.model ? `已配置 · ${data.model}` : "图片服务已配置") : "未配置图片服务";
    } catch (_) {
      state.serviceConfigured = false;
      state.serviceMessage = "未配置图片服务";
    }
    updateServiceUI();
    renderShelf();
    if (state.source) renderGallery();
    if (state.activeId) updateModalState();
  }

  function updateServiceUI() {
    const dotClass = state.serviceConfigured ? "status-dot" : "status-dot pending";
    els.serviceStatus.innerHTML = `<span class="${dotClass}"></span><div><strong>${state.serviceMessage}</strong><p>12 款本地预览不受影响。配置后，四款预设只在点击生成时请求 AI。</p></div>`;
  }

  function openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
  }

  function bindEvents() {
    $("#uploadButton").addEventListener("click", () => els.fileInput.click());
    $("#replaceButton").addEventListener("click", () => els.fileInput.click());
    els.fileInput.addEventListener("change", () => { handleFile(els.fileInput.files[0]); els.fileInput.value = ""; });
    $$(".demo-button").forEach((button) => button.addEventListener("click", () => loadDemo(button.dataset.demo)));
    ["dragenter", "dragover"].forEach((type) => els.uploadCard.addEventListener(type, (event) => { event.preventDefault(); els.uploadCard.classList.add("dragging"); }));
    ["dragleave", "drop"].forEach((type) => els.uploadCard.addEventListener(type, (event) => { event.preventDefault(); els.uploadCard.classList.remove("dragging"); }));
    els.uploadCard.addEventListener("drop", (event) => handleFile(event.dataTransfer.files[0]));
    $("#clearSelection").addEventListener("click", () => { state.selected = []; renderShelf(); renderGallery(); });
    $("#emptyPickButton").addEventListener("click", () => { state.selected = ["warmFilm", "coldCinema", "handheldPixel", "lowPolygon"]; renderShelf(); renderGallery(); });
    $("#helpButton").addEventListener("click", () => openDialog(els.helpDialog));
    $("#settingsButton").addEventListener("click", () => { checkService(); openDialog(els.settingsDialog); });
    $("#recheckService").addEventListener("click", checkService);
    $("#pendingSettings").addEventListener("click", () => { if (!state.serviceConfigured) openDialog(els.settingsDialog); else generateServerResult(); });
    $("#closeLightbox").addEventListener("click", closeLightbox);
    els.lightbox.addEventListener("click", (event) => { if (event.target === els.lightbox) closeLightbox(); });
    els.lightbox.addEventListener("close", () => { document.body.style.overflow = ""; state.activeId = null; if (lastFocusedElement) lastFocusedElement.focus(); });
    [els.settingsDialog, els.helpDialog].forEach((dialog) => {
      dialog.addEventListener("close", () => { if (!els.lightbox.open) document.body.style.overflow = ""; });
      dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    });
    $$("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => $(`#${button.dataset.closeDialog}`).close()));
    els.compareRange.addEventListener("input", () => setCompare(els.compareRange.value));
    els.compareToggle.addEventListener("click", () => {
      const off = els.compareStage.classList.toggle("compare-off");
      $("span", els.compareToggle).textContent = off ? "开启对比" : "对比已开启";
      els.compareToggle.setAttribute("aria-pressed", String(!off));
      if (off) { els.resultCanvas.style.clipPath = "none"; els.compareDivider.style.left = "100%"; }
      else setCompare(els.compareRange.value);
    });
    $("#resetParameters").addEventListener("click", () => {
      const preset = presetMap.get(state.activeId);
      if (!preset) return;
      paramsById[preset.id] = getDefaults(preset.id);
      renderParameters();
      if (usesLocalEngine(preset)) {
        const result = getLocalResult(preset.id);
        paintPreview(result); updateGalleryResult(preset.id, result);
      } else {
        state.serverDirty.add(preset.id);
        els.generationNote.hidden = false;
        els.generationNote.textContent = "已恢复默认参数，点击生成后应用。";
      }
      toast("已恢复这款风格的默认参数。");
    });
    els.generateButton.addEventListener("click", generateServerResult);
    els.downloadButton.addEventListener("click", downloadPNG);
    window.addEventListener("resize", () => {
      if (!els.lightbox.open || !state.activeId) return;
      const preset = presetMap.get(state.activeId);
      const result = usesLocalEngine(preset) ? getLocalResult(preset.id) : state.serverResults.get(preset.id);
      if (result) paintPreview(result);
    });
  }

  function init() {
    renderCategories();
    renderShelf();
    bindEvents();
    checkService();
    loadDemo("portrait");
  }

  init();
})();
