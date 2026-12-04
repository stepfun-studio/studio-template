"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const image = fs.readFileSync(path.join(__dirname, "..", "assets", "landscape.webp"));
let count = 0;
let last = null;
const server = http.createServer(async (req, res) => {
  if (req.url === "/count") { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ count })); return; }
  if (req.url === "/last") { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(last)); return; }
  if (req.url === "/edit" && req.method === "POST") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const buffer = Buffer.concat(chunks);
    const form = await new Response(buffer, { headers: { "Content-Type": req.headers["content-type"] } }).formData();
    last = { prompt: form.get("prompt"), strength: form.get("strength"), detail: form.get("detail"), model: form.get("model"), imageSize: form.get("image").size, auth: req.headers.authorization };
    count++;
    res.writeHead(200, { "Content-Type": "image/webp" }); res.end(image); return;
  }
  res.writeHead(404); res.end();
});
server.listen(4199, "127.0.0.1", () => console.log("mock image api :4199"));
