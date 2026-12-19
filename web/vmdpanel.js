// Panel "Modo VMD": las representaciones de VMD con la interfaz de la página. Usa ELEM y compañía de viewer.js.
const DRAWS = [["NewCartoon", "Cinta"], ["Tube", "Tubo"], ["Licorice", "Varillas"], ["CPK", "Bolas"], ["VDW", "Esferas"], ["Lines", "Líneas"], ["Surf", "Superficie"]];
const COLORS = [["iso", "Isoforma", "Molecule"], ["name", "Elemento", "Name"], ["restype", "Residuo", "ResType"], ["ss", "Estructura", "Secondary Structure"], ["beta", "Confianza", "Beta"], ["index", "Posición", "Index"]];

function setupVmd(d, state, apply, clip) {
  const form = $("vmd"), out = $("v-out"), [A, B] = d.isoforms;
  const say = (text, bad) => { out.className = bad ? "bad" : ""; out.textContent = text; };
  const only = d.comparison.only_in, differs = only[A.label].length + only[B.label].length > 0;
  const KEYS = {
    iso: [["var(--a-fill)", A.label], ["var(--b-fill)", B.label], ["var(--diff)", "Lo que cambia"]],
    name: [[ELEM.C, "Carbono"], [ELEM.N, "Nitrógeno"], [ELEM.O, "Oxígeno"], [ELEM.S, "Azufre"]],
    restype: [["#FF5C5C", "Ácido (−)"], ["#5B7CFF", "Básico (+)"], ["#43B97F", "Polar"], ["#A9B8B0", "Hidrofóbico"]],
    ss: [["#8E3FB0", "Hélice"], ["#E0A100", "Lámina"], ["#9AA9B2", "Suelto"]],
    beta: [["#2F6BFF", "Muy alta"], ["#65CBF3", "Alta"], ["#FFDB13", "Baja"], ["#FF7D45", "Muy baja"]],
    index: [["linear-gradient(90deg, hsl(240,70%,45%), hsl(120,70%,45%), hsl(0,70%,45%))", "Del inicio al final"]],
  };
  const views = [
    ["todo", "Todo", "all", "NewCartoon", "iso"],
    ...(differs ? [["resaltar", "Lo que cambia", "cambia", "Licorice", "name"], ["vecinos", "Vecinos a 4 Å", "same residue as (within 4 of cambia)", "Licorice", "restype"]] : []),
    ["nitrogeno", "Nitrógenos", "element N", "VDW", "name"], ["carga", "Con carga", "charged", "CPK", "restype"],
    ["agua", "Hidrofóbicos", "hydrophobic", "Licorice", "restype"], ["espiral", "Hélices", "helix", "NewCartoon", "ss"],
    ["confianza", "Predicción confiable", "beta > 70", "NewCartoon", "beta"],
  ];
  const input = $("v-sel"), draws = {}, colors = {};

  function mark() {
    for (const k in draws) draws[k].setAttribute("aria-pressed", k === state.draw);
    for (const k in colors) colors[k].setAttribute("aria-pressed", k === state.color);
    [...$("v-chips").children].forEach((b, i) => b.setAttribute("aria-pressed", views[i][2] === state.sel && views[i][3] === state.draw && views[i][4] === state.color));
    $("v-scale").replaceChildren(...KEYS[state.color].map(([c, name]) => {
      const s = el("span", "", name), i = el("i", state.color === "index" ? "wide" : "");
      i.style.background = c;
      s.prepend(i);
      return s;
    }));
  }
  // Aplica el cambio; si la selección no es válida, todo queda como estaba
  function run(change) {
    const before = { ...state };
    Object.assign(state, change);
    try {
      const n = apply();
      say(`${A.label}: ${n[0]} átomos · ${B.label}: ${n[1]} átomos` + (/\bcambia\b/.test(state.sel) ? `. "cambia" son los residuos propios de cada forma.` : ""));
    } catch (e) {
      Object.assign(state, before);
      say(e.message, true);
    }
    mark();
  }
  const button = (root, content, title, change) => {
    const b = el("button");
    b.type = "button";
    b.title = title;
    b.append(...content);
    b.onclick = () => { if (change.sel) input.value = change.sel; run(change); };
    root.append(b);
    return b;
  };
  DRAWS.forEach(([key, name]) => { draws[key] = button($("v-draw"), [icon(key), name], `En VMD: ${key}`, { draw: key }); });
  COLORS.forEach(([key, name, vmd]) => {
    const sw = el("i", "swatch"), cs = KEYS[key].map(k => k[0]);
    sw.style.background = key === "index" ? cs[0] : `conic-gradient(${cs.map((c, i) => `${c} ${i * 360 / cs.length}deg ${(i + 1) * 360 / cs.length}deg`).join(", ")})`;
    colors[key] = button($("v-color"), [sw, name], `En VMD: ${vmd}`, { color: key });
  });
  views.forEach(([ico, name, sel, draw, color]) => button($("v-chips"), [icon(ico), name], `Selección: ${sel}`, { sel, draw, color }));

  form.onsubmit = e => { e.preventDefault(); run({ sel: input.value.trim() || "all" }); };
  $("v-clip").oninput = e => { e.target.style.setProperty("--p", `${e.target.value}%`); state.clip = Number(e.target.value); clip(); };
  $("vmd-toggle").onclick = () => {
    form.hidden = !form.hidden;
    $("vmd-toggle").setAttribute("aria-expanded", !form.hidden);
    if (!form.hidden) run({});
  };

  // Solo aparece si server.py corre en esta computadora y encontró VMD
  const open = $("vmd-open");
  fetch("api/status").then(r => r.ok ? r.json() : {}).then(s => { open.hidden = !s.vmd; }).catch(() => {});
  open.onclick = async () => {
    open.disabled = true;
    try {
      const r = await fetch("api/vmd", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gene: d.gene }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      say("Abriendo VMD. La ventana puede tardar unos segundos.");
    } catch (e) { say(e.message, true); }
    open.disabled = false;
  };
}
