/* ============================================================
   Cyanotype Lab — 场景装配
   仅负责把 SVG 图形注入页面，不包含拖拽、曝光、水洗等交互。
   后续添加交互时，建议从以下 data-art 与 data-role 钩子入手。
   ============================================================ */

(function initScene() {
  "use strict";

  var svgNamespace = "http://www.w3.org/2000/svg";

  /**
   * 将 SVG 字符串转换成 SVGElement。
   * @param {string} markup
   * @returns {SVGElement}
   */
  var svgCounter = 0;

  function scopeSvgIds(svg) {
    var prefix = "art-" + (++svgCounter) + "-";
    svg.querySelectorAll("[id]").forEach(function (node) {
      node.id = prefix + node.id;
    });
    svg.querySelectorAll("*").forEach(function (node) {
      Array.from(node.attributes).forEach(function (attr) {
        if (attr.value.indexOf("url(#") !== -1) {
          node.setAttribute(attr.name, attr.value.replace(/url\(#([^)]+)\)/g, "url(#" + prefix + "$1)"));
        }
      });
    });
  }

  function parseSvg(markup) {
    var holder = document.createElement("div");
    holder.innerHTML = markup.trim();
    var svg = holder.querySelector("svg");
    svg.setAttribute("xmlns", svgNamespace);
    return svg;
  }

  /**
   * 注入一具图形。
   * 用法：HTML 中放 <span data-art="fern"></span>
   */
  function renderArt(name, container) {
    var markup = SVG_ASSETS[name];
    if (!markup || !container) return;

    var svg = parseSvg(markup);
    scopeSvgIds(svg);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.style.display = "block";
    svg.style.width = "100%";
    svg.style.height = "auto";
    container.replaceChildren(svg);
  }

  function renderAll() {
    document.querySelectorAll("[data-art]").forEach(function (el) {
      renderArt(el.getAttribute("data-art"), el);
    });
  }

  renderAll();

  // 供构图模块复用图形装配；每个实例的渐变 ID 自动隔离。
  window.CyanotypeArt = { render: renderArt, assets: SVG_ASSETS };
})();
