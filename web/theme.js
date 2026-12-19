// Cada gen tiene su paleta (campo "colors" de pipeline/catalog.json): a = izquierda, b = derecha, diff = lo que cambia
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (x, y, k) => hex(rgb(x).map((v, i) => v * k + rgb(y)[i] * (1 - k))); // k = cuánto de x
const light = c => rgb(c).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (x, y) => { const [p, q] = [light(x), light(y)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };

// Aplica la paleta a la página y devuelve los colores que necesitan los visores
function applyTheme(c) {
  let bText = c.b;
  while (contrast(bText, "#FFFFFF") < 4.8) bText = mix(bText, "#000000", 0.93);
  const t = { ...c, bText, bg: mix(c.b, "#FFFFFF", 0.08), ink: mix(c.a, "#0A0F14", 0.3) };
  const vars = {
    main: c.a, a: c.a, b: bText, "b-fill": c.b, diff: c.diff, mist: t.bg, ink: t.ink,
    "on-diff": contrast(c.diff, "#FFFFFF") >= 4 ? "#FFFFFF" : t.ink,
  };
  for (const k in vars) document.documentElement.style.setProperty(`--${k}`, vars[k]);
  return t;
}
