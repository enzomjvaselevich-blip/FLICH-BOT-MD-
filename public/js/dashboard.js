(function () {
  const login = document.getElementById("dash-login-form");
  const loginBox = document.getElementById("dash-login");
  const keyInput = document.getElementById("dash-key");
  const panel = document.getElementById("dash-panel");
  const logout = document.getElementById("dash-logout");
  const info = document.getElementById("dash-info");
  const testForm = document.getElementById("test-form");
  const testRoute = document.getElementById("test-route");
  const testValue = document.getElementById("test-value");
  const testResult = document.getElementById("test-result");
  const testBox = document.getElementById("test-box");

  function currentKey() {
    return sessionStorage.getItem("mikey") || "";
  }

  function showError(text) {
    const note = document.getElementById("dash-error");
    note.textContent = text;
    note.classList.remove("hidden");
  }

  function fill(result) {
    info.textContent = "";
    const rows = [
      ["Key", result.key],
      ["Tipo", result.tipo],
      ["Nombre", result.nombre],
      ["Estado", result.activa ? "activa" : "inactiva"],
      ["Creada", new Date(result.creada).toLocaleString("es")],
      ["Expira", result.expira === null ? "sin caducidad" : result.expira],
      ["Usos totales", String(result.usos)],
      ["Límite diario", String(result.limiteDiario)],
      ["Usos hoy", String(result.usosHoy)],
      ["Restantes hoy", String(result.restantesHoy)]
    ];
    rows.forEach(function (pair) {
      const row = document.createElement("tr");
      const a = document.createElement("th");
      a.textContent = pair[0];
      const b = document.createElement("td");
      b.textContent = pair[1];
      row.appendChild(a);
      row.appendChild(b);
      info.appendChild(row);
    });
  }

  function loadPanel() {
    const key = currentKey();
    if (!key) {
      panel.classList.add("hidden");
      loginBox.classList.remove("hidden");
      return;
    }
    window.getJSON("/dashboard/api/key?key=" + encodeURIComponent(key)).then(function (data) {
      loginBox.classList.add("hidden");
      panel.classList.remove("hidden");
      document.getElementById("dash-error").classList.add("hidden");
      fill(data.resultado);
    }).catch(function (error) {
      sessionStorage.removeItem("mikey");
      loginBox.classList.remove("hidden");
      panel.classList.add("hidden");
      showError(error.message);
    });
  }

  if (login) {
    login.addEventListener("submit", function (event) {
      event.preventDefault();
      const key = keyInput.value.trim().toUpperCase();
      if (!key) return;
      sessionStorage.setItem("mikey", key);
      loadPanel();
    });
  }

  if (logout) {
    logout.addEventListener("click", function () {
      sessionStorage.removeItem("mikey");
      loadPanel();
    });
  }

  if (testForm) {
    testForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const key = currentKey();
      if (!key) return;
      const route = testRoute.value;
      const value = testValue.value.trim();
      if (!value) {
        toast("Escribe un enlace o una búsqueda", true);
        return;
      }
      const param = route === "ytsearch" ? "q=" : "url=";
      testBox.classList.add("show");
      testResult.textContent = "Consultando...";
      window.getJSON("/api/" + route + "?" + param + encodeURIComponent(value) + "&key=" + encodeURIComponent(key)).then(function (data) {
        testResult.textContent = JSON.stringify(data.resultado, null, 2);
        if (data.resultado && data.resultado.archivo) {
          const link = document.createElement("a");
          link.className = "btn primary small";
          link.href = data.resultado.archivo;
          link.textContent = "⬇️ Descargar archivo";
          link.target = "_blank";
          link.rel = "noopener";
          testResult.appendChild(document.createElement("br"));
          testResult.appendChild(link);
        }
      }).catch(function (error) {
        testResult.textContent = "❌ " + error.message;
      });
    });
  }

  loadPanel();
})();
