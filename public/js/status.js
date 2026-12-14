(function () {
  const table = document.getElementById("status-table");
  const title = document.getElementById("state-title");
  if (!table || !window.getJSON) return;

  const labels = [
    ["servidor", "Servidor"],
    ["ytdlp", "Motor de descargas"],
    ["tiempoActivo", "Tiempo activo"],
    ["visitas", "Visitas"],
    ["solicitudes", "Solicitudes"],
    ["descargas", "Descargas"],
    ["errores", "Errores"],
    ["ipsBloqueadas", "IPs bloqueadas"],
    ["keys", "Keys"],
    ["memoria", "Memoria"]
  ];

  function load() {
    window.getJSON("/api/status").then(function (data) {
      const info = data.resultado;
      title.textContent = "🟢 Todo funcionando";
      table.textContent = "";
      labels.forEach(function (pair) {
        const row = document.createElement("tr");
        const head = document.createElement("th");
        head.textContent = pair[1];
        const cell = document.createElement("td");
        cell.textContent = String(info[pair[0]]);
        row.appendChild(head);
        row.appendChild(cell);
        table.appendChild(row);
      });
    }).catch(function () {
      title.textContent = "🔴 Sin respuesta";
    });
  }

  load();
  setInterval(load, 15000);
})();
