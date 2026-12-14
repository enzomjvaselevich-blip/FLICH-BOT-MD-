const crypto = require("crypto");
const store = require("./store");
const cfg = require("./config");

const TYPES = ["free", "premium", "admin"];
const DAILY = { free: cfg.freeDailyLimit, premium: cfg.premiumDailyLimit, admin: 0 };

function block() {
  return crypto.randomBytes(2).toString("hex").toUpperCase();
}

function randomKey() {
  return "MIAPI-" + [block(), block(), block(), block()].join("-");
}

function normalize(value) {
  return String(value || "").trim().toUpperCase();
}

function publicView(item) {
  return {
    key: item.key,
    tipo: item.type,
    nombre: item.owner,
    activa: item.active,
    creada: item.createdAt,
    expira: item.expiresAt,
    usos: item.uses,
    limiteDiario: item.dailyLimit,
    usosHoy: store.usageOf(item.key).count
  };
}

function create(options) {
  const opts = options || {};
  const type = TYPES.includes(opts.type) ? opts.type : "free";
  const days = Number(opts.days || 0);
  const createdAt = new Date();
  const expiresAt = type === "admin" ? null : days > 0 ? new Date(createdAt.getTime() + days * 86400000).toISOString() : null;
  const maxUses = Number(opts.maxUses || 0);
  const item = {
    key: randomKey(),
    type,
    owner: String(opts.owner || "sin nombre").slice(0, 60),
    createdAt: createdAt.toISOString(),
    expiresAt,
    active: true,
    uses: 0,
    maxUses: type === "admin" ? 0 : maxUses,
    dailyLimit: type === "admin" ? 0 : Number(opts.dailyLimit || DAILY[type] || 0)
  };
  store.data().keys.push(item);
  store.save();
  return item;
}

function find(value) {
  const key = normalize(value);
  if (!key) return null;
  return store.data().keys.find(function (item) {
    return item.key === key;
  }) || null;
}

function verify(value) {
  const item = find(value);
  if (!item) return { ok: false, mensaje: "La key no existe" };
  if (!item.active) return { ok: false, mensaje: "La key está desactivada" };
  if (item.expiresAt && new Date(item.expiresAt).getTime() < Date.now()) return { ok: false, mensaje: "La key caducó" };
  if (item.maxUses > 0 && item.uses >= item.maxUses) return { ok: false, mensaje: "La key llegó a su límite de usos" };
  if (item.type !== "admin" && item.dailyLimit > 0) {
    const usage = store.usageOf(item.key);
    if (usage.count >= item.dailyLimit) return { ok: false, mensaje: "La key llegó a su límite diario" };
  }
  return { ok: true, item };
}

function use(value) {
  const item = find(value);
  if (!item) return 0;
  item.uses = (item.uses || 0) + 1;
  item.lastUsed = new Date().toISOString();
  return store.useKey(item.key);
}

function list() {
  return store.data().keys.map(publicView);
}

function revoke(value) {
  const item = find(value);
  if (!item) return false;
  item.active = false;
  store.save();
  return true;
}

function activate(value) {
  const item = find(value);
  if (!item) return false;
  item.active = true;
  store.save();
  return true;
}

function remove(value) {
  const key = normalize(value);
  const before = store.data().keys.length;
  store.data().keys = store.data().keys.filter(function (item) {
    return item.key !== key;
  });
  store.save();
  return store.data().keys.length !== before;
}

function ensureMaster() {
  const existing = find(cfg.masterKey);
  if (existing) return existing;
  const item = {
    key: normalize(cfg.masterKey),
    type: "admin",
    owner: "clave maestra",
    createdAt: new Date().toISOString(),
    expiresAt: null,
    active: true,
    uses: 0,
    maxUses: 0,
    dailyLimit: 0
  };
  store.data().keys.push(item);
  store.save();
  return item;
}

module.exports = {
  TYPES,
  normalize,
  publicView,
  create,
  find,
  verify,
  use,
  list,
  revoke,
  activate,
  remove,
  ensureMaster
};
