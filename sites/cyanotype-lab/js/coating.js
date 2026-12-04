/* ============================================================
   Cyanotype Lab — 感光液涂抹
   仅处理毛刷模式与纸面刷痕；不改变植物构图数据。
   涂布层使用 Canvas 叠加，超出纸张的笔触由边界裁切。
   ============================================================ */

(function initCoating() {
  "use strict";

  var paper = document.querySelector('[data-role="canvas"]');
  var layer = document.querySelector('[data-role="coating-layer"]');
  var brush = document.querySelector('[data-role="brush"]');
  var inkBottle = document.querySelector('[data-role="ink"]');
  if (!paper || !layer || !brush) return;

  var ctx = layer.getContext("2d");
  var active = false;
  var brushSelected = false;
  var inked = false;
  var drawing = false;
  var pointerId = null;
  var lastPoint = null;
  var lastWidth = 0;
  var brushSizeScales = [0.55, 1, 1.65];
  var brushSizeIndex = 1;
  var brushSizeButtons = Array.from(document.querySelectorAll("[data-brush-size]"));

  function setBrushSize(index) {
    brushSizeIndex = Math.max(0, Math.min(brushSizeScales.length - 1, index));
    brushSizeButtons.forEach(function (button, buttonIndex) {
      var selected = buttonIndex === brushSizeIndex;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  brushSizeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setBrushSize(Number(button.dataset.brushSize));
    });
  });

  // 固定归一化覆盖网格：与屏幕分辨率无关，重复笔触不会重复计数。
  var COVERAGE_COLS = 120;
  var COVERAGE_ROWS = 170;
  var coveredCells = new Uint8Array(COVERAGE_COLS * COVERAGE_ROWS);
  var coveredCount = 0;
  var progressFrame = 0;
  var progressLabel = document.querySelector('[data-role="coating-label"]');
  var progressFill = document.querySelector('[data-role="coating-fill"]');
  var progressTrack = document.querySelector('[data-role="coating-track"]');
  var progressDone = document.querySelector('[data-role="coating-done"]');

  function getCoverage() {
    return coveredCount / coveredCells.length;
  }

  function updateProgress() {
    var coverage = getCoverage();
    var percent = Math.min(100, Math.floor(coverage * 100));
    progressLabel.textContent = "涂布进度 " + percent + "%";
    progressFill.style.transform = "scaleX(" + coverage + ")";
    progressTrack.setAttribute("aria-valuenow", String(percent));
    progressDone.hidden = coverage < 1;
    document.dispatchEvent(new CustomEvent("cyanotype:coverage", {
      detail: { coverage: coverage }
    }));
  }

  function scheduleProgressUpdate() {
    if (progressFrame) return;
    progressFrame = window.requestAnimationFrame(function () {
      progressFrame = 0;
      updateProgress();
    });
  }

  // 以刷痕可见椭圆的范围标记覆盖；边界外的网格直接忽略。
  function markCoverage(point, radius) {
    var paperWidth = paper.clientWidth;
    var paperHeight = paper.clientHeight;
    var radiusY = radius * 0.82;
    var minCol = Math.max(0, Math.floor((point.x - radius) / paperWidth * COVERAGE_COLS));
    var maxCol = Math.min(COVERAGE_COLS - 1, Math.ceil((point.x + radius) / paperWidth * COVERAGE_COLS));
    var minRow = Math.max(0, Math.floor((point.y - radiusY) / paperHeight * COVERAGE_ROWS));
    var maxRow = Math.min(COVERAGE_ROWS - 1, Math.ceil((point.y + radiusY) / paperHeight * COVERAGE_ROWS));
    for (var row = minRow; row <= maxRow; row++) {
      for (var col = minCol; col <= maxCol; col++) {
        var cellX = (col + 0.5) / COVERAGE_COLS * paperWidth;
        var cellY = (row + 0.5) / COVERAGE_ROWS * paperHeight;
        var dx = (cellX - point.x) / radius;
        var dy = (cellY - point.y) / radiusY;
        if (dx * dx + dy * dy <= 1) {
          var index = row * COVERAGE_COLS + col;
          if (!coveredCells[index]) {
            coveredCells[index] = 1;
            coveredCount++;
          }
        }
      }
    }
  }

  function resize() {
    // 保留已有刷痕：先归一化暂存，再按新尺寸重绘。
    var previous = null;
    if (layer.width && layer.height) {
      previous = document.createElement("canvas");
      previous.width = layer.width;
      previous.height = layer.height;
      previous.getContext("2d").drawImage(layer, 0, 0);
    }
    var rect = paper.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    layer.width = Math.round(rect.width * dpr);
    layer.height = Math.round(rect.height * dpr);
    layer.style.width = rect.width + "px";
    layer.style.height = rect.height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (previous) ctx.drawImage(previous, 0, 0, rect.width, rect.height);
  }

  function brushRadius() {
    return Math.max(12, Math.min(paper.clientWidth, paper.clientHeight) * 0.075) * brushSizeScales[brushSizeIndex];
  }

  function pointFromEvent(event) {
    var rect = paper.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, event.clientY - rect.top))
    };
  }

  // 柔软椭圆笔触：中心略实、边缘透明，模拟含药毛刷。
  function stamp(point, width, alpha) {
    var radius = brushRadius() * width;
    markCoverage(point, radius);
    scheduleProgressUpdate();
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.scale(1, 0.82);
    var gradient = ctx.createRadialGradient(0, 0, radius * 0.12, 0, 0, radius);
    gradient.addColorStop(0, "rgba(18, 53, 107, " + alpha + ")");
    gradient.addColorStop(0.62, "rgba(18, 53, 107, " + alpha * 0.68 + ")");
    gradient.addColorStop(0.86, "rgba(29, 82, 151, " + alpha * 0.24 + ")");
    gradient.addColorStop(1, "rgba(29, 82, 151, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function strokeTo(point) {
    if (!lastPoint) { stamp(point, 1, 0.16); return; }
    var distance = Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y);
    var spacing = Math.max(2, brushRadius() * 0.22);
    var steps = Math.min(40, Math.max(1, Math.ceil(distance / spacing)));
    for (var i = 1; i <= steps; i++) {
      var t = i / steps;
      stamp({
        x: lastPoint.x + (point.x - lastPoint.x) * t,
        y: lastPoint.y + (point.y - lastPoint.y) * t
      }, 1, 0.065);
    }
  }

  function setMode(next) {
    if (next && !inked) return;
    active = next;
    drawing = false;
    pointerId = null;
    lastPoint = null;
    document.body.classList.toggle("is-coating", active);
    brush.classList.toggle("is-active", active);
    brush.setAttribute("aria-pressed", String(active));
    brush.title = active ? "再次点击毛刷暂停涂布" : "点击毛刷继续涂布";
    brush.setAttribute("aria-label", active ? "涂布中 · 点击暂停" : "继续涂布");
    document.dispatchEvent(new CustomEvent("cyanotype:brush-mode", {
      detail: { active: active }
    }));
  }

  function selectBrush() {
    if (document.body.dataset.stage !== "coating") return;
    if (!brushSelected) {
      brushSelected = true;
      brush.classList.add("is-selected");
      brush.title = "请点击感光药剂为毛刷蘸墨";
      brush.setAttribute("aria-label", "毛刷已选中 · 请点击感光药剂蘸墨");
      document.dispatchEvent(new CustomEvent("cyanotype:brush-select"));
      return;
    }
    if (inked) setMode(!active);
  }

  function dipBrush() {
    if (document.body.dataset.stage !== "coating") return;
    if (!brushSelected) {
      document.dispatchEvent(new CustomEvent("cyanotype:ink-rejected"));
      return;
    }
    if (inked) { setMode(true); return; }
    inked = true;
    brush.classList.add("has-ink");
    inkBottle.classList.add("is-dipping");
    window.setTimeout(function () { inkBottle.classList.remove("is-dipping"); }, 520);
    setMode(true);
    document.dispatchEvent(new CustomEvent("cyanotype:ink-ready"));
  }

  brush.addEventListener("click", selectBrush);
  brush.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectBrush();
    }
  });
  if (inkBottle) {
    inkBottle.addEventListener("click", dipBrush);
    inkBottle.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        dipBrush();
      }
    });
  }

  // 捕获阶段拦截：涂布模式下植物与控制点不再接收指针操作。
  paper.addEventListener("pointerdown", function (event) {
    if (!active || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    drawing = true;
    pointerId = event.pointerId;
    lastPoint = pointFromEvent(event);
    paper.setPointerCapture(pointerId);
    strokeTo(lastPoint);
  }, true);

  paper.addEventListener("pointermove", function (event) {
    if (!active || !drawing || event.pointerId !== pointerId) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var events = event.getCoalescedEvents ? event.getCoalescedEvents() : [event];
    (events.length ? events : [event]).forEach(function (entry) {
      lastPoint = pointFromEvent(entry);
      strokeTo(lastPoint);
    });
  }, true);

  function finish(event) {
    if (!drawing || (event.pointerId !== undefined && event.pointerId !== pointerId)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    drawing = false;
    if (paper.hasPointerCapture(pointerId)) paper.releasePointerCapture(pointerId);
    pointerId = null;
    lastPoint = null;
    if (progressFrame) {
      window.cancelAnimationFrame(progressFrame);
      progressFrame = 0;
    }
    updateProgress();
  }

  paper.addEventListener("pointerup", finish, true);
  paper.addEventListener("pointercancel", finish, true);
  window.addEventListener("resize", resize);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && active) setMode(false);
  });

  resize();
  function reset() {
    if (progressFrame) {
      window.cancelAnimationFrame(progressFrame);
      progressFrame = 0;
    }
    active = false;
    brushSelected = false;
    inked = false;
    brush.classList.remove("is-selected", "has-ink", "is-active");
    document.body.classList.remove("is-coating");
    coveredCells.fill(0);
    coveredCount = 0;
    ctx.clearRect(0, 0, paper.clientWidth, paper.clientHeight);
    progressLabel.textContent = "涂布进度 0%";
    progressFill.style.transform = "scaleX(0)";
    progressTrack.setAttribute("aria-valuenow", "0");
    progressDone.hidden = true;
    document.dispatchEvent(new CustomEvent("cyanotype:coverage", {
      detail: { coverage: 0 }
    }));
  }

  window.CyanotypeCoating = {
    isActive: function () { return active; },
    isBrushSelected: function () { return brushSelected; },
    hasInk: function () { return inked; },
    setMode: setMode,
    setBrushSize: setBrushSize,
    getBrushSize: function () { return brushSizeIndex; },
    getCoverage: getCoverage,
    reset: reset
  };
})();
