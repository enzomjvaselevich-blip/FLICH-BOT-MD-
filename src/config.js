const fs = require("fs");
const path = require("path");
require("dotenv").config();

const root = path.join(__dirname, "..");

function dataDir() {
  const custom = String(process.env.DATA_DIR || "").trim();
  if (!custom) return path.join(root, "data");
  return path.isAbsolute(custom) ? custom : path.join(root, custom);
}

function ffmpegPath() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const found = require("ffmpeg-static");
    if (found && fs.existsSync(found)) return found;
  } catch (error) {
    return "";
  }
  return "";
}

module.exports = {
  root,
  port: Number(process.env.PORT || 3000),
  creator: process.env.CREATOR || "Mi API",
  baseUrl: (process.env.BASE_URL || "").replace(/\/$/, ""),
  adminUser: process.env.ADMIN_USER || "admin",
  adminPass: process.env.ADMIN_PASS || "cambia-esta-clave",
  masterKey: process.env.MASTER_KEY || "MIAPI-MASTER-0000-0000-0000",
  trustProxy: process.env.TRUST_PROXY === "1" || Boolean(process.env.RENDER),
  ytdlpPath: String(process.env.YTDLP_PATH || "").trim(),
  ytdlpArgs: String(process.env.YTDLP_EXTRA_ARGS || "").trim(),
  ffmpegPath: ffmpegPath(),
  cookiesFile: String(process.env.YTDLP_COOKIES_FILE || "").trim(),
  maxFileMb: Number(process.env.MAX_FILE_MB || 200),
  fileTtlMinutes: Number(process.env.FILE_TTL_MINUTES || 30),
  freeDailyLimit: Number(process.env.FREE_DAILY_LIMIT || 50),
  premiumDailyLimit: Number(process.env.PREMIUM_DAILY_LIMIT || 500),
  sessionMinutes: Number(process.env.SESSION_MINUTES || 120),
  dataDir: dataDir(),
  downloadDir: path.join(root, "downloads"),
  publicDir: path.join(root, "public")
};
