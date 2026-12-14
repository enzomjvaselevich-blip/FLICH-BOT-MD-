(function () {
  const form = document.getElementById("tester-form");
  if (!form) return;
  const route = document.getElementById("tester-route");
  const input = document.getElementById("tester-input");
  const keyBox = document.getElementById("tester-key");
  const out = document.getElementById("tester-result");
  const badge = document.getElementById("tester-time");
  const copyBtn = document.getElementById("tester-copy");
  let last = "";

  function currentParam() {
    const option = route.options[route.selectedIndex];
    return option ? option.getAttribute("data-param") : "url";
  }

  function paintHint() {
    if (currentParam() === "q") {
      input.placeholder = "Escribe el nombre de la canción o del video";
    } else {
      input.placeholder = "Pega el enlace del video o de la música";
    }
  }

  function paint(text) {
    out.classList.add("show");
    out.textContent = text;
  }

  function say(text, bad) {
    if (window.toast) toast(text, bad);
  }

  route.addEventListener("change", paintHint);
  paintHint();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) {
      say("Pon un enlace o una búsqueda", true);
      return;
    }
    const param = currentParam();
    let url = "/api/" + route.value + "?" + param + "=" + encodeURIComponent(value);
    const key = keyBox.value.trim();
    if (key) url += "&key=" + encodeURIComponent(key);
    const started = Date.now();
    last = "";
    paint("Consultando la API...");
    badge.textContent = "consultando";
    badge.className = "badge off";
    fetch(url, { headers: { Accept: "application/json" } })
      .then(function (res) {
        return res.text().then(function (text) {
          const ms = Date.now() - started;
          badge.textContent = "HTTP " + res.status + " · " + (ms / 1000).toFixed(2) + "s";
          badge.className = "badge " + (res.ok ? "ok" : "off");
          let pretty = text;
          try {
            pretty = JSON.stringify(JSON.parse(text), null, 2);
          } catch (error) {
            pretty = text;
          }
          last = pretty;
          paint(pretty);
          if (res.ok) say("Respuesta lista en " + (ms / 1000).toFixed(2) + "s");
        });
      })
      .catch(function () {
        badge.textContent = "sin respuesta";
        badge.className = "badge off";
        paint("No se pudo consultar la API. Revisa tu conexión.");
        say("No se pudo consultar la API", true);
      });
  });

  copyBtn.addEventListener("click", function () {
    if (!last) {
      say("Primero prueba una ruta", true);
      return;
    }
    if (window.copyText) copyText(last);
  });
})();
