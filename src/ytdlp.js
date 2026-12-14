const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const cfg = require("./config");

function binary() {
  if (cfg.ytdlpPath) return cfg.ytdlpPath;
  const local = path.join(cfg.root, "bin", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
  if (fs.existsSync(local)) return local;
  return "yt-dlp";
}

function commonArgs() {
  const args = [];
  if (cfg.cookiesFile && fs.existsSync(cfg.cookiesFile)) args.push("--cookies", cfg.cookiesFile);
  if (cfg.ffmpegPath) args.push("--ffmpeg-location", cfg.ffmpegPath);
  if (cfg.ytdlpArgs) args.push.apply(args, cfg.ytdlpArgs.split(/\s+/).filter(Boolean));
  return args;
}

function clean(text) {
  return String(text || "")
    .split("\n")
    .filter(function (line) {
      return line.trim() && !line.startsWith("WARNING") && !line.startsWith("[");
    })
    .join(" ")
    .slice(0, 300);
}

function run(args, timeoutMs) {
  return new Promise(function (resolve, reject) {
    let child;
    try {
      child = spawn(binary(), commonArgs().concat(args), { windowsHide: true });
    } catch (error) {
      return reject(new Error("No se pudo iniciar yt-dlp. Revisa YTDLP_PATH"));
    }
    let out = "";
    let err = "";
    let settled = false;
    const timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      reject(new Error("La descarga tardó demasiado. Intenta con otro enlace"));
    }, timeoutMs);
    child.stdout.on("data", function (chunk) {
      if (out.length < 8000000) out += chunk.toString();
    });
    child.stderr.on("data", function (chunk) {
      if (err.length < 200000) err += chunk.toString();
    });
    child.on("error", function (error) {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (error.code === "ENOENT") return reject(new Error("yt-dlp no está instalado en el servidor"));
      reject(new Error("No se pudo ejecutar yt-dlp"));
    });
    child.on("close", function (code) {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (code === 0) return resolve(out);
      reject(new Error(clean(err) || "yt-dlp no pudo procesar el enlace"));
    });
  });
}

async function info(url, timeoutMs) {
  const out = await run(["--dump-single-json", "--no-playlist", "--no-warnings", "--quiet", url], timeoutMs || 90000);
  try {
    return JSON.parse(out);
  } catch (error) {
    throw new Error("No se pudo leer la información del enlace");
  }
}

function available() {
  return new Promise(function (resolve) {
    let child;
    try {
      child = spawn(binary(), ["--version"], { windowsHide: true });
    } catch (error) {
      return resolve(false);
    }
    child.on("error", function () {
      resolve(false);
    });
    child.on("close", function (code) {
      resolve(code === 0);
    });
  });
}

module.exports = { run, info, available, binary };
