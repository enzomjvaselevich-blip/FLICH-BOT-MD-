const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cfg = require("./config");
const ytdlp = require("./ytdlp");

const HOSTS = {
  tiktok: ["tiktok.com", "vm.tiktok.com"],
  instagram: ["instagram.com", "instagr.am"],
  pinterest: ["pinterest.com", "pinterest.es", "pin.it", "pinterest.co"],
  facebook: ["facebook.com", "fb.watch", "fb.com"],
  youtube: ["youtube.com", "youtu.be", "music.youtube.com"]
};

function checkUrl(raw, name) {
  let url;
  try {
    url = new URL(String(raw || "").trim());
  } catch (error) {
    throw new Error("El enlace no es válido");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("El enlace debe empezar con http o https");
  const host = url.hostname.toLowerCase();
  const allowed = HOSTS[name];
  if (allowed && !allowed.some(function (item) { return host === item || host.endsWith("." + item); })) {
    throw new Error("El enlace no es de " + name + ". Revisa la URL");
  }
  return url.toString();
}

function sizeText(bytes) {
  if (!bytes) return "0 MB";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(2) + " MB";
}

function duration(seconds) {
  const total = Number(seconds || 0);
  if (!total) return "desconocida";
  const min = Math.floor(total / 60);
  const sec = Math.floor(total % 60);
  if (min >= 60) {
    const hours = Math.floor(min / 60);
    return hours + "h " + (min % 60) + "m";
  }
  return min + "m " + String(sec).padStart(2, "0") + "s";
}

function findFile(id) {
  try {
    return fs.readdirSync(cfg.downloadDir).find(function (name) {
      return name.startsWith(id + ".");
    }) || "";
  } catch (error) {
    return "";
  }
}

async function download(url, kind) {
  fs.mkdirSync(cfg.downloadDir, { recursive: true });
  const id = crypto.randomBytes(8).toString("hex");
  const args = ["--no-playlist", "--no-warnings", "--no-progress", "--max-filesize", cfg.maxFileMb + "M"];
  if (kind === "audio") {
    args.push("-x", "--audio-format", "mp3", "--audio-quality", "0");
  } else if (kind === "video") {
    args.push("-f", "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b", "--merge-output-format", "mp4");
  } else {
    args.push("-f", "bv*+ba/b", "--merge-output-format", "mp4");
  }
  await ytdlp.run(args.concat(["-o", path.join(cfg.downloadDir, id + ".%(ext)s"), url]), 240000);
  const name = findFile(id);
  if (!name) throw new Error("No se pudo guardar el archivo descargado");
  let bytes = 0;
  try {
    bytes = fs.statSync(path.join(cfg.downloadDir, name)).size;
  } catch (error) {
    throw new Error("No se pudo leer el archivo descargado");
  }
  const link = (cfg.baseUrl || "") + "/files/" + encodeURIComponent(name);
  return { archivo: link, tamano: sizeText(bytes), bytes, caduca: "en " + cfg.fileTtlMinutes + " minutos" };
}

function baseResult(data, file) {
  return {
    titulo: String(data.title || data.description || "sin título").slice(0, 140),
    autor: String(data.uploader || data.channel || data.creator || "desconocido").slice(0, 80),
    duracion: duration(data.duration),
    miniatura: data.thumbnail || "",
    vistas: data.view_count || 0,
    archivo: file.archivo,
    tamano: file.tamano,
    expira: file.caduca
  };
}

async function media(raw, name, kind) {
  const url = checkUrl(raw, name);
  const data = await ytdlp.info(url, 90000);
  if (data._type === "playlist" && Array.isArray(data.entries) && data.entries.length > 1) {
    throw new Error("El enlace tiene varios videos. Usa el enlace de un solo video");
  }
  const file = await download(url, kind);
  return baseResult(data, file);
}

async function details(raw) {
  const url = checkUrl(raw);
  const data = await ytdlp.info(url, 45000);
  if (data._type === "playlist" && Array.isArray(data.entries) && data.entries.length > 1) {
    throw new Error("El enlace tiene varios videos. Usa el enlace de un solo video");
  }
  const date = String(data.upload_date || "");
  return {
    titulo: String(data.title || data.description || "sin título").slice(0, 140),
    autor: String(data.uploader || data.channel || data.creator || "desconocido").slice(0, 80),
    duracion: duration(data.duration),
    miniatura: data.thumbnail || "",
    vistas: data.view_count || 0,
    publicado: date.length === 8 ? date.slice(0, 4) + "-" + date.slice(4, 6) + "-" + date.slice(6, 8) : "",
    enlace: data.webpage_url || url
  };
}

async function search(query) {
  const text = String(query || "").trim();
  if (!text) throw new Error("Falta el parámetro q con lo que quieres buscar");
  if (text.length > 120) throw new Error("La búsqueda es demasiado larga");
  const data = await ytdlp.info("ytsearch10:" + text, 60000);
  const items = (data.entries || []).map(function (item, index) {
    return {
      posicion: index + 1,
      titulo: String(item.title || "sin título").slice(0, 140),
      autor: String(item.uploader || item.channel || "desconocido").slice(0, 80),
      duracion: duration(item.duration),
      vistas: item.view_count || 0,
      miniatura: item.thumbnail || "",
      enlace: item.webpage_url || item.url || ""
    };
  });
  if (!items.length) throw new Error("No se encontraron resultados");
  return { busqueda: text, total: items.length, resultados: items };
}

module.exports = {
  checkUrl,
  download,
  details,
  search,
  tiktok: function (url) { return media(url, "tiktok", "video"); },
  instagram: function (url) { return media(url, "instagram", "video"); },
  pinterest: function (url) { return media(url, "pinterest", "video"); },
  facebook: function (url) { return media(url, "facebook", "video"); },
  youtubeVideo: function (url) { return media(url, "youtube", "video"); },
  youtubeAudio: function (url) { return media(url, "youtube", "audio"); }
};
