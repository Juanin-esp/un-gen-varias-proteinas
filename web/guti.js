// Guti, la mesa de ayuda: explica cada sección al bajar, hace el recorrido guiado y responde preguntas.
// stops: [id, título, explicación] en el orden de la página. answers: [pregunta, respuesta, palabras que la activan],
// de lo más específico a lo más general; funcionan sin internet. gene() dice de qué gen hablar con la IA.
// En la copia publicada en GitHub Pages la IA vive en otro servidor; en la demo local, en el mismo
const GUTI_API = location.hostname.endsWith(".github.io") ? "https://tsachi-bio-3d.onrender.com/api/" : "api/";

function setupGuti({ stops, answers, gene }) {
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, onclick, ico) => { const b = make("button", cls); b.type = "button"; if (ico) b.append(icon(ico)); if (text) b.append(text); b.onclick = onclick; return b; };
  const face = cls => { const i = make("img", cls); i.src = "img/guti.png"; i.alt = ""; i.width = i.height = 320; return i; };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const at = id => document.getElementById(id);
  const live = () => stops.filter(([id]) => at(id) && at(id).getClientRects().length);
  let talks = true, ai = false, now = stops[0], tour = -1, timer = 0;
  try { talks = localStorage.getItem("guti") !== "callado"; } catch { /* sin almacenamiento */ }
  const seen = new Set([stops[0][0]]), history = [];

  /* ---------- piezas ---------- */
  const root = make("aside", "guti");
  root.setAttribute("aria-label", "Guti, mesa de ayuda");

  const ball = btn("guti-ball", "", () => toggle(panel.hidden));
  ball.append(make("span", "", "¿Necesitas ayuda?"), face());
  ball.setAttribute("aria-label", "¿Necesitas ayuda? Abrir a Guti");
  ball.setAttribute("aria-expanded", "false");
  ball.setAttribute("aria-controls", "guti-panel");

  const bubble = make("div", "guti-say"), title = make("strong"), words = make("p"), acts = make("div", "guti-acts");
  bubble.setAttribute("role", "status");
  bubble.hidden = true;
  const hush = btn("guti-x", "", () => tour < 0 ? quiet() : endTour(), "cerrar");
  hush.setAttribute("aria-label", "Cerrar mensaje de Guti");
  bubble.append(hush, title, words, acts);

  const panel = make("section", "guti-panel");
  panel.id = "guti-panel";
  panel.tabIndex = -1;
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Mesa de ayuda de Guti");
  const head = make("header"), names = make("div"), close = btn("guti-x", "", () => toggle(false), "cerrar");
  close.setAttribute("aria-label", "Cerrar la mesa de ayuda");
  names.append(make("strong", "", "Guti"), make("span", "", "Mesa de ayuda"));
  head.append(face(), names, close);

  const here = make("p", "guti-here");
  const tools = make("div", "guti-tools");
  const voice = btn("", "Explicar al bajar", () => { talks = !talks; paintVoice(); }, "etiqueta");
  tools.append(btn("", "Hacer el recorrido", startTour, "recorrido"), voice);

  const log = make("div", "chat-log");
  log.setAttribute("aria-live", "polite");
  const chips = make("div", "chips");
  answers.forEach(([q]) => chips.append(btn("", q, () => ask(q))));
  const form = make("form"), label = make("label", "sr", "Tu pregunta"), input = make("input"), send = btn("", "", null, "enviar");
  input.id = "guti-q";
  label.htmlFor = input.id;
  input.autocomplete = "off";
  input.maxLength = 1000;
  input.placeholder = "Escribe tu pregunta";
  send.type = "submit";
  send.setAttribute("aria-label", "Preguntar");
  form.append(label, input, send);
  const status = make("p", "note");
  const body = make("div", "guti-body");
  body.append(here, tools, log, chips);
  panel.append(head, body, form, status);
  root.append(bubble, panel, ball);
  document.body.append(root);

  function paintVoice() {
    voice.setAttribute("aria-pressed", talks);
    try { localStorage.setItem("guti", talks ? "habla" : "callado"); } catch { /* sin almacenamiento */ }
  }
  paintVoice();

  /* ---------- globo ---------- */
  function say(head, text, buttons = [], ms = 0) {
    clearTimeout(timer);
    title.textContent = head;
    words.textContent = text;
    acts.replaceChildren(...buttons);
    acts.hidden = !buttons.length;
    bubble.hidden = false;
    root.classList.add("says");
    if (ms) timer = setTimeout(quiet, ms);
  }
  function quiet() {
    clearTimeout(timer);
    bubble.hidden = true;
    root.classList.remove("says");
  }
  function toggle(open) {
    if (open && tour >= 0) endTour();
    if (open) quiet();
    panel.hidden = !open;
    ball.setAttribute("aria-expanded", open);
    if (open) { follow(); panel.focus({ preventScroll: true }); body.scrollTop = body.scrollHeight; } else ball.focus({ preventScroll: true });
  }

  /* ---------- explicar al bajar ---------- */
  function follow() {
    const line = innerHeight * 0.55;
    now = live().reduce((found, s) => at(s[0]).getBoundingClientRect().top <= line ? s : found, stops[0]);
    here.replaceChildren(make("strong", "", now[1]), ` ${now[2]}`);
    if (tour >= 0 || !panel.hidden || !talks || seen.has(now[0])) return;
    seen.add(now[0]);
    say(now[1], now[2], [], 11000);
  }
  // Espera a que el desplazamiento se calme para no hablar de las secciones que solo se cruzan
  let rest = 0;
  addEventListener("scroll", () => { clearTimeout(rest); rest = setTimeout(follow, 180); }, { passive: true });
  follow();

  /* ---------- recorrido ---------- */
  const unlit = () => document.querySelectorAll(".lit").forEach(n => n.classList.remove("lit"));
  function startTour() {
    panel.hidden = true;
    ball.setAttribute("aria-expanded", "false");
    tour = 0;
    step(0);
  }
  function step(by) {
    const list = live();
    tour += by;
    if (tour >= list.length) return endTour();
    const [id, name, text] = list[tour], n = at(id);
    seen.add(id);
    unlit();
    n.classList.add("lit");
    n.scrollIntoView({ behavior: still ? "auto" : "smooth", block: n.offsetHeight < innerHeight * 0.4 ? "center" : "start" });
    const next = btn("go", tour === list.length - 1 ? "Terminar" : "Siguiente", () => step(1));
    const back = btn("", "Atrás", () => step(-1));
    back.disabled = !tour;
    say(`${tour + 1} de ${list.length}. ${name}`, text, [back, next]);
    next.focus({ preventScroll: true });
  }
  function endTour() {
    tour = -1;
    unlit();
    quiet();
    ball.focus({ preventScroll: true });
  }

  /* ---------- preguntas ---------- */
  const add = (cls, text) => {
    const p = make("p", `msg ${cls}`, text);
    log.append(p);
    body.scrollTop = p.offsetTop - 12;
    return p;
  };
  const plain = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const stored = q => answers.find(([title]) => title === q) || answers.find(([, , key]) => key.test(plain(q)));

  async function ask(q) {
    q = q.trim();
    if (!q || send.disabled) return;
    add("user", q);
    input.value = "";
    const known = stored(q);
    if (!ai || (known && known[0] === q)) {
      add("bot", known ? known[1] : "Esa no la tengo entre mis respuestas guardadas. Prueba con una de las preguntas de abajo o pulsa «Hacer el recorrido».");
      return;
    }
    send.disabled = true;
    const wait = add("wait", "Pensando…");
    try {
      const r = await fetch(`${GUTI_API}chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gene: gene(), question: q, history }),
      });
      const j = await r.json().catch(() => ({ error: `El servidor respondió ${r.status}.` }));
      if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
      add("bot", j.answer);
      history.push({ role: "user", content: q }, { role: "assistant", content: j.answer });
    } catch (e) {
      console.error(e);
      add("bot", known ? known[1] : "Ahora no puedo conectarme con la IA. Prueba con una de las preguntas de abajo.");
    }
    wait.remove();
    send.disabled = false;
  }
  form.onsubmit = e => { e.preventDefault(); ask(input.value); };

  status.textContent = "Respondo con respuestas guardadas. Información educativa, no es consejo médico.";
  // El servidor gratuito se duerme y tarda cerca de un minuto en despertar: se insiste unas veces
  const wake = left => fetch(`${GUTI_API}status`).then(r => r.ok ? r.json() : Promise.reject()).then(s => {
    ai = s.configured;
    if (ai) status.textContent = `Uso IA (Grok, modelo ${s.model}) y puedo equivocarme. No es consejo médico.`;
  }).catch(() => { if (left) setTimeout(wake, 15000, left - 1); /* mientras tanto quedan las respuestas guardadas */ });
  wake(GUTI_API === "api/" ? 0 : 6);

  addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (tour >= 0) endTour(); else if (!panel.hidden) toggle(false); else if (!bubble.hidden) quiet();
  });
  if (talks) say("Hola, soy Guti. ¿Necesitas ayuda?", "Te explico cada parte mientras bajas por la página.", [btn("", "Preguntar", () => toggle(true)), btn("go", "Hacer el recorrido", startTour)]);
}
