"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("E:/wk的缓存/spaces/2026_11_28_12-59-04/.tools/node_modules/playwright");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(__dirname, "responsive");
const BASE = process.env.BASE_URL || "http://127.0.0.1:4173";
fs.mkdirSync(OUT, { recursive: true });

const viewports = [
  { name: "mobile-320x568", width: 320, height: 568, mobile: true },
  { name: "mobile-360x640", width: 360, height: 640, mobile: true },
  { name: "mobile-375x667", width: 375, height: 667, mobile: true },
  { name: "mobile-390x844", width: 390, height: 844, mobile: true },
  { name: "mobile-430x932", width: 430, height: 932, mobile: true },
  { name: "mobile-landscape-568x320", width: 568, height: 320, mobile: true },
  { name: "mobile-landscape-667x375", width: 667, height: 375, mobile: true },
  { name: "mobile-landscape-740x360", width: 740, height: 360, mobile: true },
  { name: "mobile-landscape-844x390", width: 844, height: 390, mobile: true },
  { name: "tablet-820x1180", width: 820, height: 1180, mobile: true },
  { name: "laptop-1366x768", width: 1366, height: 768, mobile: false },
  { name: "desktop-1920x1080", width: 1920, height: 1080, mobile: false }
];

const report = { viewports: [], errors: [], rotation: null, summary: [] };
const check = (list, name, pass, detail = "") => {
  list.push({ name, pass: Boolean(pass), detail });
  if (!pass) throw new Error(`${name}: ${detail}`);
};

async function ready(page) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const meta = document.querySelector("#sourceMeta").textContent;
    const canvases = [...document.querySelectorAll(".result-canvas")].filter((c) => !c.hidden);
    return meta.includes("×") && !meta.includes("正在") && canvases.length === 4 && canvases.every((c) => c.width > 0);
  });
  await page.waitForTimeout(250);
}

async function testViewport(browser, config) {
  const checks = [];
  const context = await browser.newContext({ viewport: { width: config.width, height: config.height }, deviceScaleFactor: 1, isMobile: config.mobile, hasTouch: config.mobile, acceptDownloads: true });
  const page = await context.newPage();
  page.on("pageerror", (error) => report.errors.push(`${config.name}: ${error.message}`));
  page.on("console", (msg) => { if (msg.type() === "error") report.errors.push(`${config.name} console: ${msg.text()}`); });
  await ready(page);

  const layout = await page.evaluate(() => {
    const grid = document.querySelector("#galleryGrid");
    const cards = [...document.querySelectorAll(".result-card")];
    const rects = cards.map((c) => c.getBoundingClientRect());
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
      cardWidths: rects.map((r) => Math.round(r.width)),
      cardTops: rects.map((r) => Math.round(r.top)),
      headerHeight: Math.round(document.querySelector(".site-header").getBoundingClientRect().height),
      uploadVisible: Boolean(document.querySelector("#uploadButton").offsetWidth),
      categoryScrollable: document.querySelector("#categoryTabs").scrollWidth > document.querySelector("#categoryTabs").clientWidth
    };
  });
  check(checks, "页面无横向溢出", layout.scrollWidth <= layout.innerWidth + 1, JSON.stringify(layout));
  check(checks, "四宫格保持两列", layout.columns === 2, `columns=${layout.columns}`);
  check(checks, "四张卡片等宽", new Set(layout.cardWidths).size === 1, layout.cardWidths.join(","));
  check(checks, "上传入口可见", layout.uploadVisible);

  await page.screenshot({ path: path.join(OUT, `${config.name}-page.png`), fullPage: true });

  await page.locator(".result-open").first().click();
  await page.waitForSelector("#lightbox[open]");
  await page.waitForTimeout(200);
  const modal = await page.evaluate(() => {
    const dialog = document.querySelector("#lightbox");
    const close = document.querySelector("#closeLightbox").getBoundingClientRect();
    const stage = document.querySelector("#compareStage").getBoundingClientRect();
    return {
      dialogWidth: dialog.getBoundingClientRect().width,
      dialogHeight: dialog.getBoundingClientRect().height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      closeVisible: close.width > 0 && close.height > 0,
      stageWidth: stage.width,
      stageHeight: stage.height,
      bodyOverflow: document.body.style.overflow
    };
  });
  check(checks, "大图弹窗可打开", modal.closeVisible && modal.stageWidth > 100 && modal.stageHeight > 100, JSON.stringify(modal));
  check(checks, "弹窗不超出视口宽度", modal.dialogWidth <= modal.viewportWidth + 1, JSON.stringify(modal));
  check(checks, "打开弹窗锁定背景滚动", modal.bodyOverflow === "hidden");

  await page.locator("#compareRange").evaluate((input) => { input.value = "40"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  check(checks, "对比滑杆可操作", (await page.locator("#compareDivider").evaluate((el) => el.style.left)) === "40%");
  await page.locator("#param-grain").scrollIntoViewIfNeeded();
  await page.locator("#param-grain").evaluate((input) => { input.value = "80"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.waitForTimeout(250);
  await page.locator("#downloadButton").scrollIntoViewIfNeeded();
  check(checks, "下载按钮可触达", await page.locator("#downloadButton").isVisible());
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#downloadButton").click();
  const download = await downloadPromise;
  const downloadPath = path.join(OUT, `${config.name}-download.png`);
  await download.saveAs(downloadPath);
  const png = fs.readFileSync(downloadPath);
  check(checks, "当前视口可导出 PNG", png.toString("hex", 0, 8) === "89504e470d0a1a0a" && png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === 1464);
  await page.screenshot({ path: path.join(OUT, `${config.name}-lightbox.png`), fullPage: false });
  await page.locator("#closeLightbox").click();
  await page.waitForFunction(() => !document.querySelector("#lightbox").open && document.body.style.overflow === "");
  check(checks, "关闭弹窗恢复背景滚动", (await page.evaluate(() => document.body.style.overflow)) === "");

  await page.locator("#clearSelection").click();
  for (const id of ["warmFilm", "coldCinema", "handheldPixel", "lowPolygon", "vhsTape"]) {
    const category = id === "vhsTape" ? "retro" : id === "lowPolygon" ? "poster" : id === "handheldPixel" ? "retro" : "photo";
    await page.locator(`[data-category="${category}"]`).click();
    await page.locator(`.style-card[data-id="${id}"]`).click();
  }
  check(checks, "最多选择四款", (await page.locator("#selectedCount").textContent()) === "4");
  check(checks, "第五款给出提示", (await page.locator("#toast").textContent()).includes("最多同时试四款"));

  report.viewports.push({ name: config.name, width: config.width, height: config.height, mobile: config.mobile, layout, checks });
  await context.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const config of viewports) await testViewport(browser, config);

    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    page.on("pageerror", (error) => report.errors.push(`rotation: ${error.message}`));
    await ready(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(400);
    const rotated = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, columns: getComputedStyle(document.querySelector("#galleryGrid")).gridTemplateColumns.split(" ").length }));
    check(report.rotation = [], "动态旋转后无横向溢出", rotated.scrollWidth <= rotated.innerWidth + 1, JSON.stringify(rotated));
    check(report.rotation, "动态旋转后仍为两列", rotated.columns === 2, `columns=${rotated.columns}`);
    await page.locator(".result-open").first().click();
    await page.waitForSelector("#lightbox[open]");
    await page.locator("#downloadButton").scrollIntoViewIfNeeded();
    check(report.rotation, "动态旋转后大图可操作", await page.locator("#downloadButton").isVisible());
    await page.screenshot({ path: path.join(OUT, "rotation-390x844-to-844x390-lightbox.png"), fullPage: false });
    await context.close();

    check(report.summary, "无浏览器脚本错误", report.errors.length === 0, report.errors.join(" | "));
    fs.writeFileSync(path.join(__dirname, "responsive-results.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ viewports: report.viewports.map((v) => ({ name: v.name, pass: v.checks.every((c) => c.pass), layout: v.layout })), rotation: report.rotation, errors: report.errors }, null, 2));
  } finally {
    await browser.close();
  }
})().catch((error) => {
  report.errors.push(error.stack || error.message);
  fs.writeFileSync(path.join(__dirname, "responsive-results.json"), JSON.stringify(report, null, 2));
  console.error(error.stack || error.message);
  process.exit(1);
});
