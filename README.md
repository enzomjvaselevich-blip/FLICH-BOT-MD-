# ⚡ Mi API

API web en Node.js + Express con descargadores, sistema de keys, dashboard y panel de admin.

## Qué incluye

- Landing con buscador, tarjetas, copiar rutas, contador de visitas y estado.
- Documentación en `/docs` y `/documentacion`.
- Dashboard en `/dashboard` con login por key.
- Panel de admin oculto en `/admin` con usuario, clave y key maestra.
- Keys con formato `MIAPI-XXXX-XXXX-XXXX-XXXX` de tipo free, premium y admin.
- Descargadores de TikTok, Instagram, Pinterest, Facebook y YouTube.
- Seguridad: límites por IP y por key, detección de bots, bloqueo de IPs, anti CSRF y anti XSS.

## Requisitos

- Node.js 18 o superior.
- `yt-dlp` instalado en el servidor.

Instalar `yt-dlp`:

```bash
pip install -U yt-dlp
```

También puedes descargar el binario y apuntar `YTDLP_PATH` a su ruta.

## Instalación

```bash
npm install
cp .env.example .env
npm start
```

Abre `http://localhost:3000`.

## Variables de entorno

| Variable | Para qué sirve |
| --- | --- |
| `PORT` | Puerto del servidor |
| `BASE_URL` | URL pública, para armar los enlaces de descarga |
| `ADMIN_USER` | Usuario del panel admin |
| `ADMIN_PASS` | Clave del panel admin |
| `MASTER_KEY` | Key maestra del panel y de `/generar-key` |
| `TRUST_PROXY` | `1` si estás detrás de un proxy (Render, Railway) |
| `YTDLP_PATH` | Ruta del ejecutable de yt-dlp |
| `MAX_FILE_MB` | Tamaño máximo por archivo |
| `FILE_TTL_MINUTES` | Minutos que vive un archivo en el servidor |
| `FREE_DAILY_LIMIT` | Límite diario de las keys free |
| `PREMIUM_DAILY_LIMIT` | Límite diario de las keys premium |
| `SESSION_MINUTES` | Duración de la sesión de admin |

## Rutas de la API

Formato de respuesta correcta:

```json
{ "status": true, "creator": "Mi API", "resultado": {}, "tiempo": "120ms" }
```

Formato de error:

```json
{ "status": false, "creator": "Mi API", "mensaje": "El enlace no es válido" }
```

| Ruta | Parámetro | Qué hace |
| --- | --- | --- |
| `/api/tiktok` | `url` | Video de TikTok |
| `/api/instagram` | `url` | Reels y publicaciones |
| `/api/pinterest` | `url` | Pin de Pinterest |
| `/api/facebook` | `url` | Video de Facebook |
| `/api/youtube-video` | `url` | Video en MP4 |
| `/api/youtube-audio` | `url` | Audio en MP3 |
| `/api/ytmp3` | `url` | Audio en MP3 |
| `/api/ytmp4` | `url` | Video en MP4 |
| `/api/ytsearch` | `q` | 10 resultados de YouTube |
| `/api/status` | — | Estado del servidor |
| `/api/visitas` | — | Cuenta una visita |

La key se manda con `?key=` o con el encabezado `X-API-Key`. Sin key también funciona, con límite más bajo.

## Rutas de keys

- `GET /generar-key?master=TU_KEY_MAESTRA&tipo=free&dias=30` (también vale la sesión de admin).
- `GET /verificar-key?key=MIAPI-XXXX-XXXX-XXXX-XXXX`.

## Panel de admin

Entra a `/admin` y usa `ADMIN_USER`, `ADMIN_PASS` y `MASTER_KEY`. Desde ahí puedes crear keys, pausarlas, borrarlas, bloquear IPs y ver los registros.

## Publicar

### Render

1. Crea un Web Service desde el repositorio.
2. Build command: `npm install`.
3. Start command: `npm start`.
4. Agrega las variables de entorno y `TRUST_PROXY=1`.
5. Añade `yt-dlp` con un Build Command de `npm install && pip install -U yt-dlp`.

### Railway

1. Nuevo proyecto desde el repositorio.
2. Variables de entorno iguales a `.env.example`.
3. Start command: `npm start`.

### VPS

```bash
sudo apt update
sudo apt install -y nodejs npm python3-pip ffmpeg
pip3 install -U yt-dlp
npm install
npm start
```

Puedes mantenerlo vivo con `pm2 start index.js --name mi-api`.

## Datos y archivos

- `data/db.json`: keys, visitas, métricas, bloqueos y registros.
- `downloads/`: archivos temporales. Se borran solos después de `FILE_TTL_MINUTES`.

Las dos carpetas están en `.gitignore`.

## Aviso

Descarga solo contenido propio o con permiso. Cada plataforma tiene sus términos de uso.
