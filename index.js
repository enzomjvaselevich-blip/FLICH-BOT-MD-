const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const cfg = require("./src/config");
const store = require("./src/store");
const keys = require("./src/keys");
const security = require("./src/security");
const apiRoutes = require("./src/routes/api");
const adminRoutes = require("./src/routes/admin");
const dashboardRoutes = require("./src/routes/dashboard");
const publicRoutes = require("./src/routes/public");

const app = express();

app.set("trust proxy", cfg.trustProxy);
app.disable("x-powered-by");

security.headers(app);

app.use(cors({ origin: "*", methods: ["GET", "POST", "DELETE"], allowedHeaders: ["Content-Type", "X-API-Key", "X-CSRF"] }));
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(security.blacklist);
app.use(security.botGuard);
app.use(security.sanitize);
app.use(security.counter);

app.use("/api", security.concurrency, apiRoutes);
app.use("/admin", adminRoutes);
app.use("/dashboard", dashboardRoutes);
app.use(publicRoutes);
app.use("/files", express.static(cfg.downloadDir, { maxAge: "30m", fallthrough: true }));
app.use(express.static(cfg.publicDir, { extensions: ["html"], maxAge: "10m" }));

app.use(function (req, res) {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ status: false, creator: cfg.creator, mensaje: "Ruta no encontrada" });
  }
  res.status(404).sendFile(path.join(cfg.publicDir, "404.html"));
});

app.use(function (error, req, res, next) {
  store.stat("errors");
  store.log({ ip: req.clientIp, method: req.method, route: req.path, status: 500, note: error.message });
  if (res.headersSent) return;
  res.status(500).json({ status: false, creator: cfg.creator, mensaje: "Ocurrió un error interno. Intenta de nuevo" });
});

function cleanup() {
  let removed = 0;
  try {
    const limit = Date.now() - cfg.fileTtlMinutes * 60000;
    for (const name of fs.readdirSync(cfg.downloadDir)) {
      const full = path.join(cfg.downloadDir, name);
      try {
        if (fs.statSync(full).mtimeMs < limit) {
          fs.unlinkSync(full);
          removed += 1;
        }
      } catch (error) {
        continue;
      }
    }
  } catch (error) {
    return;
  }
  if (removed > 0) store.log({ note: "limpieza: " + removed + " archivo(s) borrado(s)" });
}

function cookies() {
  if (cfg.cookiesFile || !process.env.YTDLP_COOKIES) return;
  const target = path.join(cfg.dataDir, "cookies.txt");
  try {
    fs.writeFileSync(target, process.env.YTDLP_COOKIES, "utf8");
    cfg.cookiesFile = target;
  } catch (error) {
    return;
  }
}

fs.mkdirSync(cfg.downloadDir, { recursive: true });
fs.mkdirSync(cfg.dataDir, { recursive: true });
cookies();
keys.ensureMaster();
require("./scripts/setup-binaries").ensure().then(function (listo) {
  if (listo) console.log("yt-dlp listo para usar");
});
setInterval(cleanup, 5 * 60000).unref();

process.on("unhandledRejection", function (reason) {
  store.log({ note: "promesa rechazada: " + String(reason) });
});

process.on("uncaughtException", function (error) {
  store.log({ note: "excepción: " + error.message });
});

const server = app.listen(cfg.port, "0.0.0.0", function () {
  console.log("API en línea en el puerto " + cfg.port);
});

server.on("error", function (error) {
  console.log("No se pudo iniciar el servidor: " + error.message);
});

module.exports = app;
