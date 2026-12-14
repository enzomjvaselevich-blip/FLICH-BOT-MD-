const fs = require("fs");
const path = require("path");
const https = require("https");

const root = path.join(__dirname, "..");
const binDir = path.join(root, "bin");
const binary = path.join(binDir, "yt-dlp");

function assetName(arch) {
  return arch === "arm64" ? "yt-dlp_linux_aarch64" : "yt-dlp_linux";
}

function download(link, dest, left) {
  return new Promise(function (resolve, reject) {
    const request = https.get(link, { headers: { "User-Agent": "mi-api-setup" } }, function (res) {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && left > 0) {
        res.resume();
        return resolve(download(res.headers.location, dest, left - 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error("HTTP " + res.statusCode));
      }
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on("finish", function () {
        file.close(function () {
          resolve(true);
        });
      });
      file.on("error", reject);
      res.on("error", reject);
    });
    request.on("error", reject);
    request.setTimeout(120000, function () {
      request.destroy(new Error("tiempo de espera agotado"));
    });
  });
}

async function ensure() {
  if (process.platform !== "linux") return false;
  if (fs.existsSync(binary)) {
    try {
      fs.chmodSync(binary, 0o755);
    } catch (error) {
      return false;
    }
    return true;
  }
  try {
    fs.mkdirSync(binDir, { recursive: true });
    const url = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/" + assetName(process.arch);
    await download(url, binary, 5);
    fs.chmodSync(binary, 0o755);
    console.log("yt-dlp descargado en " + binary);
    return true;
  } catch (error) {
    try {
      fs.unlinkSync(binary);
    } catch (removeError) {
      console.log("No se pudo limpiar la descarga de yt-dlp");
    }
    console.log("Aviso: no se pudo descargar yt-dlp (" + error.message + ")");
    return false;
  }
}

if (require.main === module) {
  ensure();
}

module.exports = { ensure, binary, binDir };
