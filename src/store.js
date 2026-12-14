const fs = require("fs");
const path = require("path");
const cfg = require("./config");

const dbFile = path.join(cfg.dataDir, "db.json");

function empty() {
  return {
    visits: 0,
    stats: { requests: 0, downloads: 0, errors: 0, blocked: 0 },
    keys: [],
    logs: [],
    blacklist: [],
    bans: {},
    usage: {},
    startedAt: new Date().toISOString()
  };
}

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(dbFile, "utf8"));
    const base = empty();
    for (const field of Object.keys(base)) {
      if (raw[field] === undefined) raw[field] = base[field];
    }
    return raw;
  } catch (error) {
    return empty();
  }
}

const db = load();

function save() {
  try {
    fs.mkdirSync(cfg.dataDir, { recursive: true });
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
    return true;
  } catch (error) {
    return false;
  }
}

function addVisit() {
  db.visits += 1;
  save();
  return db.visits;
}

function stat(field, amount) {
  db.stats[field] = (db.stats[field] || 0) + (amount === undefined ? 1 : amount);
  save();
}

function log(entry) {
  db.logs.unshift({
    time: new Date().toISOString(),
    ip: entry.ip || "",
    method: entry.method || "",
    route: entry.route || "",
    status: entry.status || "",
    note: entry.note || ""
  });
  if (db.logs.length > 400) db.logs.length = 400;
  save();
}

function isBlacklisted(ip) {
  return db.blacklist.includes(ip);
}

function blacklist(ip) {
  const clean = String(ip || "").trim();
  if (!clean || db.blacklist.includes(clean)) return false;
  db.blacklist.push(clean);
  save();
  return true;
}

function unblacklist(ip) {
  const clean = String(ip || "").trim();
  const before = db.blacklist.length;
  db.blacklist = db.blacklist.filter(function (item) {
    return item !== clean;
  });
  save();
  return db.blacklist.length !== before;
}

function ban(ip, minutes) {
  const clean = String(ip || "").trim();
  if (!clean) return;
  db.bans[clean] = Date.now() + Math.max(1, minutes) * 60000;
  save();
}

function banLeft(ip) {
  const until = db.bans[String(ip || "").trim()];
  if (!until) return 0;
  const left = until - Date.now();
  if (left <= 0) {
    delete db.bans[ip];
    save();
    return 0;
  }
  return left;
}

function usageOf(key) {
  const today = new Date().toISOString().slice(0, 10);
  const current = db.usage[key];
  if (!current || current.day !== today) return { day: today, count: 0 };
  return current;
}

function useKey(key) {
  const current = usageOf(key);
  current.count += 1;
  db.usage[key] = current;
  save();
  return current.count;
}

module.exports = {
  data: function () {
    return db;
  },
  save,
  addVisit,
  stat,
  log,
  isBlacklisted,
  blacklist,
  unblacklist,
  ban,
  banLeft,
  usageOf,
  useKey
};
