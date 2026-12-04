/* ============================================================
   Cyanotype Lab — 植物自由构图交互
   仅实现：拖放、移动、旋转、缩放、叠放、删除、清空。
   鼠标与触屏统一使用 Pointer Events；不包含曝光与水洗逻辑。
   ============================================================ */

(function initComposition() {
  "use strict";

  var state = window.CyanotypeComposition;
  var canvas = document.querySelector('[data-role="canvas"]');
  var layer = document.querySelector('[data-role="plant-layer"]');
  var selection = document.querySelector('[data-role="selection"]');
  var count = document.querySelector('[data-role="plant-count"]');
  var clearButton = document.querySelector('[data-role="clear"]');
  var rotateHandle = document.querySelector('[data-role="rotate"]');
  var scaleHandle = document.querySelector('[data-role="scale"]');
  var deleteHandle = document.querySelector('[data-role="delete"]');
  if (!canvas || !layer || !state) return;

  var nodes = new Map();
  var gesture = null;
  var ghost = null;
  var cloneCounter = 0;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function makePlantNode(item) {
    var node = document.createElement("div");
    node.className = "placed-plant";
    node.dataset.id = item.id;
    node.setAttribute("role", "img");
    node.setAttribute("aria-label", state.meta[item.type].label);
    var art = document.createElement("div");
    art.className = "placed-plant__art";
    window.CyanotypeArt.render(item.type, art);
    node.appendChild(art);
    layer.appendChild(node);
    nodes.set(item.id, node);
    return node;
  }

  function render(snapshot) {
    var alive = new Set();
    snapshot.forEach(function (item) {
      alive.add(item.id);
      var node = nodes.get(item.id) || makePlantNode(item);
      var meta = state.meta[item.type];
      var baseWidth = canvas.clientWidth * meta.width * item.scale;
      var baseHeight = baseWidth / meta.ratio;
      node.style.width = baseWidth + "px";
      node.style.height = baseHeight + "px";
      node.style.left = (item.x * canvas.clientWidth - baseWidth / 2) + "px";
      node.style.top = (item.y * canvas.clientHeight - baseHeight / 2) + "px";
      node.style.transform = "rotate(" + item.rotation + "deg)";
      node.style.zIndex = String(item.zIndex);
      node.classList.toggle("is-dragging", !!(gesture && gesture.id === item.id));
      node.classList.toggle("is-selected", state.getSelected() && state.getSelected().id === item.id);
    });
    nodes.forEach(function (node, id) {
      if (!alive.has(id)) { node.remove(); nodes.delete(id); }
    });
    count.textContent = "纸上植物 · " + snapshot.length;
    clearButton.disabled = snapshot.length === 0;
    updateSelection();
  }

  function updateSelection() {
    var item = state.getSelected();
    if (!item) { selection.hidden = true; return; }
    var node = nodes.get(item.id);
    var width = parseFloat(node.style.width);
    var height = parseFloat(node.style.height);
    selection.hidden = false;
    selection.style.width = width + "px";
    selection.style.height = height + "px";
    selection.style.left = (item.x * canvas.clientWidth - width / 2) + "px";
    selection.style.top = (item.y * canvas.clientHeight - height / 2) + "px";
    selection.style.transform = "rotate(" + item.rotation + "deg)";
  }

  function localPoint(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function overCanvas(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }

  function pointInCanvas(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }

  function beginGesture(event, id, mode) {
    var item = state.getItem(id);
    if (!item) return;
    event.preventDefault();
    event.stopPropagation();
    state.select(id);
    if (mode === "move") state.raise(id);
    var rect = canvas.getBoundingClientRect();
    var node = nodes.get(id);
    var cx = rect.left + item.x * rect.width;
    var cy = rect.top + item.y * rect.height;
    gesture = {
      id: id, mode: mode, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      startItemX: item.x, startItemY: item.y,
      startRotation: item.rotation, startScale: item.scale,
      canvasRect: rect,
      centerX: cx, centerY: cy,
      startAngle: Math.atan2(event.clientY - cy, event.clientX - cx) * 180 / Math.PI,
      startDistance: Math.hypot(event.clientX - cx, event.clientY - cy),
      moved: false
    };
    (mode === "move" ? node : event.currentTarget).setPointerCapture(event.pointerId);
    render(state.getSnapshot());
  }

  function onMove(event) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    var dx = event.clientX - gesture.startX;
    var dy = event.clientY - gesture.startY;
    if (Math.abs(dx) + Math.abs(dy) > 2) gesture.moved = true;
    if (gesture.mode === "move") {
      state.update(gesture.id, {
        x: gesture.startItemX + dx / gesture.canvasRect.width,
        y: gesture.startItemY + dy / gesture.canvasRect.height
      });
    } else if (gesture.mode === "rotate") {
      var angle = Math.atan2(event.clientY - gesture.centerY, event.clientX - gesture.centerX) * 180 / Math.PI;
      state.update(gesture.id, { rotation: gesture.startRotation + angle - gesture.startAngle });
    } else if (gesture.mode === "scale") {
      var distance = Math.hypot(event.clientX - gesture.centerX, event.clientY - gesture.centerY);
      state.update(gesture.id, { scale: gesture.startScale * distance / Math.max(20, gesture.startDistance) });
    }
  }

  function endGesture(event) {
    if (!gesture || gesture.mode === "new" || (event.pointerId !== undefined && event.pointerId !== gesture.pointerId)) return;
    var current = gesture;
    gesture = null;
    render(state.getSnapshot());
    if (current.mode === "move" && !current.moved) state.select(current.id);
  }

  /* ---------- 从标本区拖入 ---------- */
  function onSourceDown(event) {
    if (document.body.dataset.stage !== "composition") return;
    if (event.button !== 0 && event.pointerType === "mouse") return;
    var source = event.currentTarget;
    var type = source.dataset.plantSource;
    var sourceRect = source.querySelector(".item__art").getBoundingClientRect();
    gesture = {
      mode: "new", pointerId: event.pointerId, type: type,
      startX: event.clientX, startY: event.clientY,
      offsetX: (event.clientX - sourceRect.left) / sourceRect.width,
      offsetY: (event.clientY - sourceRect.top) / sourceRect.height,
      sourceSize: { width: sourceRect.width, height: sourceRect.height },
      moved: false
    };
    source.setPointerCapture(event.pointerId);
  }

  function onSourceMove(event) {
    if (!gesture || gesture.mode !== "new" || event.pointerId !== gesture.pointerId) return;
    if (!gesture.moved && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 5) return;
    gesture.moved = true;
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.className = "drag-ghost";
      var art = document.createElement("div");
      window.CyanotypeArt.render(gesture.type, art);
      ghost.appendChild(art);
      document.body.appendChild(ghost);
    }
    var meta = state.meta[gesture.type];
    var width = canvas.clientWidth * meta.width;
    var height = width / meta.ratio;
    ghost.style.width = width + "px";
    ghost.style.height = height + "px";
    ghost.style.left = (event.clientX - width * gesture.offsetX) + "px";
    ghost.style.top = (event.clientY - height * gesture.offsetY) + "px";
    ghost.classList.toggle("is-over-paper", overCanvas(event.clientX, event.clientY));
  }

  function onSourceUp(event) {
    if (document.body.dataset.stage !== "composition") return;
    if (!gesture || gesture.mode !== "new" || event.pointerId !== gesture.pointerId) return;
    var current = gesture;
    gesture = null;
    if (ghost) { ghost.remove(); ghost = null; }
    if (overCanvas(event.clientX, event.clientY)) {
      var p = localPoint(event.clientX, event.clientY);
      state.add(current.type, p.x / canvas.clientWidth, p.y / canvas.clientHeight);
    } else if (!current.moved) {
      state.add(current.type, 0.5, 0.5);
    }
  }

  /* ---------- 触屏双指旋转 / 缩放 ---------- */
  var touches = new Map();
  var pinch = null;

  layer.addEventListener("pointerdown", function (event) {
    if (event.pointerType !== "touch") return;
    var node = event.target.closest(".placed-plant");
    if (!node) return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2) {
      if (gesture) endGesture({ pointerId: gesture.pointerId });
      var ids = Array.from(touches.keys());
      var item = state.getSelected();
      if (!item) return;
      var points = ids.map(function (id) { return touches.get(id); });
      pinch = {
        id: item.id, pointers: ids,
        startScale: item.scale, startRotation: item.rotation,
        startDistance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
        startAngle: Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x) * 180 / Math.PI
      };
    } else {
      beginGesture(event, node.dataset.id, "move");
    }
  }, true);

  window.addEventListener("pointermove", function (event) {
    if (event.pointerType === "touch" && touches.has(event.pointerId)) {
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch && pinch.pointers.indexOf(event.pointerId) !== -1) {
        var a = touches.get(pinch.pointers[0]);
        var b = touches.get(pinch.pointers[1]);
        state.update(pinch.id, {
          scale: pinch.startScale * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.startDistance),
          rotation: pinch.startRotation + Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI - pinch.startAngle
        });
      }
    }
    onMove(event);
    onSourceMove(event);
  }, { passive: false });

  window.addEventListener("pointerup", function (event) {
    touches.delete(event.pointerId);
    if (pinch && pinch.pointers.indexOf(event.pointerId) !== -1) { pinch = null; gesture = null; render(state.getSnapshot()); }
    endGesture(event);
    onSourceUp(event);
  });
  window.addEventListener("pointercancel", function (event) {
    touches.delete(event.pointerId);
    pinch = null;
    endGesture(event);
    if (gesture && gesture.mode === "new") { gesture = null; if (ghost) ghost.remove(); ghost = null; }
  });

  layer.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "touch") return;
    var node = event.target.closest(".placed-plant");
    if (node) beginGesture(event, node.dataset.id, "move");
    else state.select(null);
  });

  rotateHandle.addEventListener("pointerdown", function (e) { beginGesture(e, state.getSelected().id, "rotate"); });
  scaleHandle.addEventListener("pointerdown", function (e) { beginGesture(e, state.getSelected().id, "scale"); });
  deleteHandle.addEventListener("click", function () { if (state.getSelected()) state.remove(state.getSelected().id); });
  clearButton.addEventListener("click", state.clear);

  document.querySelectorAll("[data-plant-source]").forEach(function (source) {
    source.addEventListener("pointerdown", onSourceDown);
    source.addEventListener("keydown", function (event) {
      if (document.body.dataset.stage !== "composition") return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        state.add(source.dataset.plantSource, 0.5, 0.5);
      }
    });
  });

  canvas.addEventListener("pointerdown", function (event) {
    if (event.target === canvas) state.select(null);
  });

  document.addEventListener("keydown", function (event) {
    var item = state.getSelected();
    if (!item) return;
    if (event.key === "Escape") state.select(null);
    if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); state.remove(item.id); }
    var step = event.shiftKey ? 0.03 : 0.008;
    if (event.key === "ArrowLeft") { event.preventDefault(); state.update(item.id, { x: item.x - step }); }
    if (event.key === "ArrowRight") { event.preventDefault(); state.update(item.id, { x: item.x + step }); }
    if (event.key === "ArrowUp") { event.preventDefault(); state.update(item.id, { y: item.y - step }); }
    if (event.key === "ArrowDown") { event.preventDefault(); state.update(item.id, { y: item.y + step }); }
  });

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { render(state.getSnapshot()); }, 80);
  });

  state.subscribe(render);
})();
