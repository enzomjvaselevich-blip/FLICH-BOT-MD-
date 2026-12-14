const crypto = require("crypto");
const cfg = require("./config");

const sessions = new Map();
const TTL = cfg.sessionMinutes * 60000;

function cookies(req) {
  const result = {};
  const header = req.headers.cookie || "";
  header.split(";").forEach(function (part) {
    const index = part.indexOf("=");
    if (index < 1) return;
    result[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  });
  return result;
}

function issue(role) {
  const token = crypto.randomBytes(24).toString("hex");
  const csrf = crypto.randomBytes(16).toString("hex");
  sessions.set(token, { role, csrf, expires: Date.now() + TTL });
  return { token, csrf };
}

function current(req) {
  const jar = cookies(req);
  const token = jar.miadmin;
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expires < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return { token, role: session.role, csrf: session.csrf };
}

function cookieHeader(token) {
  const secure = cfg.trustProxy ? "; Secure" : "";
  return "miadmin=" + token + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + Math.floor(TTL / 1000) + secure;
}

function start(req, res, role) {
  const session = issue(role);
  res.setHeader("X-CSRF", session.csrf);
  res.setHeader("Set-Cookie", cookieHeader(session.token));
  return session;
}

function stop(req, res) {
  const session = current(req);
  if (session) sessions.delete(session.token);
  res.setHeader("Set-Cookie", "miadmin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
}

function requireAdmin(req, res, next) {
  const session = current(req);
  if (!session) {
    if (req.path.startsWith("/api") || req.xhr || (req.headers.accept || "").includes("json")) {
      return res.status(401).json({ status: false, creator: cfg.creator, mensaje: "Sesión de admin no válida" });
    }
    return res.redirect("/admin?login=1");
  }
  req.session = session;
  next();
}

function csrf(req, res, next) {
  const session = current(req);
  const given = req.headers["x-csrf"] || (req.body && req.body._csrf);
  if (!session || !given || given !== session.csrf) {
    return res.status(403).json({ status: false, creator: cfg.creator, mensaje: "Token CSRF no válido" });
  }
  next();
}

function sameOrigin(req, res, next) {
  const origin = req.headers.origin || req.headers.referer;
  if (!origin) return next();
  try {
    const host = new URL(origin).host;
    if (host !== req.headers.host) {
      return res.status(403).json({ status: false, creator: cfg.creator, mensaje: "Origen no permitido" });
    }
  } catch (error) {
    return res.status(403).json({ status: false, creator: cfg.creator, mensaje: "Origen no válido" });
  }
  next();
}

module.exports = { cookies, issue, current, start, stop, requireAdmin, csrf, sameOrigin };
