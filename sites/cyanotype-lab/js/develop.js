/* ============================================================
   Cyanotype Lab — 喷壶显影
   曝光完成后，玩家在纸面喷洒清水；覆盖区域逐渐变蓝。
   ============================================================ */

(function initDevelop() {
  "use strict";

  var paper = document.querySelector('[data-role="canvas"]');
  var layer = document.querySelector('[data-role="develop-layer"]');
  if (!paper || !layer) return;

  var ctx = layer.getContext("2d");
  var active = false;
  var drawing = false;
  var pointerId = null;
  var lastPoint = null;
  var ready = false;
  var COVERAGE_COLS = 120;
  var COVERAGE_ROWS = 170;
  var READY_COVERAGE = 0.58;
  var coveredCells = new Uint8Array(COVERAGE_COLS * COVERAGE_ROWS);
  var coveredCount = 0;

  function getCoverage() {
    return coveredCount / coveredCells.length;
  }

  function sprayRadius() {
    return Math.max(38, Math.min(paper.clientWidth, paper.clientHeight) * 0.18);
  }

  function resize() {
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

  function markCoverage(point, radius) {
    var width = paper.clientWidth;
    var height = paper.clientHeight;
    var minCol = Math.max(0, Math.floor((point.x - radius) / width * COVERAGE_COLS));
    var maxCol = Math.min(COVERAGE_COLS - 1, Math.ceil((point.x + radius) / width * COVERAGE_COLS));
    var minRow = Math.max(0, Math.floor((point.y - radius) / height * COVERAGE_ROWS));
    var maxRow = Math.min(COVERAGE_ROWS - 1, Math.ceil((point.y + radius) / height * COVERAGE_ROWS));
    for (var row = minRow; row <= maxRow; row++) {
      for (var col = minCol; col <= maxCol; col++) {
        var cellX = (col + 0.5) / COVERAGE_COLS * width;
        var cellY = (row + 0.5) / COVERAGE_ROWS * height;
        var dx = (cellX - point.x) / radius;
        var dy = (cellY - point.y) / radius;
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

  function updateProgress() {
    var coverage = getCoverage();
    var wasReady = ready;
    ready = coverage >= READY_COVERAGE;
    document.dispatchEvent(new CustomEvent("cyanotype:develop", {
      detail: { coverage: coverage, ready: ready }
    }));
    if (ready && !wasReady) {
      document.dispatchEvent(new CustomEvent("cyanotype:develop-ready"));
    }
  }

  function pointFromEvent(event) {
    var rect = paper.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, event.clientY - rect.top))
    };
  }

  function stamp(point) {
    var radius = sprayRadius();
    markCoverage(point, radius);
    updateProgress();
    ctx.save();
    ctx.translate(point.x, point.y);
    var gradient = ctx.createRadialGradient(0, 0, radius * 0.08, 0, 0, radius);
    gradient.addColorStop(0, "rgba(29, 82, 151, 0.32)");
    gradient.addColorStop(0.58, "rgba(24, 70, 135, 0.25)");
    gradient.addColorStop(0.84, "rgba(18, 53, 107, 0.14)");
    gradient.addColorStop(1, "rgba(18, 53, 107, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function strokeTo(point) {
    if (!lastPoint) { stamp(point); return; }
    var distance = Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y);
    var spacing = Math.max(4, sprayRadius() * 0.22);
    var steps = Math.max(1, Math.ceil(distance / spacing));
    for (var i = 1; i <= steps; i++) {
      var t = i / steps;
      stamp({ x: lastPoint.x + (point.x - lastPoint.x) * t, y: lastPoint.y + (point.y - lastPoint.y) * t });
    }
  }

  function start() {
    active = true;
    resize();
    document.body.classList.add("is-developing");
  }

  function finish(event) {
    if (!drawing || (event.pointerId !== undefined && event.pointerId !== pointerId)) return;
    event.preventDefault();
    drawing = false;
    if (paper.hasPointerCapture(pointerId)) paper.releasePointerCapture(pointerId);
    pointerId = null;
    lastPoint = null;
  }

  paper.addEventListener("pointerdown", function (event) {
    if (!active || document.body.dataset.stage !== "develop") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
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

  paper.addEventListener("pointerup", finish, true);
  paper.addEventListener("pointercancel", finish, true);
  window.addEventListener("resize", resize);

  function reset() {
    active = false;
    drawing = false;
    pointerId = null;
    lastPoint = null;
    ready = false;
    coveredCells.fill(0);
    coveredCount = 0;
    ctx.clearRect(0, 0, paper.clientWidth, paper.clientHeight);
    document.body.classList.remove("is-developing");
  }

  resize();
  window.CyanotypeDevelop = {
    start: start,
    reset: reset,
    isReady: function () { return ready; },
    getCoverage: getCoverage
  };
})();
