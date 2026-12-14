const express = require("express");
const path = require("path");
const cfg = require("../config");
const keys = require("../keys");
const store = require("../store");
const auth = require("../auth");

const router = express.Router();

function fail(res, mensaje, code) {
  return res.status(code || 400).json({ status: false, creator: cfg.creator, mensaje });
}

function page(name) {
  return function (req, res) {
    res.sendFile(path.join(cfg.publicDir, name));
  };
}

router.get("/documentacion", page("docs.html"));
router.get("/docs", page("docs.html"));
router.get("/dashboard", page("dashboard.html"));
router.get("/status", page("status.html"));
router.get("/planes", page("planes.html"));
router.get("/contacto", page("contacto.html"));

router.post("/contacto", auth.sameOrigin, function (req, res) {
  const body = req.body || {};
  const nombre = String(body.nombre || "").trim().slice(0, 60);
  const mensaje = String(body.mensaje || "").trim().slice(0, 500);
  const correo = String(body.correo || "").trim().slice(0, 80);
  if (nombre.length < 2) return fail(res, "Escribe tu nombre");
  if (mensaje.length < 5) return fail(res, "Escribe un mensaje más largo");
  store.log({ ip: req.clientIp, method: "POST", route: "/contacto", status: 200, note: nombre + " <" + correo + ">: " + mensaje });
  res.json({ status: true, creator: cfg.creator, resultado: { mensaje: "Mensaje recibido. Gracias por escribir" }, tiempo: "0ms" });
});

router.get("/generar-key", auth.sameOrigin, function (req, res) {
  const session = auth.current(req);
  const master = req.query.master;
  if (!session && master !== cfg.masterKey) {
    return fail(res, "Necesitas la sesión de admin o la key maestra", 401);
  }
  const item = keys.create({
    type: req.query.tipo,
    owner: req.query.nombre,
    days: req.query.dias,
    maxUses: req.query.usos
  });
  store.log({ ip: req.clientIp, method: "GET", route: "/generar-key", status: 200, note: "key creada " + item.key });
  res.json({
    status: true,
    creator: cfg.creator,
    resultado: keys.publicView(item),
    tiempo: "0ms"
  });
});

router.get("/verificar-key", function (req, res) {
  const check = keys.verify(req.query.key);
  if (!check.ok) return fail(res, check.mensaje, 401);
  res.json({
    status: true,
    creator: cfg.creator,
    resultado: keys.publicView(check.item),
    tiempo: "0ms"
  });
});

router.get("/health", function (req, res) {
  res.json({ status: true, creator: cfg.creator, resultado: { estado: "ok" }, tiempo: "0ms" });
});

module.exports = router;
