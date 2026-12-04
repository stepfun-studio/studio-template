"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("E:/wk的缓存/spaces/2026_11_28_12-59-04/.tools/node_modules/playwright");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "tests");
const BASE = process.env.BASE_URL || "http://127.0.0.1:4173";
const results = { checks: [], errors: [], metrics: {}, files: [] };

function check(name, condition, detail = "") {
  results.checks.push({ name, pass: Boolean(condition), detail });
  if (!condition) throw new Error(`验收失败：${name} ${detail}`);
}

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const localParams = {
  warmFilm: { warmth: 62, grain: 28, fade: 35 },
  coldCinema: { temperature: 65, contrast: 58, grain: 20 },
  handheldPixel: { pixelSize: 8, palette: 16, dither: 18 },
  vhsTape: { distortion: 45, scanline: 55, noise: 30 },
  duotoneSilhouette: { threshold: 128, contrast: 55, inkColor: "#20263a", paperColor: "#f0d9b5" },
  lowPolygon: { density: 18, saturation: 125, jitter: 55 },
  monochromeManga: { inkThreshold: 146, edgeStrength: 78, screentone: 68, contrast: 72 },
  metalRelief: { lightAngle: 135, depth: 55, tint: "#b7c3cc" },
  cel: { strength: 72, detail: 88 },
  watercolor: { strength: 68, detail: 86 },
  papercut: { strength: 70, detail: 85, darkColor: "#5b3a2e", midColor: "#c96f4a", lightColor: "#f1d8a6" },
  clay: { strength: 74, detail: 88 }
};

async function evaluateEffects(page, src) {
  return page.evaluate(async ({ src, params }) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const source = document.createElement("canvas");
    source.width = image.naturalWidth; source.height = image.naturalHeight;
    source.getContext("2d").drawImage(image, 0, 0);
    const ids = Object.keys(params);
    const outputs = {};
    for (const id of ids) outputs[id] = window.StyleEffects.apply(source, id, params[id]);
    const signature = (canvas) => {
      const small = document.createElement("canvas"); small.width = 32; small.height = 32;
      const ctx = small.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(canvas, 0, 0, 32, 32);
      const d = ctx.getImageData(0, 0, 32, 32).data;
      const values = [];
      for (let i = 0; i < d.length; i += 4) values.push((d[i] + d[i + 1] + d[i + 2]) / 3);
      return values;
    };
    const distance = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
    const signatures = Object.fromEntries(ids.map((id) => [id, signature(outputs[id])]));
    const pairs = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push({ a: ids[i], b: ids[j], distance: distance(signatures[ids[i]], signatures[ids[j]]) });
    const variants = {
      warmFilm: [params.warmFilm, { ...params.warmFilm, grain: 100 }],
      coldCinema: [params.coldCinema, { ...params.coldCinema, temperature: 100 }],
      handheldPixel: [params.handheldPixel, { ...params.handheldPixel, pixelSize: 20 }],
      vhsTape: [params.vhsTape, { ...params.vhsTape, scanline: 100 }],
      duotoneSilhouette: [params.duotoneSilhouette, { ...params.duotoneSilhouette, threshold: 200 }],
      lowPolygon: [params.lowPolygon, { ...params.lowPolygon, density: 40 }],
      monochromeManga: [params.monochromeManga, { ...params.monochromeManga, edgeStrength: 100 }],
      metalRelief: [params.metalRelief, { ...params.metalRelief, lightAngle: 315 }],
      cel: [params.cel, { ...params.cel, strength: 100 }],
      watercolor: [params.watercolor, { ...params.watercolor, strength: 100 }],
      papercut: [params.papercut, { ...params.papercut, midColor: "#3457c8", lightColor: "#dce777" }],
      clay: [params.clay, { ...params.clay, strength: 100 }]
    };
    const parameterDeltas = {};
    for (const [id, pair] of Object.entries(variants)) {
      const a = window.StyleEffects.apply(source, id, pair[0]);
      const b = window.StyleEffects.apply(source, id, pair[1]);
      parameterDeltas[id] = distance(signature(a), signature(b));
    }
    const dimensions = Object.fromEntries(ids.map((id) => [id, { width: outputs[id].width, height: outputs[id].height }]));
    const contact = document.createElement("canvas");
    const landscape = source.width > source.height;
    const tw = landscape ? 320 : 240, th = landscape ? 214 : 300, labelH = 34;
    contact.width = tw * 4; contact.height = (th + labelH) * 3;
    const cctx = contact.getContext("2d");
    cctx.fillStyle = "#f3efe6"; cctx.fillRect(0, 0, contact.width, contact.height);
    ids.forEach((id, index) => {
      const x = (index % 4) * tw, y = Math.floor(index / 4) * (th + labelH);
      cctx.drawImage(outputs[id], x, y, tw, th);
      cctx.fillStyle = "#24211c"; cctx.font = "16px sans-serif"; cctx.fillText(id, x + 10, y + th + 23);
    });
    return { width: source.width, height: source.height, pairs, parameterDeltas, dimensions, contact: contact.toDataURL("image/png") };
  }, { src, params: localParams });
}

(async () => {
  fs.mkdirSync(path.join(OUT, "downloads"), { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await context.newPage();
  page.on("console", (msg) => { if (msg.type() === "error") results.errors.push(`console: ${msg.text()}`); });
  page.on("pageerror", (error) => results.errors.push(`pageerror: ${error.message}`));

  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const meta = document.querySelector("#sourceMeta").textContent;
    const canvases = [...document.querySelectorAll(".result-canvas")].filter((c) => !c.hidden);
    return meta.includes("×") && !meta.includes("正在") && canvases.length === 4 && canvases.every((c) => c.width > 0);
  });
  check("默认打开人像并渲染四宫格", await page.locator(".result-card").count() === 4);
  check("默认已选 4/4", (await page.locator("#selectedCount").textContent()) === "4");
  const uniqueDefault = await page.evaluate(() => new Set([...document.querySelectorAll(".result-canvas")].map((c) => c.toDataURL())).size);
  check("四宫格结果互不相同", uniqueDefault === 4, `unique=${uniqueDefault}`);
  await page.screenshot({ path: path.join(OUT, "desktop-portrait.png"), fullPage: true });
  results.files.push("tests/desktop-portrait.png");

  const beforeParam = await page.locator(".result-canvas").first().evaluate((c) => c.toDataURL());
  await page.locator(".result-open").first().click();
  await page.waitForSelector("#lightbox[open]");
  check("大图标题正确", (await page.locator("#lightboxTitle").textContent()) === "暖调胶片");
  await page.locator("#param-grain").evaluate((input) => { input.value = "100"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.waitForTimeout(350);
  const afterParam = await page.locator(".result-canvas").first().evaluate((c) => c.toDataURL());
  check("界面调参即时生效", beforeParam !== afterParam);
  await page.locator("#compareRange").evaluate((input) => { input.value = "35"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  check("对比滑杆改变裁切位置", (await page.locator("#compareDivider").evaluate((el) => el.style.left)) === "35%");
  await page.screenshot({ path: path.join(OUT, "desktop-lightbox.png"), fullPage: false });
  results.files.push("tests/desktop-lightbox.png");

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#downloadButton").click();
  const download = await downloadPromise;
  const downloadPath = path.join(OUT, "downloads", "portrait-warm-film.png");
  await download.saveAs(downloadPath);
  const png = pngSize(fs.readFileSync(downloadPath));
  const sourceSize = await page.locator("#sourceMeta").textContent();
  check("人像 PNG 保持原图长宽比", png.width === 1024 && png.height === 1464, `${png.width}x${png.height}, ${sourceSize}`);
  results.files.push("tests/downloads/portrait-warm-film.png");
  await page.locator("#closeLightbox").click();

  await page.locator('[data-demo="landscape"]').click();
  await page.waitForFunction(() => document.querySelector("#sourceName").textContent === "风景演示" && document.querySelector("#sourceMeta").textContent.includes("1536 × 944"));
  await page.waitForTimeout(500);
  const landscapeRatios = await page.locator(".result-canvas").evaluateAll((canvases) => canvases.map((c) => `${c.width}x${c.height}`));
  check("风景四宫格保持横版比例", landscapeRatios.every((size) => size === "1536x944"), landscapeRatios.join(","));
  await page.screenshot({ path: path.join(OUT, "desktop-landscape.png"), fullPage: true });
  results.files.push("tests/desktop-landscape.png");

  await page.locator('[data-demo="animal"]').click();
  await page.waitForFunction(() => document.querySelector("#sourceName").textContent === "动物演示" && document.querySelector("#sourceMeta").textContent.includes("1024 × 1456"));
  await page.waitForTimeout(500);
  const animalRatios = await page.locator(".result-canvas").evaluateAll((canvases) => canvases.map((c) => `${c.width}x${c.height}`));
  check("动物四宫格保持竖版比例", animalRatios.every((size) => size === "1024x1456"), animalRatios.join(","));
  await page.screenshot({ path: path.join(OUT, "desktop-animal.png"), fullPage: true });
  results.files.push("tests/desktop-animal.png");

  await page.locator("#clearSelection").click();
  check("清空后显示空状态", await page.locator("#galleryEmpty").isVisible());
  await page.locator('[data-category="anime"]').click();
  await page.locator('.style-card[data-id="cel"]').click();
  check("未配置时 AI 预设显示本地预览", (await page.locator(".result-badge").textContent()).includes("本地预览"));
  let generateRequests = 0;
  page.on("request", (request) => { if (request.url().endsWith("/api/generate")) generateRequests++; });
  await page.waitForFunction(() => !document.querySelector(".result-canvas").hidden && document.querySelector(".result-canvas").width > 0);
  await page.locator(".result-open").click();
  check("本地预览模式不显示生成按钮", await page.locator("#generateButton").isHidden());
  check("本地预览模式不显示待配置说明", await page.locator("#serverPending").isHidden());
  const celBefore = await page.locator("#resultCanvas").evaluate((c) => c.toDataURL());
  await page.locator("#param-strength").evaluate((input) => { input.value = "100"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.waitForTimeout(350);
  const celAfter = await page.locator("#resultCanvas").evaluate((c) => c.toDataURL());
  check("新增预览引擎调参即时生效", celBefore !== celAfter);
  check("打开预设不会自动请求", generateRequests === 0);
  await page.locator("#closeLightbox").click();

  await page.locator("#clearSelection").click();
  await page.locator('[data-category="anime"]').click();
  await page.locator('.style-card[data-id="cel"]').click();
  await page.locator('[data-category="paper"]').click();
  await page.locator('.style-card[data-id="watercolor"]').click();
  await page.locator('.style-card[data-id="papercut"]').click();
  await page.locator('[data-category="material"]').click();
  await page.locator('.style-card[data-id="clay"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll(".result-canvas")].filter((c) => !c.hidden).length === 4);
  await page.waitForTimeout(500);
  const hybridBadges = await page.locator(".result-badge").allTextContents();
  check("四款新增预设均可本地预览", hybridBadges.every((text) => text.includes("本地预览")), hybridBadges.join(","));
  await page.screenshot({ path: path.join(OUT, "desktop-four-local.png"), fullPage: true });
  results.files.push("tests/desktop-four-local.png");

  await page.locator("#clearSelection").click();
  await page.locator('[data-category="photo"]').click();
  await page.locator('.style-card[data-id="warmFilm"]').click();
  await page.waitForFunction(() => !document.querySelector(".result-canvas").hidden && document.querySelector(".result-canvas").width > 0);
  check("未配置服务时本地效果照常可用", await page.locator(".result-canvas").isVisible());

  for (const [name, src] of [["portrait", "/assets/portrait.webp"], ["landscape", "/assets/landscape.webp"], ["animal", "/assets/animal.webp"]]) {
    const metrics = await evaluateEffects(page, src);
    results.metrics[name] = { width: metrics.width, height: metrics.height, minPairDistance: Math.min(...metrics.pairs.map((p) => p.distance)), parameterDeltas: metrics.parameterDeltas, dimensions: metrics.dimensions };
    check(`${name} 十二款本地效果尺寸一致`, Object.values(metrics.dimensions).every((d) => d.width === metrics.width && d.height === metrics.height));
    check(`${name} 十二款效果可一眼区分`, Math.min(...metrics.pairs.map((p) => p.distance)) > 2, `min=${Math.min(...metrics.pairs.map((p) => p.distance)).toFixed(2)}`);
    check(`${name} 每款参数均改变结果`, Object.values(metrics.parameterDeltas).every((delta) => delta > .2), JSON.stringify(metrics.parameterDeltas));
    const contactPath = path.join(OUT, `${name}-contact.png`);
    fs.writeFileSync(contactPath, Buffer.from(metrics.contact.split(",")[1], "base64"));
    results.files.push(`tests/${name}-contact.png`);
  }

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const mobilePage = await mobile.newPage();
  mobilePage.on("pageerror", (error) => results.errors.push(`mobile pageerror: ${error.message}`));
  await mobilePage.goto(BASE, { waitUntil: "networkidle" });
  await mobilePage.waitForFunction(() => document.querySelector("#sourceMeta").textContent.includes("×") && !document.querySelector("#sourceMeta").textContent.includes("正在"));
  await mobilePage.waitForTimeout(500);
  const columns = await mobilePage.locator("#galleryGrid").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  check("手机四宫格为两列", columns === 2, `columns=${columns}`);
  const overflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check("手机页面无横向溢出", !overflow);
  await mobilePage.screenshot({ path: path.join(OUT, "mobile-portrait.png"), fullPage: true });
  results.files.push("tests/mobile-portrait.png");
  await mobilePage.locator(".result-open").first().click();
  await mobilePage.waitForSelector("#lightbox[open]");
  check("手机可点开大图", await mobilePage.locator("#resultCanvas").isVisible());
  await mobilePage.screenshot({ path: path.join(OUT, "mobile-lightbox.png"), fullPage: false });
  results.files.push("tests/mobile-lightbox.png");

  check("无浏览器脚本错误", results.errors.length === 0, results.errors.join(" | "));
  fs.writeFileSync(path.join(OUT, "acceptance-results.json"), JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ pass: results.checks.length, errors: results.errors, metrics: results.metrics }, null, 2));
  await browser.close();
})().catch((error) => {
  results.errors.push(error.stack || error.message);
  fs.writeFileSync(path.join(OUT, "acceptance-results.json"), JSON.stringify(results, null, 2));
  console.error(error.stack || error.message);
  process.exit(1);
});
