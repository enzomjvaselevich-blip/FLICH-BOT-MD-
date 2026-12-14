const express = require("express");
const path = require("path");
const cfg = require("../config");
const keys = require("../keys");
const store = require("../store");

const router = express.Router();

function fail(res, mensaje, code) {
  return res.status(code || 400).json({ status: false, creator: cfg.creator, mensaje });
}

router.get("/", function (req, res) {
  res.sendFile(path.join(cfg.publicDir, "dashboard.html"));
});

router.get("/api/key", function (req, res) {
  const raw = req.query.key || req.headers["x-api-key"];
  if (!raw) return fail(res, "Falta la key", 401);
  const check = keys.verify(raw);
  if (!check.ok) return fail(res, check.mensaje, 401);
  const item = check.item;
  const usage = store.usageOf(item.key);
  res.json({
    status: true,
    creator: cfg.creator,
    resultado: {
      key: item.key,
      tipo: item.type,
      nombre: item.owner,
      activa: item.active,
      creada: item.createdAt,
      expira: item.expiresAt || "sin caducidad",
      usos: item.uses,
      limiteDiario: item.dailyLimit || "sin límite",
      usosHoy: usage.count,
      restantesHoy: item.dailyLimit > 0 ? Math.max(0, item.dailyLimit - usage.count) : "sin límite"
    },
    tiempo: "0ms"
  });
});

module.exports = router;
