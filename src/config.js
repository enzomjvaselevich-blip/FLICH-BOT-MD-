const path = require("path");
require("dotenv").config();

const root = path.join(__dirname, "..");

module.exports = {
  root,
  port: Number(process.env.PORT || 3000),
  creator: process.env.CREATOR || "Mi API",
  baseUrl: (process.env.BASE_URL || "").replace(/\/$/, ""),
  adminUser: process.env.ADMIN_USER || "admin",
  adminPass: process.env.ADMIN_PASS || "cambia-esta-clave",
  masterKey: process.env.MASTER_KEY || "MIAPI-MASTER-0000-0000-0000",
  trustProxy: process.env.TRUST_PROXY === "1",
  ytdlpPath: process.env.YTDLP_PATH || "yt-dlp",
  maxFileMb: Number(process.env.MAX_FILE_MB || 200),
  fileTtlMinutes: Number(process.env.FILE_TTL_MINUTES || 30),
  freeDailyLimit: Number(process.env.FREE_DAILY_LIMIT || 50),
  premiumDailyLimit: Number(process.env.PREMIUM_DAILY_LIMIT || 500),
  sessionMinutes: Number(process.env.SESSION_MINUTES || 120),
  dataDir: path.join(root, "data"),
  downloadDir: path.join(root, "downloads"),
  publicDir: path.join(root, "public")
};
