// Dos visores 3D sincronizados (3Dmol, WebGL) con controles al estilo de VMD. Usa $, el, C e inRanges de gene.js.
const ELEM = { C: "#5F7F86", N: "#5B7CFF", O: "#FF5C5C", S: "#D9A514", H: "#B9C4BE", P: "#C8A04A" };
const RESTYPE = r => "ASP GLU".includes(r) ? "#FF5C5C" : "ARG LYS HIS".includes(r) ? "#5B7CFF"
  : "SER THR ASN GLN TYR CYS GLY".includes(r) ? "#43B97F" : "#A9B8B0";
const PLDDT = b => b >= 90 ? "#2F6BFF" : b >= 70 ? "#65CBF3" : b >= 50 ? "#FFDB13" : "#FF7D45";
const STYLE = {
  NewCartoon: c => ({ cartoon: { colorfunc: c, arrows: true, thickness: 0.5 } }),
  Tube: c => ({ cartoon: { colorfunc: c, style: "trace", thickness: 0.6 } }),
  Licorice: c => ({ stick: { colorfunc: c, radius: 0.25 } }),
  CPK: c => ({ stick: { colorfunc: c, radius: 0.12 }, sphere: { colorfunc: c, scale: 0.25 } }),
  VDW: c => ({ sphere: { colorfunc: c } }),
  Lines: c => ({ line: { colorfunc: c } }),
};
const MAX_SURF = 8000; // átomos por lado; más, la superficie congela el navegador

function drawStructures(d, A, B, onlyA, onlyB) {
  const sides = [{ iso: A, only: onlyA, key: "a", box: $("view-a") }, { iso: B, only: onlyB, key: "b", box: $("view-b") }];
  if (!A.structure || !B.structure || !window.$3Dmol) {
    sides.forEach(s => { s.box.textContent = window.$3Dmol ? "Falta la estructura de una de las isoformas." : "No se pudo cargar el visor 3D."; });
    return;
  }
  const load = s => fetch(`data/${s.iso.structure.file}`).then(r => { if (!r.ok) throw new Error("No se pudo cargar la estructura."); return r.text(); });
  Promise.all(sides.map(load)).then(pdbs => {
    sides.forEach((s, i) => {
      s.v = $3Dmol.createViewer(s.box, { backgroundColor: C.bg });
      s.model = s.v.addModel(pdbs[i], "pdb");
      s.atoms = s.model.selectedAtoms({});
    });
    // Copia de la derecha en el visor izquierdo, para superponerlas (ya vienen alineadas)
    sides[0].ghost = sides[0].v.addModel(pdbs[1], "pdb");
    startViewers(d, A, sides);
  }).catch(e => {
    console.error(e);
    sides.forEach(s => { if (!s.v) s.box.textContent = e.message; });
  });
}

// Residuos propios de una isoforma, en la sintaxis de VMD
const changedIn = only => only.length ? `resid ${only.map(([s, e]) => `${s} to ${e}`).join(" ")}` : "none";

function startViewers(d, A, sides) {
  const state = { mark: true, sync: true, spin: false, overlay: false, exon: null, draw: "NewCartoon", color: "iso", sel: "all", clip: 0 };
  const EXON = "#8E5BD0"; // bloque de exón elegido en el diagrama

  const colorOf = s => {
    const base = {
      iso: () => C[s.key], name: a => ELEM[a.elem] || "#C49BFF", restype: a => RESTYPE(a.resn), beta: a => PLDDT(a.b),
      ss: a => a.ss === "h" ? "#8E3FB0" : a.ss === "s" ? "#E0A100" : "#9AA9B2",
      index: a => `hsl(${Math.round(240 - 240 * a.resi / s.iso.length)},70%,45%)`,
    }[state.color];
    const i = s.key === "b" ? 1 : 0, ex = state.exon;
    return a => ex && ex.i === i && ex.inicio <= a.resi && a.resi <= ex.fin ? EXON
      : state.mark && state.color === "iso" && inRanges(s.only, a.resi) ? C.diff : base(a);
  };

  // Aplica la representación y devuelve cuántos átomos quedaron en cada lado
  function apply() {
    const hits = sides.map(s => VMDSel.select(s.atoms, state.sel.replace(/\bcambia\b/g, `(${changedIn(s.only)})`))); // si el texto está mal, falla antes de cambiar nada
    const n = hits.map(h => h.reduce((x, y) => x + y, 0));
    if (state.draw === "Surf" && Math.max(...n) > MAX_SURF) {
      throw new Error(`Surf admite hasta ${MAX_SURF} átomos por lado. Reduce la selección, por ejemplo con "resid 1 to 100".`);
    }
    const keeps = sides.map((s, i) => new Set(s.atoms.filter((_, k) => hits[i][k]).map(a => a.serial)));
    // Dibuja en un modelo la selección y los colores de un lado (la copia superpuesta usa los de la derecha)
    const paint = (v, model, keep, s, opacity) => {
      const sel = { model, predicate: a => keep.has(a.serial) }, c = colorOf(s);
      model.setStyle({}, {});
      if (state.draw !== "Surf") model.setStyle(sel, STYLE[state.draw](c));
      else if (keep.size) v.addSurface($3Dmol.SurfaceType.VDW, { colorfunc: c, opacity }, sel);
    };
    sides.forEach((s, i) => {
      s.v.removeAllSurfaces();
      paint(s.v, s.model, keeps[i], s, 1);
    });
    const ghost = sides[0].ghost;
    ghost.setStyle({}, {});
    if (state.overlay) paint(sides[0].v, ghost, keeps[1], sides[1], 0.6);
    sides.forEach(s => s.v.render());
    $("mark").disabled = state.color !== "iso";
    return n;
  }

  // Vista fija: las isoformas ya vienen superpuestas, así que la misma rotación las deja en la misma postura.
  // Cada visor encuadra su parte confiable (las colas desordenadas la dejarían diminuta), con la misma escala.
  let busy = false;
  sides.forEach(s => {
    const sure = s.iso.structure.plddt.filter(b => b >= 70).length;
    s.focus = sure >= 0.4 * s.iso.length ? { model: s.model, predicate: a => a.b >= 70 } : { model: s.model };
    const at = s.atoms.filter(x => !s.focus.predicate || s.focus.predicate(x));
    const mid = ["x", "y", "z"].map(k => at.reduce((n, x) => n + x[k], 0) / at.length);
    s.radius = s.atoms.reduce((q, x) => Math.max(q, Math.hypot(x.x - mid[0], x.y - mid[1], x.z - mid[2])), 1);
  });
  const clip = () => sides.forEach(s => {
    s.v.setSlab(state.clip ? -s.radius + 2 * s.radius * state.clip / 100 : -s.radius * 4, s.radius * 4);
    s.v.render();
  });
  function center() {
    busy = true;
    sides.forEach(s => { s.v.setView([0, 0, 0, 0, 0, 0, 0, 1]); s.v.zoomTo(s.focus); s.v.zoom(s.focus.predicate ? 0.88 : 1.35); s.home = s.v.getView(); });
    const z = Math.min(...sides.map(s => s.home[3]));
    sides.forEach(s => { s.home[3] = z; s.v.setView(s.home); });
    busy = false;
    clip();
  }
  // Copia rotación, desplazamiento y zoom de un visor al otro, relativos a la vista fija de cada uno
  function follow(from) {
    const to = sides[1 - from], src = sides[from];
    if (!src.home || !to.home) return;
    const v = src.v.getView();
    to.v.setView([0, 1, 2, 3].map(k => to.home[k] + v[k] - src.home[k]).concat(v.slice(4)));
  }
  sides.forEach((s, i) => s.v.setViewChangeCallback(() => {
    if (busy || !state.sync) return;
    busy = true;
    follow(i);
    busy = false;
  }));

  const toggle = (id, key, after) => {
    const b = $(id);
    b.onclick = () => { state[key] = !state[key]; b.setAttribute("aria-pressed", state[key]); after(); };
  };
  toggle("mark", "mark", apply);
  toggle("overlay", "overlay", apply);
  toggle("sync", "sync", () => { if (state.sync) { busy = true; follow(0); busy = false; } });
  let near = true, turning = false;
  function turn() {
    if (turning) return;
    turning = true;
    const step = () => {
      if (!state.spin || !near) { turning = false; return; }
      busy = true;
      sides.forEach(s => s.v.rotate(0.5, "y"));
      busy = false;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  toggle("spin", "spin", turn);
  new IntersectionObserver(es => { near = es[es.length - 1].isIntersecting; if (near && state.spin) turn(); }).observe($("compare"));
  $("center").onclick = () => { if (state.spin) $("spin").click(); state.clip = Number($("v-clip").value = 0); center(); };
  // Teclado: flechas para rotar, + y - para acercar
  const KEYS = { ArrowLeft: v => v.rotate(-10, "y"), ArrowRight: v => v.rotate(10, "y"), ArrowUp: v => v.rotate(-10, "x"), ArrowDown: v => v.rotate(10, "x"), "+": v => v.zoom(1.15), "-": v => v.zoom(1 / 1.15) };
  sides.forEach((s, i) => s.box.addEventListener("keydown", e => {
    if (!KEYS[e.key] || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    busy = true;
    KEYS[e.key](s.v);
    if (state.sync) follow(i);
    busy = false;
  }));
  addEventListener("resize", () => sides.forEach(s => s.v.resize()));

  // Bloque de exón elegido en el diagrama: se colorea y se acerca en su visor
  exonPick.show = ex => {
    state.exon = ex;
    apply();
    if (!ex) return;
    if (state.spin) $("spin").click();
    const s = sides[ex.i], resi = [];
    for (let r = ex.inicio; r <= ex.fin; r++) resi.push(r);
    busy = true;
    s.v.zoomTo({ model: s.model, resi });
    s.v.zoom(0.8);
    if (state.sync) follow(ex.i);
    busy = false;
  };

  apply();
  center();
  onMode.push(() => { sides.forEach(s => s.v.setBackgroundColor(C.bg)); apply(); });
  setupVmd(d, state, apply, clip);
}

function setupVmd(d, state, apply, clip) {
  const form = $("vmd"), out = $("v-out"), [A, B] = d.isoforms;
  const say = (text, bad) => { out.className = bad ? "wide bad" : "wide"; out.textContent = text; };
  const only = d.comparison.only_in, differs = only[A.label].length + only[B.label].length > 0;
  const presets = [
    ["Todo", "all", "NewCartoon", "iso"],
    ...(differs ? [["Lo que cambia", "cambia", "Licorice", "name"], ["Vecinos a 4 Å", "same residue as (within 4 of cambia)", "Licorice", "restype"]] : []),
    ["Nitrógenos", "element N", "VDW", "name"], ["Cargados", "charged", "CPK", "restype"],
    ["Hidrofóbicos", "hydrophobic", "Licorice", "restype"], ["Hélices", "helix", "NewCartoon", "ss"],
    ["Predicción confiable", "beta > 70", "NewCartoon", "beta"],
  ];
  const run = () => {
    const before = { ...state };
    Object.assign(state, { draw: $("v-draw").value, color: $("v-color").value, sel: $("v-sel").value.trim() || "all" });
    try {
      const n = apply();
      say(`${A.label}: ${n[0]} átomos · ${B.label}: ${n[1]} átomos` +
        (/\bcambia\b/.test(state.sel) ? `. Aquí "cambia" equivale a ${changedIn(only[A.label])} en ${A.label} y a ${changedIn(only[B.label])} en ${B.label}.` : ""));
    } catch (e) {
      Object.assign(state, before);
      say(e.message, true);
    }
  };
  presets.forEach(([name, sel, draw, color]) => {
    const b = el("button", "", name);
    b.type = "button";
    b.title = sel;
    b.onclick = () => { $("v-sel").value = sel; $("v-draw").value = draw; $("v-color").value = color; run(); };
    $("v-chips").append(b);
  });
  form.onsubmit = e => { e.preventDefault(); run(); };
  $("v-draw").onchange = $("v-color").onchange = run;
  $("v-clip").oninput = e => { state.clip = Number(e.target.value); clip(); };
  $("vmd-toggle").onclick = () => {
    form.hidden = !form.hidden;
    $("vmd-toggle").setAttribute("aria-expanded", !form.hidden);
    if (!form.hidden) run();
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
