/** UI bindings, mode switching, gallery, settings, and input handling. */
(function () {
  "use strict";

  const CONFIG = window.SpaceObservatoryConfig;
  const NASA_STARFIELD = CONFIG.starfield;

      const P = window.SolarPhysics;
      const $ = (id) => document.getElementById(id);
      const ui = {
        canvas: $("simCanvas"),
        labelCanvas: $("labelCanvas"),
        minimapCanvas: $("minimapCanvas"),
        galaxyIndexBtn: $("galaxyIndexBtn"),
        galaxyIndex: $("galaxyIndex"),
        galaxyIndexList: $("galaxyIndexList"),
        travelBtn: $("travelBtn"),
        pauseBtn: $("pauseBtn"),
        resetBtn: $("resetBtn"),
        captureBtn: $("captureBtn"),
        galleryBtn: $("galleryBtn"),
        galleryModal: $("galleryModal"),
        galleryCloseBtn: $("galleryCloseBtn"),
        galleryGrid: $("galleryGrid"),
        galleryLightbox: $("galleryLightbox"),
        lightboxCloseBtn: $("lightboxCloseBtn"),
        lightboxImage: $("lightboxImage"),
        lightboxCaption: $("lightboxCaption"),
        lightboxCredit: $("lightboxCredit"),
        lightboxScienceBtn: $("lightboxScienceBtn"),
        scienceModal: $("scienceModal"),
        scienceTitle: $("scienceTitle"),
        scienceSubtitle: $("scienceSubtitle"),
        scienceContent: $("scienceContent"),
        scienceCloseBtn: $("scienceCloseBtn"),
        scienceBtn: $("scienceBtn"),
        settingsBtn: $("settingsBtn"),
        closeDrawerBtn: $("closeDrawerBtn"),
        drawerScrim: $("drawerScrim"),
        controlDrawer: $("controlDrawer"),
        modeEyebrow: $("modeEyebrow"),
        modeTitle: $("modeTitle"),
        modeSubtitle: $("modeSubtitle"),
        viewReadout: $("viewReadout"),
        hint: $("hint"),
        infoCard: $("infoCard"),
        infoType: $("infoType"),
        infoDot: $("infoDot"),
        infoName: $("infoName"),
        infoEn: $("infoEn"),
        infoCopy: $("infoCopy"),
        factLabelA: $("factLabelA"),
        factValueA: $("factValueA"),
        factLabelB: $("factLabelB"),
        factValueB: $("factValueB"),
        factLabelC: $("factLabelC"),
        factValueC: $("factValueC"),
        focusBtn: $("focusBtn"),
        enterBtn: $("enterBtn"),
        wideViewBtn: $("wideViewBtn"),
        cometBtn: $("cometBtn"),
        dock: $("dock"),
        toast: $("toast"),
        speed: $("speed"),
        speedValue: $("speedValue"),
        gravity: $("gravity"),
        gravityValue: $("gravityValue"),
        rotationSpeed: $("rotationSpeed"),
        rotationSpeedValue: $("rotationSpeedValue"),
        bloom: $("bloom"),
        bloomValue: $("bloomValue"),
        exposure: $("exposure"),
        exposureValue: $("exposureValue"),
        starDensity: $("starDensity"),
        starDensityValue: $("starDensityValue"),
        orbitToggle: $("orbitToggle"),
        labelToggle: $("labelToggle"),
        beltToggle: $("beltToggle"),
        autoRotateToggle: $("autoRotateToggle"),
        atmosphereToggle: $("atmosphereToggle"),
        eclipseToggle: $("eclipseToggle"),
        coronaToggle: $("coronaToggle"),
        followToggle: $("followToggle"),
        freeFlightToggle: $("freeFlightToggle"),
        trailToggle: $("trailToggle"),
        predictToggle: $("predictToggle"),
        flightHelp: $("flightHelp"),
        orbitSpeed: $("orbitSpeed"),
        orbitDistance: $("orbitDistance"),
        orbitEccentricity: $("orbitEccentricity"),
        orbitInclination: $("orbitInclination"),
        orbitPeriapsis: $("orbitPeriapsis"),
        orbitApoapsis: $("orbitApoapsis"),
        bodyCount: $("bodyCount"),
        energyDrift: $("energyDrift"),
        simTime: $("simTime"),
        fpsValue: $("fpsValue")
      };

            const params = Object.assign({}, CONFIG.defaults);

      const MAX_SUBSTEPS = 48;
      const SOFTENING = 0.12;
      let renderer = null;
      let labelContext = null;
      let minimapContext = null;
      let solarBodies = [];
      let universeBodies = [];
      let bodies = [];
      let selected = null;
      let mode = "universe";
      let currentGalleryItem = null;
      let running = true;
      let simTime = 0;
      let accumulator = 0;
      let lastFrame = 0;
      let lastUiUpdate = 0;
      let energyReference = 0;
      let toastTimer = 0;
      let frameCounter = 0;
      let fpsWindowStart = 0;
      let fps = 60;
      let appReady = false;
      let drawerOpen = false;
      const pointers = new Map();
      let gesture = null;

      function showToast(message) {
        ui.toast.textContent = message;
        ui.toast.classList.add("show");
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => ui.toast.classList.remove("show"), 2100);
      }

      function formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        const hundredths = Math.floor((seconds % 1) * 100);
        return String(minutes).padStart(2, "0") + ":" + String(secs).padStart(2, "0") + "." + String(hundredths).padStart(2, "0");
      }

      function formatEnergy(value) {
        const absolute = Math.abs(value);
        if (absolute >= 10000 || (absolute > 0 && absolute < 0.01)) return value.toExponential(2);
        return value.toFixed(2);
      }

      function syncOptions() {
        if (!renderer) return;
        renderer.setOptions({
          showOrbits: params.showOrbits,
          showLabels: params.showLabels,
          showBelt: params.showBelt,
          autoRotate: params.autoRotate && running,
          atmosphere: params.atmosphere,
          eclipse: params.eclipse,
          corona: params.corona,
          bloom: params.bloom,
          exposure: params.exposure,
          starDensity: params.starDensity,
          gravity: params.gravity,
          follow: params.follow,
          trails: params.trails,
          prediction: params.prediction
        });
      }

      function rebaseEnergy() {
        energyReference = P.totalEnergy(solarBodies, params.gravity, SOFTENING);
      }

      function orbClass(body) {
        if (body.type >= 100) return "galaxy";
        return body.key || "sun";
      }

      function rebuildDock() {
        ui.dock.innerHTML = "";
        const items = mode === "universe" ? universeBodies : mode === "solar" ? solarBodies : bodies;
        for (let i = 0; i < items.length; i += 1) {
          const body = items[i];
          const button = document.createElement("button");
          button.type = "button";
          button.className = "dock-item" + (selected && selected.id === body.id ? " active" : "");
          button.dataset.key = body.key;
          button.setAttribute("aria-label", "聚焦" + body.name);
          const orb = document.createElement("i");
          orb.className = "dock-orb " + orbClass(body);
          const rgb = body.rgb.split(",").map(Number);
          orb.style.setProperty("--c1", "rgb(" + rgb.join(",") + ")");
          orb.style.setProperty("--c2", "rgba(" + rgb.join(",") + ",.72)");
          orb.style.setProperty("--c3", "#111318");
          const label = document.createElement("span");
          label.textContent = body.name;
          button.appendChild(orb);
          button.appendChild(label);
          button.addEventListener("click", () => selectBody(body, true));
          ui.dock.appendChild(button);
        }
      }

      function updateModeUI() {
        document.body.classList.toggle("universe-mode", mode === "universe");
        document.body.classList.toggle("solar-mode", mode === "solar");
        document.querySelectorAll(".mode-btn").forEach((button) => {
          const active = button.dataset.mode === mode;
          button.classList.toggle("active", active);
          button.setAttribute("aria-selected", active ? "true" : "false");
        });
        if (mode === "universe") {
          ui.modeEyebrow.textContent = "NEARBY UNIVERSE · 3D STAR MAP";
          ui.modeTitle.textContent = "宇宙星图";
          ui.modeSubtitle.textContent = "从银河系出发，探索邻近宇宙。";
          ui.hint.textContent = "拖动旋转 · 滚轮缩放 · 点击星系锁定跟随 · V 自由飞行";
        } else if (mode === "observation") {
          ui.modeEyebrow.textContent = "DEEP SKY OBSERVATION · SCIENCE MODE";
          ui.modeTitle.textContent = currentGalleryItem ? currentGalleryItem.title : "近距观测";
          ui.modeSubtitle.textContent = currentGalleryItem ? currentGalleryItem.subject : "基于科学资料的程序化观测";
          ui.hint.textContent = "拖动环绕 · 滚轮缩放 · V 自由飞行 · 点击“科学标注”阅读资料";
        } else {
          ui.modeEyebrow.textContent = "SOLAR SYSTEM · LIVE N-BODY";
          ui.modeTitle.textContent = "太阳系";
          ui.modeSubtitle.textContent = "七颗行星，实时引力与轨道力学。";
          ui.hint.textContent = "拖动旋转 · 滚轮缩放 · 点击行星锁定跟随 · V 自由飞行";
        }
      }

      function updateInfo() {
        if (!selected) return;
        const isUniverse = mode === "universe";
        ui.infoCard.style.setProperty("--object-color", selected.color || "#fff");
        ui.infoName.textContent = selected.name;
        ui.infoEn.textContent = selected.en;
        ui.infoCopy.textContent = selected.copy || "实时引力模拟中的天体。";
        if (mode === "observation") {
          ui.infoType.textContent = "DEEP SKY OBSERVATION";
          ui.factLabelA.textContent = "尺度";
          ui.factValueA.textContent = selected.diameter || "—";
          ui.factLabelB.textContent = "距离";
          ui.factValueB.textContent = selected.period || "—";
          ui.factLabelC.textContent = "类型";
          ui.factValueC.textContent = selected.day || "—";
          ui.enterBtn.hidden = true;
          ui.travelBtn.hidden = true;
          ui.focusBtn.hidden = true;
        } else if (isUniverse) {
          ui.infoType.textContent = selected.kind === "spiral" ? "SPIRAL GALAXY" : selected.kind === "elliptical" ? "ELLIPTICAL GALAXY" : "IRREGULAR GALAXY";
          ui.factLabelA.textContent = "直径";
          ui.factValueA.textContent = selected.diameter || "—";
          ui.factLabelB.textContent = "距离";
          ui.factValueB.textContent = selected.period || "—";
          ui.factLabelC.textContent = "类型";
          ui.factValueC.textContent = selected.kind === "spiral" ? "旋涡星系" : selected.kind === "elliptical" ? "椭圆星系" : "不规则星系";
          ui.enterBtn.hidden = selected.key !== "milkyway";
        } else {
          ui.infoType.textContent = selected.type === 0 ? "G-TYPE MAIN-SEQUENCE STAR" : selected.type === 8 ? "COMET · ICY BODY" : "PLANET · SOLAR SYSTEM";
          ui.factLabelA.textContent = "直径";
          ui.factValueA.textContent = selected.diameter || "—";
          ui.factLabelB.textContent = "公转周期";
          ui.factValueB.textContent = selected.period || "—";
          ui.factLabelC.textContent = "自转周期";
          ui.factValueC.textContent = selected.day || "—";
          ui.enterBtn.hidden = true;
        }
        ui.travelBtn.hidden = mode !== "universe";
        ui.focusBtn.hidden = mode === "observation";
        const scienceItem = selected.science || (mode === "solar" ? GALLERY_IMAGES.find((item) => item.target.mode === "solar" && item.target.key === selected.key) : null);
        ui.scienceBtn.hidden = !scienceItem;
        ui.scienceBtn.onclick = () => openScience(scienceItem);
        ui.infoDot.style.background = selected.color || "#fff";
        ui.infoDot.style.boxShadow = "0 0 12px " + (selected.color || "#fff");
      }

      function selectBody(body, focus) {
        if (!body) return;
        selected = body;
        if (renderer) renderer.setSelected(body);
        updateInfo();
        document.querySelectorAll(".dock-item").forEach((button) => {
          button.classList.toggle("active", button.dataset.key === body.key);
        });
        if (focus && renderer) {
          params.freeFlight = false;
          ui.freeFlightToggle.checked = false;
          renderer.focus(body);
        }
      }

      function setMode(nextMode, announce) {
        params.freeFlight = false;
        ui.freeFlightToggle.checked = false;
        setGalaxyIndexOpen(false);
        mode = nextMode === "solar" ? "solar" : "universe";
        if (mode === "universe") {
          bodies = universeBodies;
          selected = universeBodies.find((body) => body.key === "milkyway") || universeBodies[0];
        } else {
          bodies = solarBodies;
          selected = solarBodies.find((body) => body.key === "earth") || solarBodies[0];
        }
        if (renderer) {
          renderer.setMode(mode);
          renderer.setBodies(bodies, selected);
          renderer.reset();
        }
        updateModeUI();
        rebuildDock();
        rebuildGalaxyIndex();
        updateInfo();
        updateTelemetry();
        if (announce) showToast(mode === "universe" ? "已进入宇宙星图" : "已进入太阳系");
      }

      function resetSolarScene(showMessage) {
        params.freeFlight = false;
        ui.freeFlightToggle.checked = false;
        solarBodies = P.createSolarSystem();
        simTime = 0;
        accumulator = 0;
        selected = solarBodies.find((body) => body.key === "earth") || solarBodies[0];
        if (mode === "solar") {
          bodies = solarBodies;
          if (renderer) {
            renderer.setBodies(bodies, selected);
            renderer.reset();
          }
          rebuildDock();
          updateInfo();
        }
        rebaseEnergy();
        updateTelemetry();
        if (showMessage) showToast("太阳系已重置");
      }

      function updateTelemetry() {
        const energy = mode === "solar" ? P.totalEnergy(solarBodies, params.gravity, SOFTENING) : 0;
        const drift = Math.abs(energyReference) > 1e-9 ? Math.abs((energy - energyReference) / energyReference) * 100 : 0;
        ui.bodyCount.textContent = String(bodies.length);
        ui.energyDrift.textContent = mode === "solar" ? drift.toFixed(drift < 0.001 ? 6 : 3) + "%" : "—";
        ui.simTime.textContent = formatTime(simTime);
        ui.fpsValue.textContent = Math.round(fps) + " fps";
        if (renderer) {
          const yaw = ((renderer.yaw * 180 / Math.PI) % 360 + 360) % 360;
          if (renderer.travel) {
            ui.viewReadout.textContent = "TRAVEL · " + renderer.travel.body.en.toUpperCase() + " · " + Math.round(renderer.travel.elapsed / renderer.travel.duration * 100) + "%";
          } else if (renderer.freeFlight) {
            ui.viewReadout.textContent = "FREE FLIGHT · " + renderer.flightSpeed.toFixed(0) + " u/s · WASD + QE";
          } else {
            const lock = renderer.followBody && params.follow ? " · LOCK " + renderer.followBody.en : "";
            ui.viewReadout.textContent = "DIST " + Math.round(renderer.distance) + " · YAW " + Math.round(yaw) + "° · PITCH " + Math.round(renderer.pitch * 180 / Math.PI) + "°" + lock;
          }
        }
        const sun = mode === "solar" ? solarBodies.find((body) => body.type === 0) : null;
        const elements = sun && selected && selected.type !== 0 ? P.orbitalElements(selected, sun, params.gravity, SOFTENING) : null;
        if (elements) {
          ui.orbitSpeed.textContent = (elements.speed * 5.3).toFixed(2) + " km/s";
          ui.orbitDistance.textContent = (elements.distance / 38).toFixed(3) + " AU";
          ui.orbitEccentricity.textContent = elements.eccentricity.toFixed(4);
          ui.orbitInclination.textContent = elements.inclination.toFixed(2) + "°";
          ui.orbitPeriapsis.textContent = (elements.periapsis / 38).toFixed(3) + " AU";
          ui.orbitApoapsis.textContent = Number.isFinite(elements.apoapsis) ? (elements.apoapsis / 38).toFixed(3) + " AU" : "逃逸轨道";
        } else {
          ui.orbitSpeed.textContent = "—";
          ui.orbitDistance.textContent = "—";
          ui.orbitEccentricity.textContent = "—";
          ui.orbitInclination.textContent = "—";
          ui.orbitPeriapsis.textContent = "—";
          ui.orbitApoapsis.textContent = "—";
        }
      }

      function togglePause() {
        running = !running;
        ui.pauseBtn.setAttribute("aria-label", running ? "暂停模拟" : "继续模拟");
        ui.pauseBtn.innerHTML = running
          ? '<svg class="pause-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zM11 4h3v12h-3z"/></svg>'
          : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6z"/></svg>';
        syncOptions();
        showToast(running ? "模拟继续" : "模拟已暂停");
      }

      function focusSelected() {
        if (!selected) return;
        params.freeFlight = false;
        ui.freeFlightToggle.checked = false;
        if (renderer) renderer.focus(selected);
        showToast("已锁定跟随 " + selected.name);
      }

      function wideView() {
        params.freeFlight = false;
        ui.freeFlightToggle.checked = false;
        if (renderer) renderer.reset();
        ui.hint.textContent = "拖动旋转 · 滚轮缩放 · 点击天体锁定跟随";
        showToast("已恢复全景");
      }

      function setFreeFlightMode(enabled) {
        params.freeFlight = Boolean(enabled);
        ui.freeFlightToggle.checked = params.freeFlight;
        if (renderer) renderer.setFreeFlight(params.freeFlight);
        ui.hint.textContent = params.freeFlight
          ? "WASD 飞行 · Q/E 升降 · Shift 加速 · 滚轮调速 · V 退出"
          : "拖动旋转 · 滚轮缩放 · 点击天体锁定跟随";
        showToast(params.freeFlight ? "自由飞行已开启" : "已返回轨道镜头");
      }

      function captureScreenshot() {
        if (!renderer) return;
        renderer.render();
        const shot = document.createElement("canvas");
        shot.width = ui.canvas.width;
        shot.height = ui.canvas.height;
        const context = shot.getContext("2d");
        context.drawImage(ui.canvas, 0, 0);
        if (params.showLabels) context.drawImage(ui.labelCanvas, 0, 0);
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        const name = selected ? selected.en || selected.name : "deep-space";
        const link = document.createElement("a");
        link.download = "orbital-chaos-" + name + "-" + stamp + ".png";
        link.href = shot.toDataURL("image/png");
        link.click();
        showToast("宇宙照片已保存");
      }

            const GALLERY_IMAGES = CONFIG.gallery;

      function buildGallery() {
        ui.galleryGrid.innerHTML = "";
        GALLERY_IMAGES.forEach((item) => {
          const card = document.createElement("article");
          card.className = "gallery-item";
          const open = document.createElement("button");
          open.type = "button";
          open.className = "gallery-open";
          const image = document.createElement("img");
          image.src = item.url;
          image.alt = item.title;
          image.loading = "lazy";
          image.onerror = () => { image.style.display = "none"; card.style.background = "linear-gradient(135deg,#171719,#050506)"; };
          const caption = document.createElement("span");
          caption.textContent = item.title;
          open.appendChild(image);
          open.appendChild(caption);
          open.addEventListener("click", () => openLightbox(item));
          const actions = document.createElement("div");
          actions.className = "gallery-card-actions";
          const science = document.createElement("button");
          science.type = "button";
          science.className = "gallery-action";
          science.textContent = "标注";
          science.addEventListener("click", () => openScience(item));
          actions.appendChild(science);
          card.appendChild(open);
          card.appendChild(actions);
          ui.galleryGrid.appendChild(card);
        });
      }

      function openLightbox(item) {
        currentGalleryItem = item;
        ui.lightboxImage.src = item.url;
        ui.lightboxImage.alt = item.title;
        ui.lightboxCaption.textContent = item.title + " · " + item.subject;
        ui.lightboxCredit.textContent = item.credit;
        ui.galleryLightbox.classList.add("open");
        ui.galleryLightbox.setAttribute("aria-hidden", "false");
      }

      function openScience(item) {
        if (!item) return;
        ui.scienceTitle.textContent = item.title;
        ui.scienceSubtitle.textContent = item.subject;
        ui.scienceContent.innerHTML = `
          <div class="science-badges">
            <span class="science-badge">${item.category}</span>
            <span class="science-badge">${item.distance}</span>
            <span class="science-badge">${item.scale}</span>
          </div>
          <section class="science-section"><h3>物理规律</h3><p>${item.physics}</p></section>
          <section class="science-section"><h3>外观依据</h3><p>${item.appearance}</p></section>
          <section class="science-section"><h3>本模拟如何呈现</h3><p>${item.model}</p></section>
          <section class="science-section"><h3>资料与影像</h3><p>影像版权：${item.credit}。科学背景可查阅 <a href="${item.source}" target="_blank" rel="noopener">NASA 官方任务页面</a> 与 <a href="https://www.esa.int/Science_Exploration/Space_Science/Webb" target="_blank" rel="noopener">ESA / Webb</a>。</p></section>
          <div class="science-note">说明：这是面向观测体验的程序化科学可视化。尺寸、距离与时间使用真实资料；颜色可能对应红外伪彩色，部分流体、磁场和辐射过程采用近似，并非研究级数值模拟。</div>
        `;
        ui.scienceModal.classList.add("open");
        ui.scienceModal.setAttribute("aria-hidden", "false");
      }

      function setScienceOpen(open) {
        ui.scienceModal.classList.toggle("open", Boolean(open));
        ui.scienceModal.setAttribute("aria-hidden", open ? "false" : "true");
      }

      function createObservationBody(item) {
        const palette = {
          pillars: "#b75b35", quintet: "#9fb6d8", planetary: "#4c8dff", lensing: "#8da7d8",
          protostar: "#e8783c", wolfrayet: "#d35b72"
        };
        return {
          id: 9000 + GALLERY_IMAGES.indexOf(item), key: item.key, name: item.title, en: item.subject,
          type: 200, shape: item.target.shape, pos: [0, 0, 0], vel: [0, 0, 0], mass: 0,
          radius: item.target.shape === "lensing" ? 52 : item.target.shape === "quintet" ? 44 : 34,
          color: palette[item.target.shape] || "#9fb6d8", rgb: "159,182,216",
          diameter: item.scale, period: item.distance, day: item.category, copy: item.physics, science: item
        };
      }

      function openObservation(item) {
        if (!item || item.target.mode !== "observation") return;
        params.freeFlight = false;
        ui.freeFlightToggle.checked = false;
        mode = "observation";
        currentGalleryItem = item;
        const body = createObservationBody(item);
        bodies = [body];
        selected = body;
        if (renderer) {
          renderer.setMode("observation");
          renderer.setBodies(bodies, selected);
          renderer.setObservation(body);
        }
        updateModeUI();
        rebuildDock();
        updateInfo();
        updateTelemetry();
        showToast("已抵达 " + item.title + " · 可拖动环绕观测");
      }

      function setGalleryOpen(open) {
        ui.galleryModal.classList.toggle("open", Boolean(open));
        ui.galleryModal.setAttribute("aria-hidden", open ? "false" : "true");
        if (open) buildGallery();
      }

      function closeLightbox() {
        ui.galleryLightbox.classList.remove("open");
        ui.galleryLightbox.setAttribute("aria-hidden", "true");
      }

      function enterSolarSystem() {
        setMode("solar", true);
      }

      function setGalaxyIndexOpen(open) {
        ui.galaxyIndex.classList.toggle("open", Boolean(open));
        ui.galaxyIndex.setAttribute("aria-hidden", open ? "false" : "true");
        ui.galaxyIndexBtn.setAttribute("aria-expanded", open ? "true" : "false");
      }

      function rebuildGalaxyIndex() {
        ui.galaxyIndexList.innerHTML = "";
        const center = universeBodies.find((body) => body.key === "milkyway");
        universeBodies.forEach((body) => {
          const row = document.createElement("div");
          row.className = "galaxy-index-row";
          const dot = document.createElement("i");
          dot.className = "galaxy-index-dot";
          dot.style.color = body.color;
          dot.style.background = body.color;
          const name = document.createElement("div");
          name.className = "galaxy-index-name";
          name.textContent = body.name;
          const distance = center ? Math.hypot(
            body.pos[0] - center.pos[0], body.pos[1] - center.pos[1], body.pos[2] - center.pos[2]
          ) : 0;
          const detail = document.createElement("small");
          detail.textContent = body.en + " · " + (distance < 1 ? "HOME" : Math.round(distance) + " u");
          name.appendChild(detail);
          const go = document.createElement("button");
          go.type = "button";
          go.className = "galaxy-go-btn";
          go.textContent = "前往 ↗";
          go.addEventListener("click", () => travelToGalaxy(body));
          row.appendChild(dot);
          row.appendChild(name);
          row.appendChild(go);
          ui.galaxyIndexList.appendChild(row);
        });
      }

      function travelToGalaxy(body) {
        if (!body || body.type < 100) return;
        if (mode !== "universe") setMode("universe", false);
        selectBody(body, false);
        params.freeFlight = false;
        ui.freeFlightToggle.checked = false;
        if (renderer) renderer.travelTo(body);
        setGalaxyIndexOpen(false);
        showToast("正在前往 " + body.name);
      }

      function launchComet() {
        if (mode !== "solar") return;
        if (solarBodies.length >= 20) {
          showToast("天体数量已达上限");
          return;
        }
        const comet = P.createComet();
        comet.pos[0] += (Math.random() - 0.5) * 12;
        comet.pos[2] += (Math.random() - 0.5) * 12;
        solarBodies.push(comet);
        bodies = solarBodies;
        if (renderer) renderer.setBodies(bodies, selected);
        rebaseEnergy();
        selectBody(comet, true);
        updateTelemetry();
        showToast("彗星已进入太阳系");
      }

      function setDrawer(open) {
        drawerOpen = Boolean(open);
        ui.controlDrawer.classList.toggle("open", drawerOpen);
        ui.drawerScrim.classList.toggle("open", drawerOpen);
        ui.controlDrawer.setAttribute("aria-hidden", drawerOpen ? "false" : "true");
      }

      function bindRange(input, output, key, digits, suffix, onChange) {
        input.addEventListener("input", () => {
          params[key] = Number(input.value);
          output.textContent = params[key].toFixed(digits) + suffix;
          if (onChange) onChange();
          syncOptions();
          updateTelemetry();
        });
      }

      function bindToggle(input, key) {
        input.addEventListener("change", () => {
          params[key] = input.checked;
          syncOptions();
        });
      }

      function bindUI() {
        ui.pauseBtn.addEventListener("click", togglePause);
        ui.resetBtn.addEventListener("click", () => {
          if (mode === "solar") resetSolarScene(true);
          else wideView();
        });
        ui.settingsBtn.addEventListener("click", () => setDrawer(!drawerOpen));
        ui.closeDrawerBtn.addEventListener("click", () => setDrawer(false));
        ui.drawerScrim.addEventListener("click", () => setDrawer(false));
        ui.focusBtn.addEventListener("click", focusSelected);
        ui.wideViewBtn.addEventListener("click", wideView);
        ui.enterBtn.addEventListener("click", enterSolarSystem);
        ui.cometBtn.addEventListener("click", launchComet);
        ui.captureBtn.addEventListener("click", captureScreenshot);
        ui.galleryBtn.addEventListener("click", () => setGalleryOpen(true));
        ui.lightboxScienceBtn.addEventListener("click", () => openScience(currentGalleryItem));
        ui.scienceCloseBtn.addEventListener("click", () => setScienceOpen(false));
        ui.galaxyIndexBtn.addEventListener("click", () => setGalaxyIndexOpen(!ui.galaxyIndex.classList.contains("open")));
        ui.travelBtn.addEventListener("click", () => travelToGalaxy(selected));
        ui.galleryCloseBtn.addEventListener("click", () => setGalleryOpen(false));
        ui.galleryModal.addEventListener("click", (event) => { if (event.target === ui.galleryModal) setGalleryOpen(false); });
        ui.lightboxCloseBtn.addEventListener("click", closeLightbox);
        ui.galleryLightbox.addEventListener("click", (event) => { if (event.target === ui.galleryLightbox) closeLightbox(); });

        bindRange(ui.speed, ui.speedValue, "speed", 2, "×");
        bindRange(ui.gravity, ui.gravityValue, "gravity", 2, " G", rebaseEnergy);
        bindRange(ui.rotationSpeed, ui.rotationSpeedValue, "rotationSpeed", 2, "×");
        bindRange(ui.bloom, ui.bloomValue, "bloom", 2, "");
        bindRange(ui.exposure, ui.exposureValue, "exposure", 2, "");
        bindRange(ui.starDensity, ui.starDensityValue, "starDensity", 0, "");

        bindToggle(ui.orbitToggle, "showOrbits");
        bindToggle(ui.labelToggle, "showLabels");
        bindToggle(ui.beltToggle, "showBelt");
        bindToggle(ui.autoRotateToggle, "autoRotate");
        bindToggle(ui.atmosphereToggle, "atmosphere");
        bindToggle(ui.eclipseToggle, "eclipse");
        bindToggle(ui.coronaToggle, "corona");
        bindToggle(ui.trailToggle, "trails");
        bindToggle(ui.predictToggle, "prediction");
        bindToggle(ui.followToggle, "follow");
        ui.followToggle.addEventListener("change", () => {
          if (renderer) renderer.setFollow(params.follow ? selected : null);
          showToast(params.follow ? "锁定跟随已开启" : "锁定跟随已关闭");
        });
        ui.freeFlightToggle.addEventListener("change", () => setFreeFlightMode(ui.freeFlightToggle.checked));

        document.querySelectorAll(".mode-btn").forEach((button) => {
          button.addEventListener("click", () => setMode(button.dataset.mode, true));
        });

        ui.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
        ui.canvas.addEventListener("pointerdown", onPointerDown);
        ui.canvas.addEventListener("pointermove", onPointerMove);
        ui.canvas.addEventListener("pointerup", onPointerUp);
        ui.canvas.addEventListener("pointercancel", onPointerUp);
        ui.canvas.addEventListener("lostpointercapture", onPointerUp);
        ui.canvas.addEventListener("dblclick", onDoubleClick);
        ui.canvas.addEventListener("wheel", onWheel, { passive: false });
        ui.minimapCanvas.addEventListener("pointerdown", onMinimapClick);

        document.addEventListener("keydown", onKeyDown);
        document.addEventListener("keyup", (event) => { if (renderer) renderer.setKey(event.code, false); });
        window.addEventListener("blur", () => { if (renderer) renderer.keys = Object.create(null); });
        document.addEventListener("visibilitychange", () => { lastFrame = performance.now(); if (renderer) renderer.keys = Object.create(null); });
        window.addEventListener("resize", () => renderer && renderer.resize());
      }

      function pointerDistance() {
        const values = Array.from(pointers.values());
        if (values.length < 2) return 0;
        return Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
      }

      function pointerMidpoint() {
        const values = Array.from(pointers.values());
        return { x: (values[0].x + values[1].x) * 0.5, y: (values[0].y + values[1].y) * 0.5 };
      }

      function onPointerDown(event) {
        if (!renderer) return;
        event.preventDefault();
        const rect = ui.canvas.getBoundingClientRect();
        const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        pointers.set(event.pointerId, point);
        ui.canvas.setPointerCapture(event.pointerId);
        renderer.interacting = true;
        if (pointers.size === 2) {
          gesture = { mode: "pinch", distance: pointerDistance(), midpoint: pointerMidpoint() };
        } else {
          gesture = {
            mode: event.button === 2 || event.shiftKey ? "pan" : "rotate",
            startX: point.x, startY: point.y, lastX: point.x, lastY: point.y,
            moved: 0, button: event.button
          };
        }
      }

      function onPointerMove(event) {
        if (!renderer || !pointers.has(event.pointerId)) return;
        event.preventDefault();
        const rect = ui.canvas.getBoundingClientRect();
        const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        pointers.set(event.pointerId, point);
        if (pointers.size >= 2 && gesture) {
          const distance = pointerDistance();
          const midpoint = pointerMidpoint();
          if (gesture.distance > 0 && distance > 0) renderer.zoom(gesture.distance / distance);
          renderer.pan(midpoint.x - gesture.midpoint.x, midpoint.y - gesture.midpoint.y);
          gesture.distance = distance;
          gesture.midpoint = midpoint;
          return;
        }
        if (!gesture) return;
        const dx = point.x - gesture.lastX;
        const dy = point.y - gesture.lastY;
        gesture.moved += Math.hypot(dx, dy);
        if (gesture.mode === "pan") renderer.pan(dx, dy);
        else renderer.rotate(dx, dy);
        gesture.lastX = point.x;
        gesture.lastY = point.y;
      }

      function onPointerUp(event) {
        if (!renderer) return;
        const wasGesture = gesture;
        const point = pointers.get(event.pointerId);
        pointers.delete(event.pointerId);
        if (ui.canvas.hasPointerCapture && ui.canvas.hasPointerCapture(event.pointerId)) {
          ui.canvas.releasePointerCapture(event.pointerId);
        }
        if (pointers.size === 0) {
          renderer.interacting = false;
          if (wasGesture && wasGesture.mode === "rotate" && wasGesture.moved < 6 && wasGesture.button === 0 && point) {
            const body = renderer.pick(point.x, point.y);
            if (body) selectBody(body, params.follow);
          }
          gesture = null;
        } else if (pointers.size === 1) {
          const remaining = Array.from(pointers.values())[0];
          gesture = { mode: "rotate", startX: remaining.x, startY: remaining.y, lastX: remaining.x, lastY: remaining.y, moved: 10, button: 0 };
        }
      }

      function onDoubleClick(event) {
        if (!renderer) return;
        event.preventDefault();
        const rect = ui.canvas.getBoundingClientRect();
        const body = renderer.pick(event.clientX - rect.left, event.clientY - rect.top);
        if (body) selectBody(body, true);
      }

      function onWheel(event) {
        if (!renderer) return;
        event.preventDefault();
        renderer.zoom(Math.exp(event.deltaY * 0.0012));
      }

      function onMinimapClick(event) {
        if (!renderer || mode !== "universe") return;
        event.preventDefault();
        const rect = ui.minimapCanvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width * ui.minimapCanvas.width;
        const y = (event.clientY - rect.top) / rect.height * ui.minimapCanvas.height;
        const worldX = (x - 80) / 0.2;
        const worldZ = (y - 80) / 0.2;
        setFreeFlightMode(true);
        renderer.flyTo(worldX, 0, worldZ);
        showToast("星图导航中");
      }

      function onKeyDown(event) {
        const tag = event.target && event.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (renderer && renderer.freeFlight && ["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"].includes(event.code)) {
          event.preventDefault();
          renderer.setKey(event.code, true);
          return;
        }
        if (event.code === "Space") {
          event.preventDefault();
          togglePause();
        } else if (event.code === "KeyR") {
          if (mode === "solar") resetSolarScene(true); else wideView();
        } else if (event.code === "Digit0" || event.code === "Numpad0") {
          wideView();
        } else if (event.code === "KeyF") {
          focusSelected();
        } else if (event.code === "KeyL") {
          params.showLabels = !params.showLabels;
          ui.labelToggle.checked = params.showLabels;
          syncOptions();
        } else if (event.code === "KeyO") {
          params.showOrbits = !params.showOrbits;
          ui.orbitToggle.checked = params.showOrbits;
          syncOptions();
        } else if (event.code === "KeyV") {
          setFreeFlightMode(!params.freeFlight);
        } else if (event.code === "KeyP") {
          captureScreenshot();
        } else if (event.code === "KeyT") {
          params.trails = !params.trails;
          ui.trailToggle.checked = params.trails;
          syncOptions();
        } else if (event.code === "Escape") {
          closeLightbox();
          setGalleryOpen(false);
          setScienceOpen(false);
          setGalaxyIndexOpen(false);
          setDrawer(false);
          if (params.freeFlight) setFreeFlightMode(false);
        }
      }

      function drawLabels() {
        if (!labelContext || !renderer) return;
        const ctx = labelContext;
        const dpr = renderer.dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, renderer.width, renderer.height);
        if (!params.showLabels) return;
        ctx.font = mode === "universe" ? "10px -apple-system, BlinkMacSystemFont, sans-serif" : "9px ui-monospace, SFMono-Regular, Consolas, monospace";
        ctx.textBaseline = "middle";
        for (let i = 0; i < bodies.length; i += 1) {
          const body = bodies[i];
          const point = renderer.project(body.pos);
          if (!point.visible || point.x < -60 || point.x > renderer.width + 60 || point.y < -60 || point.y > renderer.height + 60) continue;
          const radius = Math.max(3, renderer.screenRadius(body));
          const isSelected = selected && selected.id === body.id;
          const offset = Math.max(14, radius + 10);
          const labelX = Math.min(renderer.width - 80, Math.max(10, point.x + offset));
          const labelY = Math.min(renderer.height - 16, Math.max(16, point.y - offset * 0.55));
          ctx.strokeStyle = isSelected ? "rgba(255,255,255,.72)" : "rgba(255,255,255,.22)";
          ctx.lineWidth = isSelected ? 1 : 0.65;
          ctx.beginPath();
          ctx.moveTo(point.x + radius * 0.72, point.y - radius * 0.72);
          ctx.lineTo(labelX - 5, labelY);
          ctx.stroke();
          ctx.fillStyle = isSelected ? "rgba(255,255,255,.96)" : "rgba(255,255,255,.58)";
          ctx.fillText(body.name, labelX, labelY);
          if (isSelected) {
            ctx.strokeStyle = "rgba(255,255,255,.48)";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(point.x, point.y, radius + 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(point.x - radius - 11, point.y); ctx.lineTo(point.x - radius - 5, point.y);
            ctx.moveTo(point.x + radius + 5, point.y); ctx.lineTo(point.x + radius + 11, point.y);
            ctx.moveTo(point.x, point.y - radius - 11); ctx.lineTo(point.x, point.y - radius - 5);
            ctx.moveTo(point.x, point.y + radius + 5); ctx.lineTo(point.x, point.y + radius + 11);
            ctx.stroke();
          }
        }
      }

      function drawMinimap() {
        if (!minimapContext || !renderer || mode !== "universe") return;
        const ctx = minimapContext;
        const width = 160;
        const height = 160;
        const scale = 0.2;
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.strokeStyle = "rgba(255,255,255,.08)";
        ctx.lineWidth = 0.6;
        for (let r = 26; r <= 78; r += 26) {
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(-78, 0); ctx.lineTo(78, 0); ctx.moveTo(0, -78); ctx.lineTo(0, 78); ctx.stroke();
        const center = universeBodies.find((body) => body.key === "milkyway");
        if (center) {
          for (let i = 0; i < universeBodies.length; i += 1) {
            const body = universeBodies[i];
            if (body.id === center.id) continue;
            ctx.strokeStyle = "rgba(255,255,255,.1)";
            ctx.beginPath();
            ctx.moveTo(center.pos[0] * scale, center.pos[2] * scale);
            ctx.lineTo(body.pos[0] * scale, body.pos[2] * scale);
            ctx.stroke();
          }
        }
        for (let i = 0; i < universeBodies.length; i += 1) {
          const body = universeBodies[i];
          const x = body.pos[0] * scale;
          const y = body.pos[2] * scale;
          const active = selected && selected.id === body.id;
          ctx.fillStyle = body.color;
          ctx.globalAlpha = active ? 1 : 0.62;
          ctx.beginPath(); ctx.arc(x, y, active ? 4 : 2.4, 0, Math.PI * 2); ctx.fill();
          if (active) {
            ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        const camX = renderer.cameraPos[0] * scale;
        const camY = renderer.cameraPos[2] * scale;
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(camX, camY, 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.4)";
        ctx.beginPath(); ctx.moveTo(camX, camY); ctx.lineTo(renderer.target[0] * scale, renderer.target[2] * scale); ctx.stroke();
        ctx.restore();
      }

      function frame(now) {
        const rawDt = lastFrame ? Math.max(0, (now - lastFrame) / 1000) : 1 / 60;
        const dtReal = Math.min(0.05, rawDt);
        lastFrame = now;
        if (mode === "solar" && running && solarBodies.length) {
          accumulator += dtReal * params.speed;
          let steps = 0;
          while (accumulator >= P.DT && steps < MAX_SUBSTEPS) {
            if (!P.step(solarBodies, P.DT, params.gravity, SOFTENING)) {
              running = false;
              showToast("数值失稳，请重置模拟");
              break;
            }
            simTime += P.DT;
            accumulator -= P.DT;
            steps += 1;
          }
          if (steps === MAX_SUBSTEPS) accumulator = 0;
          for (let i = 0; i < solarBodies.length; i += 1) {
            solarBodies[i].spin = (solarBodies[i].spin || 0) + (solarBodies[i].spinRate || 0) * dtReal * params.speed * params.rotationSpeed;
          }
        }

        if (renderer) {
          renderer.time = mode === "solar" ? simTime : now / 1000;
          renderer.options.autoRotate = params.autoRotate && running;
          renderer.update(dtReal, rawDt);
          renderer.render();
          drawLabels();
          drawMinimap();
        }

        frameCounter += 1;
        if (!fpsWindowStart) fpsWindowStart = now;
        if (now - fpsWindowStart >= 500) {
          fps = frameCounter * 1000 / (now - fpsWindowStart);
          frameCounter = 0;
          fpsWindowStart = now;
          if (renderer) renderer.adaptQuality(fps);
        }
        if (now - lastUiUpdate > 100) {
          updateTelemetry();
          lastUiUpdate = now;
        }
        window.requestAnimationFrame(frame);
      }

      function loadBackground() {
        if (typeof NASA_STARFIELD === "undefined" || !NASA_STARFIELD) return;
        const image = new Image();
        image.onload = () => {
          if (!renderer || !appReady) return;
          try { renderer.setBackgroundImage(image); }
          catch (error) { console.warn("Background texture unavailable", error); }
        };
        image.src = NASA_STARFIELD;
      }

      function init() {
        ui.pauseBtn.innerHTML = '<svg class="pause-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zM11 4h3v12h-3z"/></svg>';
        bindUI();
        try {
          renderer = new window.SolarRenderer(ui.canvas, ui.labelCanvas);
          labelContext = ui.labelCanvas.getContext("2d");
          minimapContext = ui.minimapCanvas.getContext("2d");
        } catch (error) {
          console.error(error);
          showToast("无法初始化 WebGL：" + error.message);
          return;
        }
        solarBodies = P.createSolarSystem();
        universeBodies = P.createUniverse();
        rebaseEnergy();
        setMode("universe", false);
        syncOptions();
        appReady = true;
        loadBackground();
        if (window.ResizeObserver) {
          const observer = new ResizeObserver(() => renderer.resize());
          observer.observe(document.body);
        }
        window.requestAnimationFrame(frame);
      }

      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
      else init();
    })();
