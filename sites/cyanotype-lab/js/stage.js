/* ============================================================
   Cyanotype Lab — 完整流程控制
   涂布 → 构图 → 曝光 → 显影 → 完成
   仅推进阶段与提示，构图数据始终由独立状态层保存。
   ============================================================ */

(function initStage() {
  "use strict";

  var stage = "coating";
  var coverageReady = false;
  var plantCount = 0;
  var exposureSeconds = 4;
  var timer = null;
  var exposureDone = false;
  var developReady = false;
  var finishCoating = document.querySelector('[data-role="finish-coating"]');
  var finishComposition = document.querySelector('[data-role="finish-composition"]');
  var finishDevelop = document.querySelector('[data-role="finish-develop"]');
  var restart = document.querySelector('[data-role="restart"]');
  var hint = document.querySelector(".sheet__hint");
  var timerTool = document.querySelector('[data-role="timer"]');
  var audioContext = null;
  var developTool = document.querySelector('[data-role="develop"]');
  var brushTool = document.querySelector('[data-role="brush"]');
  var inkBottle = document.querySelector('[data-role="ink"]');
  var specimens = document.querySelector(".specimens");
  var steps = document.querySelectorAll(".process__step");
  var plantSources = Array.from(document.querySelectorAll("[data-plant-source]"));

  hint.setAttribute("aria-live", "polite");

  function updatePlantLock() {
    var unlocked = stage === "composition";
    plantSources.forEach(function (source) {
      source.setAttribute("aria-disabled", String(!unlocked));
      source.tabIndex = unlocked ? 0 : -1;
    });
  }

  function setStage(next, stepIndex) {
    stage = next;
    document.body.dataset.stage = stage;
    steps.forEach(function (step, index) {
      step.classList.toggle("process__step--active", index === stepIndex);
    });
    updatePlantLock();
    updateHint();
  }

  function onlyVisible(button) {
    [finishCoating, finishComposition, finishDevelop, restart].forEach(function (item) {
      item.hidden = item !== button;
    });
  }

  function alignActionToCompleteStep() {
    var actions = document.querySelector(".instruction-bar .paper-actions");
    var bar = document.querySelector(".instruction-bar");
    var completeIcon = document.querySelector(".process__step:last-child .process__icon");
    if (!actions || !bar || !completeIcon) return;
    if (window.innerWidth <= 900) {
      actions.style.position = "";
      actions.style.right = "";
      actions.style.top = "";
      actions.style.transform = "";
      return;
    }
    var barRect = bar.getBoundingClientRect();
    var iconRect = completeIcon.getBoundingClientRect();
    actions.style.position = "absolute";
    actions.style.right = (barRect.right - iconRect.right) + "px";
    actions.style.top = "50%";
    actions.style.transform = "translateY(-50%)";
  }

  function updateGuidance() {
    brushTool.classList.toggle("is-next", stage === "coating" && !coverageReady && !window.CyanotypeCoating.isBrushSelected());
    inkBottle.classList.toggle("is-next", stage === "coating" && !coverageReady && window.CyanotypeCoating.isBrushSelected() && !window.CyanotypeCoating.hasInk());
    specimens.classList.toggle("is-next", stage === "composition" && plantCount === 0);
    timerTool.classList.toggle("is-next", stage === "exposure" && !timer && !exposureDone);
    developTool.classList.toggle("is-next", stage === "exposure" && exposureDone);
    finishCoating.classList.toggle("is-next", stage === "coating" && coverageReady);
    finishComposition.classList.toggle("is-next", stage === "composition" && plantCount > 0);
    finishDevelop.classList.toggle("is-next", stage === "develop" && developReady);
  }

  function updateHint() {
    if (stage === "coating") {
      hint.textContent = coverageReady
          ? "涂布完成 · 点击「完成涂布」，解锁植物标本。"
          : !window.CyanotypeCoating.isBrushSelected()
            ? "第一步 · 点击毛刷，准备蘸取感光墨水。"
            : !window.CyanotypeCoating.hasInk()
              ? "第二步 · 点击感光药剂，让毛刷蘸上墨水。"
              : window.CyanotypeCoating.isActive()
                ? "第四步 · 选择笔刷大小，并在画纸上开始涂抹。"
                : "第三步 · 选择笔刷大小，然后点击毛刷继续涂布。";
    } else if (stage === "composition") {
      hint.textContent = plantCount > 0
        ? "第二步 · 调整植物后，点击「完成构图」。"
        : "第二步 · 点击下方植物，放到画纸上进行构图。";
    } else if (stage === "exposure") {
      hint.textContent = timer
        ? "第三步 · 正在曝光，请等待计时结束。"
        : exposureDone
          ? "第四步 · 点击右侧喷壶，在画纸上喷洒显影。"
          : "第三步 · 点击右侧曝光计时器，开始曝光。";
    } else if (stage === "develop") {
      hint.textContent = developReady
        ? "第四步 · 显影覆盖已足够，点击「完成显影」。"
        : "第四步 · 按住喷壶在画纸上拖动，让画面逐渐变蓝。";
    } else {
      hint.textContent = "作品完成 · 你的植物蓝晒已经做好啦。";
    }
    hint.hidden = false;
    updateGuidance();
  }

  function updateCompositionButton(count) {
    plantCount = count;
    finishComposition.disabled = count < 1;
    updateHint();
  }

  function enterComposition() {
    window.CyanotypeCoating.setMode(false);
    onlyVisible(finishComposition);
    setStage("composition", 1);
    specimens.classList.add("is-unlocking");
    window.setTimeout(function () { specimens.classList.remove("is-unlocking"); }, 900);
    updateCompositionButton(window.CyanotypeComposition.getSnapshot().length);
  }

  function enterExposure() {
    onlyVisible(null);
    timerTool.setAttribute("aria-disabled", "false");
    setStage("exposure", 2);
  }

  function playTone(frequency, duration, delay) {
    try {
      if (!audioContext) {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        audioContext = new AudioCtx();
      }
      if (audioContext.state === "suspended") audioContext.resume();
      var oscillator = audioContext.createOscillator();
      var gain = audioContext.createGain();
      var start = audioContext.currentTime + (delay || 0);
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch (error) {
      // 浏览器不支持音频时仍保留完整倒计时流程。
    }
  }

  function playCompletionSound() {
    playTone(523.25, 0.9, 0);
    playTone(659.25, 1.0, 0.12);
    playTone(783.99, 1.2, 0.24);
    playTone(1046.5, 1.5, 0.42);
  }

  function startExposure() {
    if (stage !== "exposure" || timer) return;
    timer = exposureSeconds;
    timerTool.classList.add("is-running");
    timerTool.setAttribute("aria-disabled", "true");
    timerTool.setAttribute("aria-label", "正在曝光 · " + timer + " 秒");
    timerTool.style.setProperty("--exposure-seconds", exposureSeconds + "s");
    playTone(660, 0.12);
    updateHint();
    var tick = window.setInterval(function () {
      timer--;
      timerTool.setAttribute("aria-label", "正在曝光 · " + timer + " 秒");
      playTone(timer <= 3 ? 880 : 660, 0.1);
      if (timer <= 0) {
        window.clearInterval(tick);
        timer = null;
        exposureDone = true;
        timerTool.classList.remove("is-running");
        timerTool.classList.add("is-complete");
        timerTool.setAttribute("aria-label", "曝光完成");
        playTone(1046, 0.2);
        window.setTimeout(function () {
          developTool.classList.add("is-next", "is-ready");
          developTool.setAttribute("aria-label", "开始喷水显影");
          developTool.title = "点击喷壶开始显影";
          updateHint();
        }, 650);
      }
    }, 1000);
  }

  function startDevelop() {
    if (stage !== "exposure" || timer || !exposureDone || !developTool.classList.contains("is-ready")) return;
    developReady = false;
    finishDevelop.disabled = true;
    onlyVisible(finishDevelop);
    setStage("develop", 3);
    window.CyanotypeDevelop.start();
    developTool.classList.remove("is-next");
    developTool.classList.add("is-active");
    developTool.setAttribute("aria-label", "正在喷水显影");
  }

  function completeDevelop() {
    if (!window.CyanotypeDevelop.isReady()) return;
    document.body.classList.remove("is-developing");
    document.body.classList.add("is-finished");
    onlyVisible(restart);
    setStage("finished", 4);
    playCompletionSound();
    document.dispatchEvent(new CustomEvent("cyanotype:finished"));
  }

  function restartRound() {
    if (stage !== "finished") return;
    window.CyanotypeCoating.reset();
    window.CyanotypeDevelop.reset();
    window.CyanotypeComposition.clear();
    document.body.classList.remove("is-finished", "is-developing");
    specimens.classList.remove("is-unlocking");
    document.querySelector('[data-role="coating-done"]').hidden = true;
    timerTool.setAttribute("aria-label", "开始曝光计时");
    timerTool.classList.remove("is-running", "is-complete");
    developTool.classList.remove("is-next", "is-ready", "is-active");
    developTool.setAttribute("aria-label", "水洗显影");
    developTool.title = "水洗托盘";
    coverageReady = false;
    exposureDone = false;
    developReady = false;
    plantCount = 0;
    finishCoating.disabled = true;
    onlyVisible(finishCoating);
    setStage("coating", 0);
  }

  finishCoating.addEventListener("click", enterComposition);
  finishComposition.addEventListener("click", enterExposure);
  finishDevelop.addEventListener("click", completeDevelop);
  timerTool.addEventListener("click", startExposure);
  timerTool.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); startExposure(); }
  });
  developTool.addEventListener("click", startDevelop);
  developTool.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); startDevelop(); }
  });
  restart.addEventListener("click", restartRound);

  document.addEventListener("cyanotype:coverage", function (event) {
    if (stage === "coating") {
      var nextReady = event.detail.coverage >= 1;
      if (nextReady === coverageReady) return;
      coverageReady = nextReady;
      finishCoating.disabled = !coverageReady;
      updateHint();
    }
  });
  document.addEventListener("cyanotype:brush-mode", updateHint);
  document.addEventListener("cyanotype:brush-select", updateHint);
  document.addEventListener("cyanotype:ink-ready", updateHint);
  document.addEventListener("cyanotype:ink-rejected", function () {
    hint.textContent = "请先点击毛刷，再点击感光药剂蘸墨。";
  });
  document.addEventListener("cyanotype:develop-ready", function () {
    developReady = true;
    finishDevelop.disabled = false;
    updateHint();
  });
  window.CyanotypeComposition.subscribe(function (snapshot) {
    if (stage === "composition") updateCompositionButton(snapshot.length);
  });

  onlyVisible(finishCoating);
  updateHint();
  document.body.dataset.stage = stage;
  updatePlantLock();
  alignActionToCompleteStep();
  window.addEventListener("resize", alignActionToCompleteStep);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignActionToCompleteStep);
})();
