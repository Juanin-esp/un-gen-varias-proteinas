// Cada gen tiene su paleta (campo "colors" de pipeline/catalog.json): a = izquierda, b = derecha, diff = lo que cambia
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (x, y, k) => hex(rgb(x).map((v, i) => v * k + rgb(y)[i] * (1 - k))); // k = cuánto de x
const light = c => rgb(c).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (x, y) => { const [p, q] = [light(x), light(y)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
// Acerca un color a otro hasta que se distinga lo suficiente sobre el fondo
const until = (c, toward, over, min) => { while (contrast(c, over) < min) c = mix(c, toward, 0.93); return c; };

const PAPER = { claro: "#FFFFFF", oscuro: "#0B1015" };
const isDark = () => document.documentElement.dataset.theme === "oscuro";

// Aplica la paleta a la página, según el modo, y devuelve los colores que necesitan los visores
function applyTheme(c) {
  const dark = isDark(), paper = PAPER[dark ? "oscuro" : "claro"], far = dark ? "#FFFFFF" : "#000000";
  // En oscuro los tonos profundos se perderían: la izquierda usa el tono vivo y la derecha, uno pálido
  const a = dark ? c.b : c.a, b = dark ? mix(c.b, "#FFFFFF", 0.42) : c.b;
  const t = {
    a, b, diff: dark ? until(c.diff, "#FFFFFF", paper, 5) : c.diff,
    bText: until(b, far, paper, 4.8), bg: mix(c.b, paper, 0.08), ink: dark ? "#EAF0F4" : mix(c.a, "#0A0F14", 0.3),
  };
  // Exón elegido: morado, salvo en los genes cuya paleta ya es violeta o rosada
  const [r, g, bl] = rgb(c.b);
  t.pick = bl > g * 1.15 && r > g * 0.9 ? "#0FA3A3" : "#8E5BD0";
  const deep = mix(c.a, "#0A0F14", 0.3);
  const vars = {
    main: c.a, "main-text": until(a, far, paper, 4.8), a: until(a, far, paper, 4.8), "a-fill": a, "a-solid": c.a,
    b: t.bText, "b-fill": b, "b-solid": until(c.b, "#000000", "#FFFFFF", 4.8),
    diff: t.diff, mist: t.bg, pick: t.pick, ink: t.ink, "on-diff": contrast(t.diff, "#FFFFFF") >= 4 ? "#FFFFFF" : deep,
  };
  for (const k in vars) document.documentElement.style.setProperty(`--${k}`, vars[k]);
  return t;
}

// Interruptor Claro / Oscuro. Cada página registra en onMode cómo repintar sus visores
const onMode = [];
function setupMode() {
  const btns = [...document.querySelectorAll("#mode button")];
  const mark = () => btns.forEach(b => b.setAttribute("aria-pressed", (b.dataset.mode === "oscuro") === isDark()));
  btns.forEach(b => {
    b.onclick = () => {
      document.documentElement.dataset.theme = b.dataset.mode;
      try { localStorage.setItem("modo", b.dataset.mode); } catch { /* sin almacenamiento */ }
      mark();
      onMode.forEach(f => f());
    };
  });
  mark();
}
