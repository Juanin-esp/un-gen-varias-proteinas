function setupChat(d, A, B) {
  const status = document.getElementById("chat-status");
  const log = document.getElementById("chat-log");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-q");
  const send = document.getElementById("chat-send");
  const chips = document.getElementById("chips");
  const history = [];
  const rm = d.comparison.rmsd_confident ?? d.comparison.rmsd;
  const ideas = [
    `¿Por qué ${A.label} y ${B.label} hacen cosas distintas?`,
    `¿Qué significa un RMSD de ${rm} Å en este caso?`,
    `¿Con qué enfermedades se relaciona ${d.gene}?`,
  ];

  const add = (cls, text) => {
    const p = document.createElement("p");
    p.className = `msg ${cls}`;
    p.textContent = text;
    log.append(p);
    p.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return p;
  };
  const enable = on => {
    input.disabled = send.disabled = !on;
    chips.querySelectorAll("button").forEach(b => b.disabled = !on);
  };

  chips.innerHTML = ideas.map(() => "<button type=\"button\"></button>").join("");
  chips.querySelectorAll("button").forEach((b, i) => { b.textContent = ideas[i]; b.onclick = () => ask(ideas[i]); });
  enable(false);

  async function ask(q) {
    q = q.trim();
    if (!q) return;
    add("user", q);
    input.value = "";
    enable(false);
    const wait = add("wait", "Pensando…");
    try {
      const r = await fetch("api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gene: d.gene, question: q, history }),
      });
      const j = await r.json().catch(() => ({ error: `El servidor respondió ${r.status}.` }));
      wait.remove();
      if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
      add("bot", j.answer);
      history.push({ role: "user", content: q }, { role: "assistant", content: j.answer });
    } catch (e) {
      wait.remove();
      add("bot error", e.message.startsWith("Failed to fetch") ? "No hay conexión con el servidor de la demo." : e.message);
    }
    enable(true);
    input.focus();
  }

  form.addEventListener("submit", e => { e.preventDefault(); ask(input.value); });

  fetch("api/status").then(r => r.ok ? r.json() : Promise.reject())
    .then(s => {
      if (s.configured) {
        status.textContent = `Un bot con IA (Grok, modelo ${s.model}) responde con los datos de este gen. Puede equivocarse: las estructuras son predicciones.`;
        enable(true);
      } else {
        status.textContent = "El bot está listo, pero falta la clave de la API de Grok: pégala en el archivo .env y reinicia el servidor.";
      }
    })
    .catch(() => {
      status.textContent = "El bot funciona con el servidor de la demo (python3 server.py). En esta copia de la página solo puedes leer.";
    });
}
