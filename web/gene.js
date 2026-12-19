const C = {}; // colores del gen según el modo, ver theme.js
setupMode();
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const gene = location.hash.slice(1) || new URLSearchParams(location.search).get("g") || "BCL2L1";
addEventListener("hashchange", () => location.reload());

const pharma = fetch("data/pharma.json").then(r => r.json()).catch(e => { console.error(e); return []; });
const MED_WARNING = "Información educativa de referencia. Todo tratamiento, dosis u horario debe ser indicado por un profesional de la salud.";
// Las dosis y pautas de pipeline/catalog.json siguen pendientes de la revisión de Biología (REVISION_BIO.md)
const SHOW_DOSES = false;
const exonPick = { show: null }; // viewer.js lo rellena cuando los visores están listos
// Una fila de data/pharma.json solo vale como fuente si habla del mismo fármaco que la ficha de la isoforma
const GENERIC = new Set(["terapia", "génica", "preclínico", "inhibidores", "activador"]);
const sameDrug = (row, drug) => !!drug && row.drug.toLowerCase().split(/[\s,;/()]+/)
  .some(w => w.length >= 4 && !GENERIC.has(w) && drug.toLowerCase().includes(w));
const fmt = rs => rs.map(([s, e]) => s === e ? `${s}` : `${s}–${e}`).join(", ");
const count = rs => rs.reduce((n, [s, e]) => n + e - s + 1, 0);

fetch("data/catalog.json").then(r => r.json()).then(cat => {
  cat.forEach(g => {
    $("gene-select").add(new Option(`${g.gene}: ${g.labels.join(" y ")}`, g.gene, false, g.gene === gene));
    const a = el("a", "", g.gene);
    a.href = `#${g.gene}`;
    a.style.setProperty("--ga", g.colors.a);
    a.style.setProperty("--gb", g.colors.b);
    if (g.gene === gene) a.setAttribute("aria-current", "page");
    $("quick").append(a);
  });
  $("gene-select").onchange = e => { location.hash = e.target.value; };
});

fetch(`data/genes/${encodeURIComponent(gene)}.json`)
  .then(r => { if (!r.ok) throw new Error(`No hay datos para ${gene}. Elige otra molécula de la lista.`); return r.json(); })
  .then(render)
  .catch(err => { console.error(err); $("error").textContent = err.message; $("error").hidden = false; });

function render(d) {
  Object.assign(C, applyTheme(d.colors));
  onMode.push(() => Object.assign(C, applyTheme(d.colors)));
  const [A, B] = d.isoforms, cmp = d.comparison;
  const onlyA = cmp.only_in[A.label], onlyB = cmp.only_in[B.label];
  document.title = `${d.gene}: ${A.label} y ${B.label} | Tsáchi Bio 3D`;
  $("name").append(icon(d.gene), d.gene);
  $("official").textContent = d.official_name;
  $("question").textContent = d.question;
  $("why").textContent = d.why;
  $("mechanism").textContent = `${d.function} ${d.mechanism}`;

  setupCell([A, B]);
  setupSide($("side-a"), A, B, onlyA, "IZQUIERDA · Canónica", "a");
  setupSide($("side-b"), B, A, onlyB, "DERECHA · Alternativa", "b");
  setupLevel();
  drawTable(d, A, B, onlyA, onlyB);
  drawExons(d, A, B);
  drawStructures(d, A, B, onlyA, onlyB);
  prepararFarmacos(d.gene, onlyA);
  startGuti(d, A, B);

  const img = $("render-img");
  img.onload = () => { $("render").hidden = false; };
  img.alt = `${A.label} y ${B.label} superpuestas, renderizadas con VMD`;
  img.src = `data/media/${d.gene}.webp`;
}

/* ---------- célula ---------- */
function setupCell(isos) {
  const cell = createCell($("cell"));
  if (!cell) $("cell").hidden = true;
  const btns = isos.map((iso, i) => {
    const b = el("button", i ? "b" : "a", iso.label);
    b.type = "button";
    b.onclick = () => choose(i);
    $("switch").append(b);
    return b;
  });
  function pick(i) {
    btns.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
    $("fate").textContent = isos[i].fate.text;
    $("fate").className = `fate ${i ? "b" : "a"}`;
    $("cell").setAttribute("aria-label", `Célula animada con ${isos[i].label}: ${isos[i].fate.text}`);
    if (cell) cell.set(isos[i].fate, i ? C.b : C.a);
  }
  let now = 0;
  const choose = i => { now = i; pick(i); };
  choose(0);
  onMode.push(() => pick(now));
}

/* ---------- paneles izquierda y derecha ---------- */
function setupSide(root, iso, other, only, side, key) {
  root.append(el("p", "tag", side), el("h3", "", iso.label), el("p", "full", `${iso.full_name} · ${iso.length} aminoácidos`));
  const view = el("div", "viewer");
  view.id = `view-${key}`;
  view.tabIndex = 0;
  view.setAttribute("role", "application");
  view.setAttribute("aria-label", `Estructura 3D de ${iso.label}. Flechas para rotar, más y menos para acercar.`);
  const s = iso.structure;
  root.append(view, el("p", "simple", iso.simple), el("p", "desc", iso.description),
    el("p", "sci", `${iso.transcript} · UniProt ${iso.uniprot} · ${s ? `${s.source}, pLDDT medio ${s.mean_plddt}/100` : "sin estructura"}. ` +
      (only.length ? `Exclusivo frente a ${other.label}: residuos ${fmt(only)}.` : `Sin residuos exclusivos frente a ${other.label}.`)));

  const p = iso.pharma;
  const tabs = [
    ["Ventajas", "ventajas", box => box.append(el("p", "", iso.pros))],
    ["Desventajas", "desventajas", box => box.append(el("p", "", iso.cons))],
    ["Posibles enfermedades", "enfermedades", box => {
      const ul = el("ul");
      iso.diseases.forEach(t => ul.append(el("li", "", t)));
      box.append(ul);
    }],
    ["Farmacología", "farmaco", box => {
      box.append(el("p", "", p.role), el("p", "warn", MED_WARNING));
      pharma.then(rows => {
        const r = rows.find(x => x.gene === gene && x.side.includes(key) && sameDrug(x, p.drug));
        if (r && box.contains(anchor)) anchor.replaceWith(el("p", "state " + r.state, r.status), pharmaLinks(r));
      });
      const anchor = el("span");
      box.append(anchor);
      if (!p.drug && !p.dose) { box.append(el("p", "note", "No hay un fármaco aprobado que actúe directamente sobre esta forma.")); return; }
      if (!SHOW_DOSES) {
        const dl = el("dl");
        dl.append(el("dt", "", "Fármaco o principio activo"), el("dd", "", p.drug || "Sin fármaco directo"));
        box.append(dl, el("p", "note", "Las dosis y pautas se publicarán cuando las revise alguien de Biología o Salud."));
        return;
      }
      const b = el("button", "ghost", "Consultar fármaco y pauta"), dl = el("dl");
      b.type = "button";
      b.setAttribute("aria-expanded", "false");
      dl.hidden = true;
      [["Fármaco o principio activo", p.drug], ["Dosis de referencia", p.dose], ["Horario y administración", p.schedule]]
        .forEach(([k, v]) => { if (v) dl.append(el("dt", "", k), el("dd", "", v)); });
      b.onclick = () => { dl.hidden = !dl.hidden; b.setAttribute("aria-expanded", !dl.hidden); };
      box.append(b, dl);
    }],
  ];
  const bar = el("div", "facts"), box = el("div", "factbox");
  bar.id = `tabs-${key}`;
  box.hidden = true;
  box.id = `facts-${key}`;
  tabs.forEach(([name, ico, fill]) => {
    const b = el("button");
    b.append(icon(ico), name);
    b.type = "button";
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", box.id);
    b.onclick = () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      bar.querySelectorAll("button").forEach(x => x.setAttribute("aria-expanded", "false"));
      b.setAttribute("aria-expanded", open);
      box.replaceChildren();
      box.hidden = !open;
      if (open) fill(box);
    };
    bar.append(b);
  });
  root.append(bar, box);
}

function setupLevel() {
  const btns = [...$("level").children];
  const set = level => {
    document.body.dataset.level = level;
    btns.forEach(b => b.setAttribute("aria-pressed", b.dataset.level === level));
    try { localStorage.setItem("nivel", level); } catch { /* sin almacenamiento */ }
  };
  btns.forEach(b => { b.onclick = () => set(b.dataset.level); });
  let saved = null;
  try { saved = localStorage.getItem("nivel"); } catch { /* sin almacenamiento */ }
  set(btns.some(b => b.dataset.level === saved) ? saved : "estudiante");
}

/* ---------- tabla y exones ---------- */
function drawTable(d, A, B, onlyA, onlyB) {
  const cmp = d.comparison, same = A.sequence === B.sequence;
  const own = rs => rs.length ? `${count(rs)} aa (${fmt(rs)})` : "Nada";
  const t = $("table"), head = t.createTHead().insertRow(), body = t.createTBody();
  [d.gene, A.label, B.label].forEach((x, i) => { const h = el("th", ["", "a", "b"][i], x); h.scope = "col"; head.append(h); });
  const row = (k, ...vals) => {
    const r = body.insertRow(), h = el("th", "", k);
    h.scope = "row";
    r.append(h);
    vals.forEach(v => { const c = r.insertCell(); c.textContent = v; if (vals.length === 1) c.colSpan = 2; });
  };
  const both = (k, f) => row(k, f(A), f(B));
  both("Transcrito GENCODE", i => `${i.transcript} (${i.name})`);
  both("UniProt", i => i.uniprot);
  both("Longitud", i => `${i.length} aa`);
  row("Solo en esta forma", own(onlyA), own(onlyB));
  both("Exones", i => i.exons.length);
  both("Estructura 3D", i => i.structure ? `${i.structure.source} (${i.structure.uniprot})` : "Sin estructura");
  both("Confianza media (pLDDT)", i => i.structure ? `${i.structure.mean_plddt}/100` : "Sin datos");
  const rm = cmp.rmsd_confident ?? cmp.rmsd;
  if (rm != null) { $("rmsd").hidden = false; $("rmsd").append(el("span", "", "RMSD"), el("strong", "", `${rm} Å`)); }
  row("Gen", `${d.official_name} · cromosoma ${d.cytoband} · cadena ${d.strand === "-" ? "reversa" : "directa"} · ${d.source}`);
  row("Aminoácidos en común", `${cmp.common_residues} de ${Math.max(A.length, B.length)}`);
  row("RMSD", rm == null ? "Sin datos" : `${rm} Å`);
  $("rmsd-text").textContent = rm == null ? "" : same
    ? "Las dos formas tienen la misma secuencia, así que comparten estructura: el RMSD es 0."
    : `El RMSD mide cuánto se separan las dos estructuras en los ${cmp.confident_residues ?? cmp.common_residues} aminoácidos comunes` +
      (cmp.confident_residues ? " que AlphaFold predice con confianza. " : ". ") +
      (rm < 2 ? "Es bajo: la parte común conserva casi la misma forma."
        : "Es alto, pero no prueba por sí solo un cambio real de forma: las zonas flexibles y la orientación entre dominios de un modelo predicho también lo aumentan.");
}

function drawExons(d, A, B) {
  const svg = $("exons"), minus = d.strand === "-";
  // Segmentos genómicos: exones reales a escala, intrones de ancho fijo
  const all = [...A.exons, ...B.exons].map(([s, e]) => [s, e]).sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const [s, e] of all) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1] + 1) last[1] = Math.max(last[1], e); else merged.push([s, e]);
  }
  const W = 1200, labelW = 190, INTRON = Math.min(28, 400 / merged.length);
  const exonBp = merged.reduce((n, [s, e]) => n + e - s + 1, 0);
  const scale = (W - labelW - INTRON * (merged.length - 1)) / exonBp;
  const pos = bp => {
    let x = 0;
    for (const [s, e] of merged) {
      if (bp > e) { x += (e - s + 1) * scale + INTRON; continue; }
      return x + Math.max(0, bp - s) * scale;
    }
    return x - INTRON;
  };
  const total = W - labelW;
  const span = (s, e) => { const x = pos(s), w = (e - s + 1) * scale; return [labelW + (minus ? total - x - w : x), w]; };
  const rect = (s, e, y, h, attr) => { const [x, w] = span(s, e); return `<rect x="${x}" y="${y - h / 2}" width="${Math.max(w, 2)}" height="${h}" ${attr}/>`; };
  const row = (iso, other, y, col) => {
    const ends = [iso.exons[0], iso.exons[iso.exons.length - 1]].map(([s, e]) => span(s, e)[0]);
    let g = `<text x="0" y="${y + 5}" fill="${iso === B ? C.bText : col}" font-size="17" font-weight="600">${iso.label}</text>`;
    g += `<line x1="${ends[0]}" x2="${ends[1]}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="1.5" opacity=".6"/>`;
    for (const [s, e] of iso.exons) g += rect(s, e, y, 12, `style="fill:var(--paper)" stroke="${col}" stroke-width="1.5"`);
    // Tramo de aminoácidos de cada bloque, en orden de traducción. Un codón partido cuenta en los dos bloques
    let bases = 0;
    const side = iso === A ? 0 : 1;
    for (const [s, e] of minus ? [...iso.cds].reverse() : iso.cds) {
      const inicio = Math.floor(bases / 3) + 1;
      bases += e - s + 1;
      const fin = Math.min(iso.length, Math.ceil(bases / 3));
      const name = `${iso.label}, aminoácidos ${inicio}–${fin}`;
      const on = exonPick.now && exonPick.now.i === side && exonPick.now.inicio === inicio;
      g += rect(s, e, y, 26, `fill="${col}" class="pick" tabindex="0" role="button" aria-pressed="${!!on}" aria-label="${name}" data-iso="${side}" data-inicio="${inicio}" data-fin="${fin}"`)
        .replace("/>", `><title>${name}</title></rect>`);
    }
    // Parte codificante que la otra isoforma no usa
    const cuts = [...new Set([...iso.cds, ...other.cds].flatMap(([s, e]) => [s, e + 1]))].sort((p, q) => p - q);
    for (let i = 0; i < cuts.length - 1; i++) {
      if (inRanges(iso.cds, cuts[i]) && !inRanges(other.cds, cuts[i])) g += rect(cuts[i], cuts[i + 1] - 1, y, 26, `fill="${C.diff}" pointer-events="none"`);
    }
    return g;
  };
  svg.setAttribute("viewBox", `0 0 ${W} 110`);
  svg.setAttribute("aria-label", `Exones de ${A.label} y ${B.label}. Las cajas llenas codifican proteína; en el color de contraste, lo que la otra forma no usa.`);
  const choose = ex => {
    exonPick.now = ex;
    svg.querySelectorAll(".pick").forEach(r => r.setAttribute("aria-pressed",
      !!ex && +r.dataset.iso === ex.i && +r.dataset.inicio === ex.inicio));
    $("exon-pick").hidden = !ex;
    if (ex) $("exon-pick-text").textContent = `Resaltado: ${d.isoforms[ex.i].label} del aminoácido ${ex.inicio} al ${ex.fin}.`;
    if (exonPick.show) exonPick.show(ex);
  };
  const paint = () => {
    svg.innerHTML = row(A, B, 30, C.a) + row(B, A, 80, C.b);
    svg.querySelectorAll(".pick").forEach(r => {
      r.onclick = () => {
        choose({ i: +r.dataset.iso, inicio: +r.dataset.inicio, fin: +r.dataset.fin });
        $("compare").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      };
      r.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); r.onclick(); } };
    });
  };
  paint();
  onMode.push(paint);
  $("clear-exon").onclick = () => choose(null);
}

/* ---------- Guti, la mesa de ayuda ---------- */
function startGuti(d, A, B) {
  const rm = d.comparison.rmsd_confident ?? d.comparison.rmsd, same = A.sequence === B.sequence;
  const list = iso => iso.diseases.join("; ");
  setupGuti({
    gene: () => d.gene,
    stops: [
      ["hero", `Este es el gen ${d.gene}`, `Pulsa ${A.label} o ${B.label} debajo de la célula y mira qué le ocurre con cada una.`],
      ["compare", "Las dos proteínas en 3D", `A la izquierda está ${A.label} y a la derecha, ${B.label}. Arrastra una y giran juntas; el zoom es de cada lado.${same ? "" : " Lo que cambia lleva otro color."}`],
      ["tabs-a", "Qué hace cada forma", "Abre sus ventajas, desventajas, posibles enfermedades y farmacología."],
      ["merge", "Una sobre otra", "Elige por dónde entran y cómo giran, y desliza para juntarlas. Así se ve en qué coinciden."],
      ["tech", "Los datos de respaldo", "Aquí están los transcritos, las longitudes y la confianza de cada estructura."],
      ["exons", "Los exones", "Son los trozos del gen que forman cada mensaje. Toca un bloque relleno y te lo muestro en 3D."],
      ["complejos", "Fármacos en su sitio", "Son estructuras experimentales. Toca un residuo para ver dónde roza al fármaco."],
    ],
    answers: [
      ["¿Qué es una isoforma?", "Es una de las versiones de proteína que puede fabricar un mismo gen. La célula corta y une el mensaje de maneras distintas, y de cada una sale una forma diferente.", /isoforma|splicing|empalme/],
      [`¿Por qué ${A.label} y ${B.label} son distintas?`, `${d.why} ${d.mechanism}`, /distint|diferen|cambia/],
      ["¿Qué hace cada una?", `${A.label}: ${A.simple}\n\n${B.label}: ${B.simple}`, /que hace|funcion|para que sirve/],
      ["¿Qué significa el RMSD?", same ? "Mide cuánto se separan dos formas al ponerlas una sobre otra. Aquí las dos tienen la misma secuencia, así que la proteína es la misma."
        : `Mide cuánto se separan, en promedio, las partes comunes al poner una forma sobre otra. Aquí es de ${rm} Å. ${rm < 2 ? "Es poco: las partes comunes son casi iguales." : "Es alto, pero ojo: en un modelo predicho, las zonas flexibles también lo aumentan."}`, /rmsd|angstrom|superp/],
      ["¿Con qué enfermedades se relaciona?", `${A.label}: ${list(A)}.\n\n${B.label}: ${list(B)}.\n\nEs información educativa, no un diagnóstico.`, /enferm|cancer|diabet|alzheimer/],
      ["¿Las estructuras son reales?", `Las de ${A.label} y ${B.label} son predicciones de AlphaFold, no experimentos.${$("complejos").hidden ? "" : " Las de la sección de fármacos sí son experimentales y vienen del PDB."}`, /real|alphafold|predic|confia|plddt/],
      ["¿Cómo muevo las moléculas?", "Arrastra para girar y usa la rueda o pellizca para acercar. «Mover juntas» copia el giro al otro lado y «Centrar vista fija» vuelve al inicio.", /mover|muevo|girar|giro|zoom|acerc|centrar/],
      ["¿Hay fármacos relacionados?", `${A.label}: ${A.pharma.role}\n\n${B.label}: ${B.pharma.role}\n\nNo puedo indicar dosis ni tratamientos: eso le corresponde a un profesional de la salud.`, /farmac|medic|dosis|tratam|pastilla/],
    ],
  });
}
