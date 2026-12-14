(function () {
  let csrf = "";

  const login = document.getElementById("admin-login");
  const panel = document.getElementById("admin-panel");
  const logout = document.getElementById("admin-logout");
  const keyForm = document.getElementById("key-form");
  const keysBody = document.getElementById("keys-body");
  const logsBody = document.getElementById("logs-body");
  const blacklistBody = document.getElementById("blacklist-body");
  const blackForm = document.getElementById("black-form");
  const keyResult = document.getElementById("key-result");

  function request(url, options) {
    const opts = options || {};
    opts.headers = Object.assign({ "Content-Type": "application/json", Accept: "application/json" }, opts.headers || {});
    if (csrf && opts.method && opts.method !== "GET") opts.headers["X-CSRF"] = csrf;
    return fetch(url, opts).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) throw new Error(data.mensaje || "Error " + res.status);
        return data;
      });
    });
  }

  function showLogin() {
    panel.classList.add("hidden");
    login.classList.remove("hidden");
  }

  function showPanel() {
    login.classList.add("hidden");
    panel.classList.remove("hidden");
    refreshAll();
  }

  function loadMe() {
    return request("/admin/api/me").then(function (data) {
      csrf = data.resultado.csrf;
      showPanel();
      return true;
    }).catch(function () {
      showLogin();
      return false;
    });
  }

  function loadStats() {
    request("/admin/api/stats").then(function (data) {
      const r = data.resultado;
      document.getElementById("a-visitas").textContent = r.visitas;
      document.getElementById("a-solicitudes").textContent = r.solicitudes;
      document.getElementById("a-descargas").textContent = r.descargas;
      document.getElementById("a-errores").textContent = r.errores;
      document.getElementById("a-bloqueos").textContent = r.bloqueos;
      document.getElementById("a-keys").textContent = r.activas + " / " + r.keys;
      document.getElementById("a-ips").textContent = r.bloqueadas;
      document.getElementById("a-memoria").textContent = r.memoria;
      document.getElementById("a-tiempo").textContent = r.tiempoActivo;
    }).catch(function (error) {
      toast(error.message, true);
    });
  }

  function typeBadge(type) {
    const span = document.createElement("span");
    span.className = "badge " + type;
    span.textContent = type;
    return span;
  }

  function loadKeys() {
    request("/admin/api/keys").then(function (data) {
      keysBody.textContent = "";
      if (!data.resultado.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 6;
        cell.textContent = "Todavía no hay keys";
        row.appendChild(cell);
        keysBody.appendChild(row);
        return;
      }
      data.resultado.forEach(function (item) {
        const row = document.createElement("tr");

        const keyCell = document.createElement("td");
        const keyCode = document.createElement("code");
        keyCode.textContent = item.key;
        keyCode.className = "inline";
        keyCell.appendChild(keyCode);

        const typeCell = document.createElement("td");
        typeCell.appendChild(typeBadge(item.tipo));

        const nameCell = document.createElement("td");
        nameCell.textContent = item.nombre;

        const useCell = document.createElement("td");
        useCell.textContent = item.usosHoy + " / " + (item.limiteDiario || "∞");

        const expCell = document.createElement("td");
        expCell.textContent = item.expira ? new Date(item.expira).toLocaleDateString("es") : "nunca";

        const actionCell = document.createElement("td");
        const toggle = document.createElement("button");
        toggle.className = "btn ghost small";
        toggle.textContent = item.activa ? "⏸️ Pausar" : "▶️ Activar";
        toggle.addEventListener("click", function () {
          request("/admin/api/keys/revoke", {
            method: "POST",
            body: JSON.stringify({ key: item.key, accion: item.activa ? "revocar" : "activar" })
          }).then(function () {
            toast(item.activa ? "Key pausada" : "Key activada");
            loadKeys();
          }).catch(function (error) {
            toast(error.message, true);
          });
        });
        const del = document.createElement("button");
        del.className = "btn ghost small";
        del.textContent = "🗑️";
        del.addEventListener("click", function () {
          request("/admin/api/keys?key=" + encodeURIComponent(item.key), { method: "DELETE" }).then(function () {
            toast("Key eliminada");
            loadKeys();
          }).catch(function (error) {
            toast(error.message, true);
          });
        });
        actionCell.appendChild(toggle);
        actionCell.appendChild(del);

        row.appendChild(keyCell);
        row.appendChild(typeCell);
        row.appendChild(nameCell);
        row.appendChild(useCell);
        row.appendChild(expCell);
        row.appendChild(actionCell);
        keysBody.appendChild(row);
      });
    }).catch(function (error) {
      toast(error.message, true);
    });
  }

  function loadLogs() {
    request("/admin/api/logs").then(function (data) {
      logsBody.textContent = "";
      data.resultado.forEach(function (item) {
        const row = document.createElement("tr");
        [item.time, item.ip, item.method, item.route, String(item.status), item.note].forEach(function (value) {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        });
        logsBody.appendChild(row);
      });
    }).catch(function () {
      return;
    });
  }

  function loadBlacklist() {
    request("/admin/api/blacklist").then(function (data) {
      blacklistBody.textContent = "";
      if (!data.resultado.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 2;
        cell.textContent = "No hay IPs bloqueadas";
        row.appendChild(cell);
        blacklistBody.appendChild(row);
        return;
      }
      data.resultado.forEach(function (ip) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.textContent = ip;
        const action = document.createElement("td");
        const btn = document.createElement("button");
        btn.className = "btn ghost small";
        btn.textContent = "Quitar";
        btn.addEventListener("click", function () {
          request("/admin/api/blacklist?ip=" + encodeURIComponent(ip), { method: "DELETE" }).then(function () {
            toast("IP desbloqueada");
            loadBlacklist();
          }).catch(function (error) {
            toast(error.message, true);
          });
        });
        action.appendChild(btn);
        row.appendChild(cell);
        row.appendChild(action);
        blacklistBody.appendChild(row);
      });
    }).catch(function () {
      return;
    });
  }

  function refreshAll() {
    loadStats();
    loadKeys();
    loadLogs();
    loadBlacklist();
  }

  if (login) {
    login.addEventListener("submit", function (event) {
      event.preventDefault();
      request("/admin/login", {
        method: "POST",
        body: JSON.stringify({
          usuario: document.getElementById("admin-user").value,
          clave: document.getElementById("admin-pass").value,
          maestra: document.getElementById("admin-master").value
        })
      }).then(function (data) {
        csrf = data.resultado.csrf;
        toast("Bienvenido al panel");
        showPanel();
      }).catch(function (error) {
        toast(error.message, true);
      });
    });
  }

  if (logout) {
    logout.addEventListener("click", function () {
      request("/admin/logout", { method: "POST" }).then(function () {
        csrf = "";
        showLogin();
        toast("Sesión cerrada");
      }).catch(function () {
        showLogin();
      });
    });
  }

  if (keyForm) {
    keyForm.addEventListener("submit", function (event) {
      event.preventDefault();
      request("/admin/api/keys", {
        method: "POST",
        body: JSON.stringify({
          tipo: document.getElementById("key-type").value,
          nombre: document.getElementById("key-name").value,
          dias: document.getElementById("key-days").value,
          limite: document.getElementById("key-limit").value
        })
      }).then(function (data) {
        keyResult.classList.add("show");
        keyResult.textContent = "✅ Key creada: " + data.resultado.key;
        window.copyText(data.resultado.key);
        loadKeys();
        loadStats();
      }).catch(function (error) {
        toast(error.message, true);
      });
    });
  }

  if (blackForm) {
    blackForm.addEventListener("submit", function (event) {
      event.preventDefault();
      request("/admin/api/blacklist", {
        method: "POST",
        body: JSON.stringify({ ip: document.getElementById("black-ip").value })
      }).then(function () {
        toast("IP bloqueada");
        document.getElementById("black-ip").value = "";
        loadBlacklist();
        loadStats();
      }).catch(function (error) {
        toast(error.message, true);
      });
    });
  }

  const refresh = document.getElementById("admin-refresh");
  if (refresh) refresh.addEventListener("click", refreshAll);

  loadMe();
})();
