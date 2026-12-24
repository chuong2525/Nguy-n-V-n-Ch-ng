const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const PORT = 8686;
const ROOT = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".ico": "image/x-icon"
};

function safeResolve(relPath) {
  const cleaned = String(relPath || "").split("?")[0].replace(/^[/\\]+/, "");
  const full = path.resolve(ROOT, cleaned);
  if (!full.startsWith(ROOT)) return null;
  return full;
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url.startsWith("/api/ping")) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (req.method === "POST" && req.url.startsWith("/api/save")) {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 150 * 1024 * 1024) req.destroy();
    });
    req.on("end", () => {
      try {
        const payload = JSON.parse(body || "{}");
        const files = Array.isArray(payload.files) ? payload.files : [];
        let savedCount = 0;

        for (const f of files) {
          const dest = safeResolve(f.path);
          if (!dest) continue;
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.writeFileSync(dest, Buffer.from(f.base64, "base64"));
          savedCount++;
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, savedCount }));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  // Static file serving
  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  const rel = urlPath === "/" ? "index.html" : urlPath;
  const filePath = safeResolve(rel);

  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  const range = req.headers.range;

  if (range && (ext === ".mp4" || ext === ".webm")) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;

    if (isNaN(start) || isNaN(end) || start >= totalSize || end >= totalSize || start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${totalSize}` });
      res.end();
      return;
    }

    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${totalSize}`,
      "Accept-Ranges": "bytes",
      "Content-Length": (end - start) + 1,
      "Content-Type": contentType,
      "Cache-Control": "no-cache"
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": totalSize,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-cache"
  });
  fs.createReadStream(filePath).pipe(res);
});

server.on("error", err => {
  if (err.code === "EADDRINUSE") {
    // Check if our own server is already running on this port
    http.get({ host: "127.0.0.1", port: currentPort, path: "/api/ping", timeout: 1200 }, res => {
      let data = "";
      res.on("data", chunk => { data += chunk; });
      res.on("end", () => {
        if (res.statusCode === 200 && data.includes('"ok":true')) {
          const adminUrl = `http://localhost:${currentPort}/admin.html`;
          console.log(`May chu Quan tri dang chay san tai cong ${currentPort}! Dang mo trinh duyet...`);
          if (!process.argv.includes("--no-open")) {
            exec(`start "" "${adminUrl}"`);
          }
          process.exit(0);
        } else {
          tryNextPort();
        }
      });
    }).on("error", () => {
      tryNextPort();
    });
  } else {
    console.error("Loi khoi dong may chu:", err.message);
    process.exit(1);
  }
});

let currentPort = PORT;
function tryNextPort() {
  currentPort += 1;
  if (currentPort > PORT + 20) {
    currentPort = 0; // Let OS pick any available free port
  }
  server.listen(currentPort, "127.0.0.1");
}

server.listen(currentPort, "127.0.0.1", () => {
  const actualPort = server.address().port;
  const adminUrl = `http://localhost:${actualPort}/admin.html`;
  const homeUrl = `http://localhost:${actualPort}/index.html`;
  console.log("==========================================================");
  console.log(" QUAN TRI PORTFOLIO — NGUYEN VAN CHUONG");
  console.log("==========================================================");
  console.log(` -> Trang Quan tri & Thay anh : ${adminUrl}`);
  console.log(` -> Trang Portfolio chinh     : ${homeUrl}`);
  console.log("----------------------------------------------------------");
  console.log(" Giu cua so nay mo trong khi chinh sua. Dong cua so khi xong.");
  console.log("==========================================================");

  if (!process.argv.includes("--no-open")) {
    exec(`start "" "${adminUrl}"`);
  }
});
