const express = require("express");
const cfg = require("../config");
const keys = require("../keys");
const store = require("../store");
const security = require("../security");
const ep = require("../endpoints");

const router = express.Router();

function ok(res, started, resultado) {
  return res.json({ status: true, creator: cfg.creator, resultado, tiempo: (Date.now() - started) + "ms" });
}

function fail(res, mensaje, code) {
  return res.status(code || 400).json({ status: false, creator: cfg.creator, mensaje });
}

function resolveKey(req, res, next) {
  const raw = req.query.key || req.headers["x-api-key"] || (req.body && req.body.key);
  if (!raw) return next();
  const check = keys.verify(raw);
  if (!check.ok) return fail(res, check.mensaje, 401);
  req.apiKey = check.item;
  next();
}

function handler(fn) {
  return async function (req, res) {
    const started = Date.now();
    try {
      if (req.apiKey) {
        const used = keys.use(req.apiKey.key);
        if (req.apiKey.dailyLimit > 0 && used > req.apiKey.dailyLimit) {
          return fail(res, "La key llegó a su límite diario", 429);
        }
      }
      const resultado = await fn(req);
      store.stat("downloads");
      return ok(res, started, resultado);
    } catch (error) {
      store.stat("errors");
      return fail(res, error.message || "No se pudo completar la solicitud", 400);
    }
  };
}

router.use(resolveKey);
router.use(security.limiter({
  name: "api",
  windowMs: 60000,
  max: 20,
  byKey: true,
  message: "Hiciste muchas solicitudes seguidas. Espera un momento"
}));

router.get("/", function (req, res) {
  res.json({
    status: true,
    creator: cfg.creator,
    resultado: {
      nombre: "API de descargas",
      version: "1.1.0",
      rutas: [
        "/api/info?url=",
        "/api/tiktok?url=",
        "/api/instagram?url=",
        "/api/pinterest?url=",
        "/api/facebook?url=",
        "/api/youtube-video?url=",
        "/api/youtube-audio?url=",
        "/api/ytsearch?q=",
        "/api/ytmp3?url=",
        "/api/ytmp4?url=",
        "/api/status"
      ],
      key: "Puedes usar ?key=MIAPI-XXXX-XXXX-XXXX-XXXX para límites más altos"
    },
    tiempo: "0ms"
  });
});

router.get("/status", async function (req, res) {
  const started = Date.now();
  const available = await require("../ytdlp").available();
  const data = store.data();
  res.json({
    status: true,
    creator: cfg.creator,
    resultado: {
      servidor: "en línea",
      ytdlp: available ? "disponible" : "no instalado",
      tiempoActivo: Math.floor(process.uptime()) + " segundos",
      visitas: data.visits,
      solicitudes: data.stats.requests,
      descargas: data.stats.downloads,
      errores: data.stats.errors,
      ipsBloqueadas: data.blacklist.length,
      keys: data.keys.length,
      memoria: Math.round(process.memoryUsage().rss / 1048576) + " MB"
    },
    tiempo: (Date.now() - started) + "ms"
  });
});

router.get("/visitas", function (req, res) {
  const started = Date.now();
  ok(res, started, { visitas: store.addVisit() });
});

router.get("/info", handler(function (req) { return ep.details(req.query.url); }));
router.get("/tiktok", handler(function (req) { return ep.tiktok(req.query.url); }));
router.get("/instagram", handler(function (req) { return ep.instagram(req.query.url); }));
router.get("/pinterest", handler(function (req) { return ep.pinterest(req.query.url); }));
router.get("/facebook", handler(function (req) { return ep.facebook(req.query.url); }));
router.get("/youtube-video", handler(function (req) { return ep.youtubeVideo(req.query.url); }));
router.get("/youtube-audio", handler(function (req) { return ep.youtubeAudio(req.query.url); }));
router.get("/ytmp3", handler(function (req) { return ep.youtubeAudio(req.query.url); }));
router.get("/ytmp4", handler(function (req) { return ep.youtubeVideo(req.query.url); }));
router.get("/ytsearch", handler(function (req) { return ep.search(req.query.q); }));

module.exports = router;
