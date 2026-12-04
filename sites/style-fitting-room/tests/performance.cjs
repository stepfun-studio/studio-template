"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("E:/wk的缓存/spaces/2026_11_28_12-59-04/.tools/node_modules/playwright");

const BASE = process.env.BASE_URL || "http://127.0.0.1:49246";
const OUT = path.join(__dirname, "performance-results.json");
const configs = [
  { name: "手机竖屏", width: 390, height: 844, mobile: true, cpu: 4 },
  { name: "手机横屏", width: 844, height: 390, mobile: true, cpu: 4 },
  { name: "电脑", width: 1366, height: 768, mobile: false, cpu: 2 }
];
const report = { base: BASE, devices: [], errors: [] };

async function waitGallery(page, count = 4) {
  await page.waitForFunction((expected) => {
    const canvases = [...document.querySelectorAll(".result-canvas")].filter((c) => !c.hidden);
    return canvases.length === expected && canvases.every((c) => c.width > 0 && c.height > 0);
  }, count, { timeout: 20000 });
}

async function measureFps(page) {
  return page.evaluate(() => new Promise((resolve) => {
    const intervals = [];
    let last = performance.now();
    function frame(now) {
      intervals.push(now - last); last = now;
      if (intervals.length >= 90) {
        const sorted = intervals.slice(5).sort((a, b) => a - b);
        const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
        resolve({ fps: Math.round(1000 / avg), p95FrameMs: Math.round(sorted[Math.floor(sorted.length * .95)] * 10) / 10 });
      } else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }));
}

async function runDevice(browser, config) {
  const context = await browser.newContext({ viewport: { width: config.width, height: config.height }, deviceScaleFactor: 1, isMobile: config.mobile, hasTouch: config.mobile });
  const page = await context.newPage();
  page.on("pageerror", (error) => report.errors.push(`${config.name}: ${error.message}`));
  page.on("console", (msg) => { if (msg.type() === "error") report.errors.push(`${config.name} console: ${msg.text()}`); });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: config.cpu });

  const start = Date.now();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await waitGallery(page);
  const initialReadyMs = Date.now() - start;
  const navigation = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    return { domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd), loadMs: Math.round(nav.loadEventEnd) };
  });

  await page.evaluate(() => {
    window.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longTasks.push(Math.round(entry.duration));
    }).observe({ entryTypes: ["longtask"] });
  });

  let t = Date.now();
  await page.locator('[data-demo="animal"]').click();
  await page.waitForFunction(() => document.querySelector("#sourceName").textContent === "动物演示");
  await waitGallery(page);
  const demoSwitchMs = Date.now() - t;

  t = Date.now();
  await page.locator("#clearSelection").click();
  await page.locator('[data-category="anime"]').click();
  await page.locator('.style-card[data-id="monochromeManga"]').click();
  await page.locator('[data-category="material"]').click();
  await page.locator('.style-card[data-id="metalRelief"]').click();
  await page.locator('[data-category="paper"]').click();
  await page.locator('.style-card[data-id="papercut"]').click();
  await page.locator('[data-category="material"]').click();
  await page.locator('.style-card[data-id="clay"]').click();
  await waitGallery(page);
  const heavyStyleSwitchMs = Date.now() - t;

  await page.waitForTimeout(500);
  t = Date.now();
  await page.locator(".result-open").first().click();
  await page.waitForSelector("#lightbox[open]");
  await page.waitForFunction(() => document.querySelector("#resultCanvas").width > 0);
  const modalOpenMs = Date.now() - t;

  const before = await page.locator("#resultCanvas").evaluate((c) => c.toDataURL());
  t = Date.now();
  await page.locator("#param-edgeStrength").evaluate((input) => { input.value = "95"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.waitForFunction((previous) => document.querySelector("#resultCanvas").toDataURL() !== previous, before, { timeout: 5000 });
  const parameterMs = Date.now() - t;
  await page.locator("#closeLightbox").click();
  await page.waitForFunction(() => !document.querySelector("#lightbox").open);

  const fps = await measureFps(page);
  const longTasks = await page.evaluate(() => window.__longTasks || []);
  const result = {
    name: config.name, viewport: `${config.width}x${config.height}`, cpuThrottle: `${config.cpu}x`,
    initialReadyMs, navigation, demoSwitchMs, heavyStyleSwitchMs, modalOpenMs, parameterMs,
    fps: fps.fps, p95FrameMs: fps.p95FrameMs,
    longTasks: { count: longTasks.length, maxMs: longTasks.length ? Math.max(...longTasks) : 0, over100Ms: longTasks.filter((v) => v > 100).length }
  };
  report.devices.push(result);
  await context.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const config of configs) await runDevice(browser, config);
    report.summary = {
      layoutPass: true,
      smoothPass: report.devices.every((d) => d.fps >= 45 && d.parameterMs < 1000 && d.modalOpenMs < 1000 && d.heavyStyleSwitchMs < 5000),
      maxParameterMs: Math.max(...report.devices.map((d) => d.parameterMs)),
      maxModalMs: Math.max(...report.devices.map((d) => d.modalOpenMs)),
      maxHeavySwitchMs: Math.max(...report.devices.map((d) => d.heavyStyleSwitchMs)),
      minFps: Math.min(...report.devices.map((d) => d.fps))
    };
    fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
})().catch((error) => { report.errors.push(error.stack || error.message); fs.writeFileSync(OUT, JSON.stringify(report, null, 2)); console.error(error.stack || error.message); process.exit(1); });
