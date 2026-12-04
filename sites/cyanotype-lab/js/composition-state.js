/* ============================================================
   Cyanotype Lab — 植物构图状态
   独立数据层：仅保存构图，不处理曝光、感光液或水洗。
   坐标 x / y 为纸张构图区的归一化坐标（0～1）。
   ============================================================ */

window.CyanotypeComposition = (function () {
  "use strict";

  var items = [];
  var selectedId = null;
  var nextId = 1;
  var listeners = [];

  var META = {
    fern: { label: "蕨类", ratio: 64 / 190, width: 0.20 },
    ginkgo: { label: "银杏叶", ratio: 100 / 86, width: 0.31 },
    clover: { label: "三叶草", ratio: 1, width: 0.27 },
    daisy: { label: "雏菊", ratio: 1, width: 0.29 },
    dandelion: { label: "蒲公英", ratio: 120 / 190, width: 0.30 },
    twig: { label: "细枝", ratio: 120 / 190, width: 0.19 }
  };

  function emit() {
    listeners.forEach(function (fn) { fn(getSnapshot()); });
  }

  function getSnapshot() {
    return items.map(function (item) {
      return {
        id: item.id,
        type: item.type,
        x: item.x,
        y: item.y,
        rotation: item.rotation,
        scale: item.scale,
        zIndex: item.zIndex
      };
    });
  }

  function subscribe(fn) {
    listeners.push(fn);
    fn(getSnapshot());
    return function () {
      listeners = listeners.filter(function (entry) { return entry !== fn; });
    };
  }

  function getItem(id) {
    return items.find(function (item) { return item.id === id; }) || null;
  }

  function getSelected() {
    return getItem(selectedId);
  }

  function select(id) {
    selectedId = id && getItem(id) ? id : null;
    emit();
  }

  function topZ() {
    return items.reduce(function (max, item) { return Math.max(max, item.zIndex); }, 0);
  }

  function add(type, x, y) {
    if (!META[type]) return null;
    var item = {
      id: "plant-" + nextId++,
      type: type,
      x: clamp(x, 0.12, 0.88),
      y: clamp(y, 0.12, 0.88),
      rotation: 0,
      scale: 1,
      zIndex: topZ() + 1
    };
    items.push(item);
    selectedId = item.id;
    emit();
    return getItem(item.id);
  }

  function update(id, patch) {
    var item = getItem(id);
    if (!item) return;
    Object.keys(patch).forEach(function (key) {
      if (["x", "y", "rotation", "scale", "zIndex"].indexOf(key) !== -1) item[key] = patch[key];
    });
    item.x = clamp(item.x, 0, 1);
    item.y = clamp(item.y, 0, 1);
    item.scale = clamp(item.scale, 0.35, 2.5);
    item.rotation = ((item.rotation % 360) + 360) % 360;
    emit();
  }

  function raise(id) {
    var item = getItem(id);
    if (!item) return;
    if (item.zIndex !== topZ()) {
      item.zIndex = topZ() + 1;
      emit();
    }
  }

  function remove(id) {
    items = items.filter(function (item) { return item.id !== id; });
    if (selectedId === id) selectedId = null;
    emit();
  }

  function clear() {
    items = [];
    selectedId = null;
    emit();
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  return {
    meta: META,
    subscribe: subscribe,
    getSnapshot: getSnapshot,
    getItem: getItem,
    getSelected: getSelected,
    select: select,
    add: add,
    update: update,
    raise: raise,
    remove: remove,
    clear: clear
  };
})();
