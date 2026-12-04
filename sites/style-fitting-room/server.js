"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { fileURLToPath } = require("url");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sendJSON(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch (_) { res.writeHead(400); res.end("Bad request"); return; }
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (!filePath.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end("Forbidden"); return; }
  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": path.extname(filePath) === ".html" ? "no-cache" : "public, max-age=3600"
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function readForm(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 25 * 1024 * 1024) throw new Error("照片超过 25 MB");
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);
  const contentType = req.headers["content-type"] || "";
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!match) throw new Error("无效的上传格式");
  const boundary = match[1] || match[2];
  return new Response(buffer, { headers: { "Content-Type": contentType } }).formData().then((form) => ({ form, boundary }));
}

async function generate(req, res) {
  const apiUrl = process.env.IMAGE_API_URL;
  const apiKey = process.env.IMAGE_API_KEY;
  if (!apiUrl) { sendJSON(res, 503, { error: "图片服务尚未配置，请设置 IMAGE_API_URL。" }); return; }
  let form;
  try {
    const parsed = await new Promise((resolve, reject) => readForm(req).then(resolve).catch(reject));
    form = parsed.form;
  } catch (error) { sendJSON(res, 400, { error: error.message }); return; }
  const image = form.get("image");
  const prompt = form.get("prompt");
  if (!image || typeof image === "string" || !image.size) { sendJSON(res, 400, { error: "缺少原始照片。" }); return; }
  if (typeof prompt !== "string" || prompt.length < 10 || prompt.length > 6000) { sendJSON(res, 400, { error: "重绘指令无效。" }); return; }

  const upstream = new FormData();
  upstream.append("image", image, "source.png");
  upstream.append("prompt", prompt);
  if (form.get("strength")) upstream.append("strength", String(form.get("strength")));
  if (form.get("detail")) upstream.append("detail", String(form.get("detail")));
  if (process.env.IMAGE_MODEL) upstream.append("model", process.env.IMAGE_MODEL);
  upstream.append("size", "auto");
  const headers = {};
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: upstream,
      signal: AbortSignal.timeout(Number(process.env.IMAGE_API_TIMEOUT || 120000))
    });
    if (!response.ok) {
      const status = response.status;
      const message = status === 401 ? "图片服务认证失败，请检查服务端密钥。"
        : status === 429 ? "请求过于频繁，请稍后再试。"
        : status === 400 ? "图片服务拒绝了请求，请检查接口配置。"
        : `图片服务暂时不可用（${status}）。`;
      sendJSON(res, status, { error: message });
      return;
    }
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = await response.json();
      sendJSON(res, 200, data);
    } else {
      const buffer = Buffer.from(await response.arrayBuffer());
      res.writeHead(200, { "Content-Type": contentType || "image/png", "Cache-Control": "no-store" });
      res.end(buffer);
    }
  } catch (error) {
    const timeout = error.name === "TimeoutError" || error.name === "AbortError";
    sendJSON(res, timeout ? 504 : 502, { error: timeout ? "生成超时，请稍后重试。" : "无法连接图片服务，请检查服务端配置。" });
  }
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/api/config" && req.method === "GET") {
    sendJSON(res, 200, { configured: Boolean(process.env.IMAGE_API_URL), model: process.env.IMAGE_MODEL || null });
    return;
  }
  if (pathname === "/api/generate" && req.method === "POST") { generate(req, res); return; }
  if (req.method !== "GET" && req.method !== "HEAD") { sendJSON(res, 405, { error: "Method not allowed" }); return; }
  serveStatic(req, res);
});

server.listen(PORT, "127.0.0.1", () => {
  const address = server.address();
  const actualPort = address && typeof address === "object" ? address.port : PORT;
  console.log(`风格试衣间已打开：http://127.0.0.1:${actualPort}`);
  console.log(`图片服务：${process.env.IMAGE_API_URL ? "已配置" : "待配置（本地效果可用）"}`);
});
