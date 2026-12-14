const helmet = require("helmet");
const cfg = require("./config");
const store = require("./store");

const hits = new Map();
const active = new Map();
const BOT_WORDS = ["curl", "wget", "python-requests", "scrapy", "httpclient", "libwww", "nikto", "sqlmap", "nmap", "masscan", "zgrab", "go-http-client"];
const ATTACKS = [
  /<script/i,
  /javascript:/i,
  /onerror\s*=/i,
  /onload\s*=/i,
  /union\s+select/i,
  /drop\s+table/i,
  /insert\s+into/i,
  /delete\s+from/i,
  /'\s*or\s*'?1'?\s*=\s*'?1/i,
  /\.\.\/\.\.\//,
  /\betc\/passwd\b/i
];

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (cfg.trustProxy && forwarded) return String(forwarded).split(",")[0].trim();
  return req.ip || (req.socket && req.socket.remoteAddress) || "desconocida";
}

function headers(app) {
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
        mediaSrc: ["'self'", "https:"],
        fontSrc: ["'self'", "data:"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"]
      }
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
    referrerPolicy: { policy: "no-referrer" }
  }));
}

function blacklist(req, res, next) {
  const ip = clientIp(req);
  req.clientIp = ip;
  if (store.isBlacklisted(ip)) {
    store.stat("blocked");
    return res.status(403).json({ status: false, creator: cfg.creator, mensaje: "Tu IP está bloqueada" });
  }
  const left = store.banLeft(ip);
  if (left > 0) {
    store.stat("blocked");
    res.setHeader("Retry-After", String(Math.ceil(left / 1000)));
    return res.status(429).json({ status: false, creator: cfg.creator, mensaje: "Tu IP está bloqueada por abuso. Espera unos minutos" });
  }
  next();
}

function botGuard(req, res, next) {
  const agent = (req.headers["user-agent"] || "").toLowerCase();
  const sensitive = req.path.startsWith("/api") || req.path.startsWith("/admin");
  if (sensitive && (!agent || BOT_WORDS.some(function (word) { return agent.includes(word); }))) {
    store.stat("blocked");
    store.log({ ip: clientIp(req), method: req.method, route: req.path, status: 403, note: "bot detectado" });
    return res.status(403).json({ status: false, creator: cfg.creator, mensaje: "Acceso bloqueado por detección de bots" });
  }
  next();
}

function sanitize(req, res, next) {
  const text = [req.originalUrl, JSON.stringify(req.body || {})].join(" ");
  const found = ATTACKS.find(function (pattern) { return pattern.test(text); });
  if (found) {
    store.stat("blocked");
    store.log({ ip: clientIp(req), method: req.method, route: req.path, status: 400, note: "patrón de ataque" });
    const count = (hits.get(req.clientIp) || 0) + 1;
    hits.set(req.clientIp, count);
    if (count >= 10) store.ban(req.clientIp, 15);
    return res.status(400).json({ status: false, creator: cfg.creator, mensaje: "Solicitud inválida" });
  }
  next();
}

function limiter(options) {
  const windowMs = options.windowMs;
  const max = options.max;
  const message = options.message || "Demasiadas solicitudes";
  return function (req, res, next) {
    const id = (options.name || "g") + ":" + (options.byKey && req.apiKey ? req.apiKey.key : req.clientIp || clientIp(req));
    const now = Date.now();
    let bucket = hits.get(id);
    if (!bucket || bucket.reset < now) {
      bucket = { count: 0, reset: now + windowMs };
      hits.set(id, bucket);
    }
    bucket.count += 1;
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - bucket.count)));
    if (bucket.count > max) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.reset - now) / 1000)));
      store.stat("blocked");
      const abuse = (hits.get("abuse:" + req.clientIp) || 0) + 1;
      hits.set("abuse:" + req.clientIp, abuse);
      if (abuse === 25) store.ban(req.clientIp, 10);
      return res.status(429).json({ status: false, creator: cfg.creator, mensaje: message });
    }
    next();
  };
}

function concurrency(req, res, next) {
  const ip = req.clientIp || clientIp(req);
  const count = active.get(ip) || 0;
  if (count >= 6) {
    store.stat("blocked");
    return res.status(429).json({ status: false, creator: cfg.creator, mensaje: "Demasiadas solicitudes a la vez. Intenta de nuevo" });
  }
  active.set(ip, count + 1);
  let closed = false;
  const release = function () {
    if (closed) return;
    closed = true;
    const left = (active.get(ip) || 1) - 1;
    if (left <= 0) active.delete(ip);
    else active.set(ip, left);
  };
  res.on("finish", release);
  res.on("close", release);
  next();
}

function counter(req, res, next) {
  store.stat("requests");
  const start = Date.now();
  res.on("finish", function () {
    if (res.statusCode >= 500) store.stat("errors");
    if (req.path.startsWith("/api")) {
      store.log({ ip: req.clientIp, method: req.method, route: req.path, status: res.statusCode, note: (Date.now() - start) + "ms" });
    }
  });
  next();
}

setInterval(function () {
  const now = Date.now();
  for (const [id, bucket] of hits) {
    if (bucket && bucket.reset && bucket.reset < now) hits.delete(id);
  }
  if (hits.size > 5000) hits.clear();
}, 60000).unref();

module.exports = {
  clientIp,
  headers,
  blacklist,
  botGuard,
  sanitize,
  limiter,
  concurrency,
  counter
};
