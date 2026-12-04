/* ============================================================
   Cyanotype Lab — 成品特写与作品记录
   将当前刷痕和植物合成为蓝晒图像，保存缩略图并显示结算弹层。
   ============================================================ */

(function initGallery() {
  "use strict";

  var modal = document.querySelector('[data-role="result-modal"]');
  var resultImage = document.querySelector('[data-role="result-image"]');
  var resultNumber = document.querySelector('[data-role="result-number"]');
  var gallery = document.querySelector('[data-role="gallery"]');
  var galleryItems = document.querySelector('[data-role="gallery-items"]');
  var works = [];
  var rendering = false;

  function loadSvg(svg) {
    return new Promise(function (resolve, reject) {
      var blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
      var url = URL.createObjectURL(blob);
      var image = new Image();
      image.onload = function () { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("SVG render failed")); };
      image.src = url;
    });
  }

  async function renderArtwork() {
    var paper = document.querySelector('[data-role="canvas"]');
    var coating = document.querySelector('[data-role="coating-layer"]');
    var width = paper.clientWidth;
    var height = paper.clientHeight;
    var output = document.createElement("canvas");
    var scale = 2;
    output.width = width * scale;
    output.height = height * scale;
    var ctx = output.getContext("2d");
    ctx.scale(scale, scale);

    var background = ctx.createRadialGradient(width * 0.4, height * 0.3, 0, width * 0.5, height * 0.5, width * 0.8);
    background.addColorStop(0, "#24538f");
    background.addColorStop(0.72, "#12356b");
    background.addColorStop(1, "#0b2249");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 0.12;
    ctx.drawImage(coating, 0, 0, width, height);
    ctx.globalAlpha = 1;

    var items = window.CyanotypeComposition.getSnapshot();
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var node = document.querySelector('.placed-plant[data-id="' + item.id + '"] svg');
      if (!node) continue;
      var image = await loadSvg(node);
      var plantWidth = parseFloat(node.parentElement.parentElement.style.width);
      var plantHeight = parseFloat(node.parentElement.parentElement.style.height);
      var buffer = document.createElement("canvas");
      buffer.width = Math.max(1, Math.round(plantWidth * scale));
      buffer.height = Math.max(1, Math.round(plantHeight * scale));
      var bctx = buffer.getContext("2d");
      bctx.drawImage(image, 0, 0, buffer.width, buffer.height);
      bctx.globalCompositeOperation = "source-in";
      bctx.fillStyle = "#f5efe2";
      bctx.fillRect(0, 0, buffer.width, buffer.height);
      ctx.save();
      ctx.translate(item.x * width, item.y * height);
      ctx.rotate(item.rotation * Math.PI / 180);
      ctx.globalAlpha = 0.88;
      ctx.drawImage(buffer, -plantWidth / 2, -plantHeight / 2, plantWidth, plantHeight);
      ctx.restore();
    }
    return output.toDataURL("image/png");
  }

  async function showResult() {
    if (rendering) return;
    rendering = true;
    try {
      var dataUrl = await renderArtwork();
      works.push(dataUrl);
      resultImage.src = dataUrl;
      resultNumber.textContent = String(works.length).padStart(2, "0");
      modal.hidden = false;
      document.body.classList.add("has-result");
      gallery.hidden = false;
      document.body.classList.add("has-history");
      var figure = document.createElement("figure");
      figure.className = "work-gallery__item";
      var image = document.createElement("img");
      image.src = dataUrl;
      image.alt = "第 " + works.length + " 幅植物蓝晒作品";
      var caption = document.createElement("figcaption");
      caption.textContent = "No. " + String(works.length).padStart(2, "0");
      figure.appendChild(image);
      figure.appendChild(caption);
      galleryItems.appendChild(figure);
      modal.querySelector('[data-role="result-restart"]').focus();
    } finally {
      rendering = false;
    }
  }

  function closeAndRestart() {
    modal.hidden = true;
    document.body.classList.remove("has-result");
    document.querySelector('[data-role="restart"]').click();
  }

  modal.querySelector('[data-role="result-restart"]').addEventListener("click", closeAndRestart);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modal.hidden) closeAndRestart();
  });
  document.addEventListener("cyanotype:finished", showResult);
})();
