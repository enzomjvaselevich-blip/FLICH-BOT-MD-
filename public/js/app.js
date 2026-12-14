(function () {
  const html = document.documentElement;
  const themeBtn = document.getElementById("theme-btn");
  const saved = localStorage.getItem("tema");
  if (saved === "light" || saved === "dark") html.dataset.theme = saved;

  function paintTheme() {
    if (!themeBtn) return;
    themeBtn.textContent = html.dataset.theme === "light" ? "🌙" : "☀️";
  }

  if (themeBtn) {
    paintTheme();
    themeBtn.addEventListener("click", function () {
      html.dataset.theme = html.dataset.theme === "light" ? "dark" : "light";
      localStorage.setItem("tema", html.dataset.theme);
      paintTheme();
      toast(html.dataset.theme === "light" ? "Modo claro activado" : "Modo oscuro activado");
    });
  }

  const box = document.getElementById("toasts");
  window.toast = function (text, bad) {
    if (!box) return;
    const item = document.createElement("div");
    item.className = "toast " + (bad ? "bad" : "ok");
    item.textContent = text;
    box.appendChild(item);
    setTimeout(function () {
      item.remove();
    }, 3600);
  };

  window.copyText = function (text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () {
        toast("Copiado: " + text);
      }).catch(function () {
        toast("No se pudo copiar", true);
      });
      return;
    }
    const helper = document.createElement("textarea");
    helper.value = text;
    document.body.appendChild(helper);
    helper.select();
    document.execCommand("copy");
    helper.remove();
    toast("Copiado: " + text);
  };

  function getJSON(url) {
    return fetch(url, { headers: { Accept: "application/json" } }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) throw new Error(data.mensaje || "Error " + res.status);
        return data;
      });
    });
  }

  window.getJSON = getJSON;

  document.querySelectorAll("[data-copy]").forEach(function (node) {
    node.addEventListener("click", function (event) {
      event.preventDefault();
      copyText(node.getAttribute("data-copy"));
    });
  });

  const visits = document.getElementById("visits");
  if (visits) {
    getJSON("/api/visitas").then(function (data) {
      visits.textContent = data.resultado.visitas.toLocaleString("es");
    }).catch(function () {
      visits.textContent = "—";
    });
  }

  const state = {
    dot: document.getElementById("status-dot"),
    descargas: document.getElementById("stat-descargas"),
    solicitudes: document.getElementById("stat-solicitudes"),
    keys: document.getElementById("stat-keys"),
    tiempo: document.getElementById("stat-tiempo"),
    ytdlp: document.getElementById("stat-ytdlp")
  };

  function loadStatus() {
    getJSON("/api/status").then(function (data) {
      const info = data.resultado;
      if (state.dot) state.dot.textContent = "🟢 En línea";
      if (state.descargas) state.descargas.textContent = info.descargas.toLocaleString("es");
      if (state.solicitudes) state.solicitudes.textContent = info.solicitudes.toLocaleString("es");
      if (state.keys) state.keys.textContent = info.keys;
      if (state.tiempo) state.tiempo.textContent = info.tiempoActivo;
      if (state.ytdlp) state.ytdlp.textContent = info.ytdlp;
    }).catch(function () {
      if (state.dot) state.dot.textContent = "🔴 Sin respuesta";
    });
  }

  if (state.dot) {
    loadStatus();
    setInterval(loadStatus, 20000);
  }

  const form = document.getElementById("search-form");
  const input = document.getElementById("search-input");
  const results = document.getElementById("search-results");

  if (form && input && results) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const query = input.value.trim();
      if (query.length < 2) {
        toast("Escribe algo para buscar", true);
        return;
      }
      results.classList.add("show");
      results.textContent = "Buscando...";
      getJSON("/api/ytsearch?q=" + encodeURIComponent(query)).then(function (data) {
        results.textContent = "";
        const list = document.createElement("div");
        list.className = "grid";
        data.resultado.resultados.forEach(function (item) {
          const card = document.createElement("div");
          card.className = "card";
          const title = document.createElement("h3");
          title.textContent = item.titulo;
          const meta = document.createElement("p");
          meta.textContent = item.autor + " · " + item.duracion;
          const row = document.createElement("div");
          row.className = "row";
          const link = document.createElement("a");
          link.className = "btn ghost small";
          link.href = item.enlace;
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = "Ver en YouTube";
          const audio = document.createElement("a");
          audio.className = "btn primary small";
          audio.href = "/api/ytmp3?url=" + encodeURIComponent(item.enlace);
          audio.target = "_blank";
          audio.rel = "noopener";
          audio.textContent = "🎵 MP3";
          row.appendChild(link);
          row.appendChild(audio);
          card.appendChild(title);
          card.appendChild(meta);
          card.appendChild(row);
          list.appendChild(card);
        });
        results.appendChild(list);
      }).catch(function (error) {
        results.textContent = "😕 " + error.message;
      });
    });
  }

  const contact = document.getElementById("contact-form");
  if (contact) {
    contact.addEventListener("submit", function (event) {
      event.preventDefault();
      const data = {
        nombre: document.getElementById("contact-name").value,
        correo: document.getElementById("contact-mail").value,
        mensaje: document.getElementById("contact-msg").value
      };
      fetch("/contacto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      }).then(function (res) {
        return res.json();
      }).then(function (body) {
        if (body.status) {
          toast(body.resultado.mensaje);
          contact.reset();
        } else {
          toast(body.mensaje, true);
        }
      }).catch(function () {
        toast("No se pudo enviar el mensaje", true);
      });
    });
  }

  const verify = document.getElementById("verify-form");
  if (verify) {
    verify.addEventListener("submit", function (event) {
      event.preventDefault();
      const key = document.getElementById("verify-input").value.trim();
      const out = document.getElementById("verify-result");
      out.classList.add("show");
      out.textContent = "Verificando...";
      getJSON("/verificar-key?key=" + encodeURIComponent(key)).then(function (data) {
        out.textContent = "✅ Key válida\n" + JSON.stringify(data.resultado, null, 2);
      }).catch(function (error) {
        out.textContent = "❌ " + error.message;
      });
    });
  }

  document.querySelectorAll("[data-tab]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll("[data-tab]").forEach(function (other) {
        other.classList.remove("active");
      });
      tab.classList.add("active");
      document.querySelectorAll("[data-panel]").forEach(function (panel) {
        panel.classList.toggle("hidden", panel.getAttribute("data-panel") !== tab.getAttribute("data-tab"));
      });
    });
  });
})();
