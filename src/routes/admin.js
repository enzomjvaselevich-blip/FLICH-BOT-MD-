const express = require("express");
const crypto = require("crypto");
const path = require("path");
const cfg = require("../config");
const keys = require("../keys");
const store = require("../store");
const auth = require("../auth");

const router = express.Router();

function fail(res, mensaje, code) {
  return res.status(code || 400).json({ status: false, creator: cfg.creator, mensaje });
}

function ok(res, resultado) {
  return res.json({ status: true, creator: cfg.creator, resultado, tiempo: "0ms" });
}

function same(a, b) {
  const one = crypto.createHash("sha256").update(String(a || "")).digest();
  const two = crypto.createHash("sha256").update(String(b || "")).digest();
  return crypto.timingSafeEqual(one, two);
}

router.post("/login", auth.sameOrigin, function (req, res) {
  const body = req.body || {};
  if (!same(body.usuario, cfg.adminUser) || !same(body.clave, cfg.adminPass) || !same(body.maestra, cfg.masterKey)) {
    store.log({ ip: req.clientIp, method: "POST", route: "/admin/login", status: 401, note: "login fallido" });
    return fail(res, "Usuario, clave o key maestra incorrectos", 401);
  }
  const session = auth.start(req, res, "admin");
  store.log({ ip: req.clientIp, method: "POST", route: "/admin/login", status: 200, note: "admin conectado" });
  return ok(res, { mensaje: "Bienvenido", csrf: session.csrf });
});

router.post("/logout", auth.sameOrigin, function (req, res) {
  auth.stop(req, res);
  return ok(res, { mensaje: "Sesión cerrada" });
});

router.get("/api/me", auth.requireAdmin, function (req, res) {
  return ok(res, { usuario: cfg.adminUser, rol: "admin", csrf: req.session.csrf });
});

router.get("/api/stats", auth.requireAdmin, function (req, res) {
  const data = store.data();
  return ok(res, {
    visitas: data.visits,
    solicitudes: data.stats.requests,
    descargas: data.stats.downloads,
    errores: data.stats.errors,
    bloqueos: data.stats.blocked,
    keys: data.keys.length,
    activas: data.keys.filter(function (item) { return item.active; }).length,
    bloqueadas: data.blacklist.length,
    ipsBaneadas: Object.keys(data.bans).length,
    memoria: Math.round(process.memoryUsage().rss / 1048576) + " MB",
    tiempoActivo: Math.floor(process.uptime()) + " segundos"
  });
});

router.get("/api/keys", auth.requireAdmin, function (req, res) {
  return ok(res, keys.list());
});

router.post("/api/keys", auth.requireAdmin, auth.csrf, function (req, res) {
  const body = req.body || {};
  const item = keys.create({
    type: body.tipo,
    owner: body.nombre,
    days: body.dias,
    maxUses: body.usos,
    dailyLimit: body.limite
  });
  store.log({ ip: req.clientIp, method: "POST", route: "/admin/api/keys", status: 200, note: "key creada " + item.key });
  return ok(res, keys.publicView(item));
});

router.post("/api/keys/revoke", auth.requireAdmin, auth.csrf, function (req, res) {
  const body = req.body || {};
  const done = body.accion === "activar" ? keys.activate(body.key) : keys.revoke(body.key);
  if (!done) return fail(res, "La key no existe", 404);
  return ok(res, { key: keys.normalize(body.key), activa: body.accion === "activar" });
});

router.delete("/api/keys", auth.requireAdmin, auth.csrf, function (req, res) {
  const done = keys.remove(req.query.key);
  if (!done) return fail(res, "La key no existe", 404);
  return ok(res, { eliminada: keys.normalize(req.query.key) });
});

router.get("/api/logs", auth.requireAdmin, function (req, res) {
  return ok(res, store.data().logs.slice(0, 100));
});

router.get("/api/blacklist", auth.requireAdmin, function (req, res) {
  return ok(res, store.data().blacklist);
});

router.post("/api/blacklist", auth.requireAdmin, auth.csrf, function (req, res) {
  const ip = String((req.body && req.body.ip) || "").trim();
  if (!/^[0-9a-fA-F:.]{3,45}$/.test(ip)) return fail(res, "La IP no es válida");
  const added = store.blacklist(ip);
  return ok(res, { ip, agregada: added });
});

router.delete("/api/blacklist", auth.requireAdmin, auth.csrf, function (req, res) {
  const removed = store.unblacklist(req.query.ip);
  if (!removed) return fail(res, "Esa IP no está en la lista", 404);
  return ok(res, { ip: req.query.ip, eliminada: true });
});

router.get("/", function (req, res) {
  res.sendFile(path.join(cfg.publicDir, "admin.html"));
});

module.exports = router;
