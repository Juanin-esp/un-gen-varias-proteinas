const C = { a: "#54DBE1", aOnly: "#FF507D", b: "#FFB859", bOnly: "#FFF15B", cds: "#A9B8CE" };
const el = id => document.getElementById(id);
const gene = location.hash.slice(1) || new URLSearchParams(location.search).get("g") || "BCL2L1";
const mecanismos = {
  BCL2L1: "Sitio de corte alternativo",
  PKM: "Exones mutuamente excluyentes",
  CASP9: "Salto de exones 3–6"
};
const numero = n => n.toLocaleString("es-ES", { maximumFractionDigits: 2 });
const clave = (color, texto) => `<span><i style="background:${color}"></i>${texto}</span>`;
const pulsar = (boton, activo) => boton.setAttribute("aria-pressed", activo);
const activo = boton => boton.getAttribute("aria-pressed") === "true";
const rango = tramos => tramos.map(([a, b]) => a === b ? a : a + "–" + b).join(", ");
const residuos = tramos => tramos.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));

addEventListener("hashchange", () => location.reload());
document.querySelectorAll(".links a").forEach(a => a.onclick = e => {
  e.preventDefault();
  el(a.hash.slice(1)).scrollIntoView();
});
async function datos(ruta, tipo = "json") {
  const respuesta = await fetch("data/" + ruta);
  if (!respuesta.ok) throw new Error("No se pudo cargar " + ruta);
  return respuesta[tipo]();
}
datos("catalog.json").then(catalogo => {
  el("genes").innerHTML = catalogo.map(g =>
    `<a href="gene.html#${g.gene}" ${g.gene === gene ? 'aria-current="page"' : ""}>${g.gene}</a>`
  ).join("");
  if (!catalogo.some(g => g.gene === gene)) throw new Error("Gen fuera del catálogo.");
  return datos("genes/" + gene + ".json");
}).then(render).catch(error => {
  el("name").textContent = gene;
  el("feedback").textContent = error.message;
});

function render(d) {
  const [A, B] = d.isoforms;
  const cmp = d.comparison;
  const tramos = d.isoforms.map(i => cmp.only_in[i.label]);
  document.title = d.gene + " · IsoView 3D";
  el("name").textContent = gene;
  el("mechanism").textContent = mecanismos[gene];
  el("locus").textContent = `Cromosoma ${d.chrom.replace("chr", "")} · Cadena ${d.strand === "-" ? "reversa" : "directa"} · ${d.source}`;
  const texto = d.why.replace(/^BORRADOR[^:]*:\s*/, "");
  el("why").textContent = texto.charAt(0).toUpperCase() + texto.slice(1);
  if (d.why.startsWith("BORRADOR")) el("why").insertAdjacentHTML("beforeend", ' <span class="draft">(texto pendiente de revisión)</span>');

  const rm = cmp.rmsd_confident ?? cmp.rmsd;
  el("rmsd").textContent = rm == null ? "—" : numero(rm) + " Å";
  el("rmsd-text").textContent = rm == null ? "Sin comparación disponible." :
    `RMSD de ${numero(rm)} Å en ${cmp.confident_residues ?? cmp.common_residues} residuos comunes` +
    (cmp.rmsd_confident != null ? " con pLDDT ≥ 70 en ambas predicciones. " : ". ") +
    (rm < 1 ? "La forma de la región común apenas cambia." : "La región común adopta posiciones distintas en los dos modelos.");
  el("source").textContent = "Modelos predichos por AlphaFold DB v6. La confianza local (pLDDT) se expresa de 0 a 100.";
  el("isos").innerHTML = d.isoforms.map((iso, i) => {
    const posicion = tramos[i].length ? `Región diferencial · ${rango(tramos[i])}` : `Sin el tramo ${rango(tramos[0])} de ${A.label}`;
    return `<article><strong>${iso.label}</strong> <span>${posicion}</span>
      <p>${iso.role}.</p><small>${iso.name} · ${iso.transcript} · UniProt ${iso.uniprot}</small>
      <details><summary>Secuencia y fuentes</summary>
        <p>${iso.length} aminoácidos · ${iso.structure ? "Predicción de " + iso.structure.source + " · pLDDT medio " + numero(iso.structure.mean_plddt) : "Sin estructura"}</p>
        <code>${iso.sequence}</code>
        <a href="https://www.ensembl.org/Homo_sapiens/Transcript/Summary?t=${iso.transcript}" target="_blank" rel="noopener">Ensembl ↗</a>
        <a href="https://www.uniprot.org/uniprotkb/${iso.uniprot.split("-")[0]}/entry" target="_blank" rel="noopener">UniProt ↗</a>
        ${iso.structure ? `<a href="data/${iso.structure.file}" download>Descargar PDB</a>` : ""}
      </details></article>`;
  }).join("");

  const img = el("render-img");
  img.onload = () => { el("render").hidden = el("vmd-link").hidden = false; };
  img.alt = `${A.label} y ${B.label} superpuestas en VMD`;
  img.src = `data/media/${gene}.webp`;
  setupChat(d, A, B);
  drawExons(d, A, B);
  prepararFarmacos(gene, tramos[0]);
  drawStructures(d.isoforms, tramos).catch(error => {
    el("feedback").textContent = "No se pudo abrir el comparador 3D. " + error.message + " Puedes consultar el render de VMD.";
  });
}

function drawExons(d, A, B) {
  const svg = document.getElementById("exons");
  const minus = d.strand === "-";
  // Segmentos genómicos: exones reales a escala, intrones de ancho fijo
  const all = [...A.exons, ...B.exons].map(([s, e]) => [s, e]).sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const [s, e] of all) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1] + 1) last[1] = Math.max(last[1], e); else merged.push([s, e]);
  }
  const INTRON = 28, W = 1196, labelW = 120;
  const exonBp = merged.reduce((n, [s, e]) => n + e - s + 1, 0);
  const scale = (W - labelW - INTRON * (merged.length - 1)) / exonBp;
  const pos = bp => {
    let x = 0;
    for (const [s, e] of merged) {
      if (bp > e + 1) { x += (e - s + 1) * scale + INTRON; continue; }
      return x + Math.max(0, bp - s) * scale;
    }
    return x;
  };
  const total = pos(merged[merged.length - 1][1] + 1);
  const X = bp => labelW + (minus ? total - pos(bp) : pos(bp));
  const span = (s, e) => { const a = X(s), b = X(e + 1); return [Math.min(a, b), Math.abs(b - a)]; };

  const row = (iso, y, col) => {
    const [first, last] = [iso.exons[0][0], iso.exons[iso.exons.length - 1][1]];
    const [lx, lw] = span(first, last);
    let g = `<text x="0" y="${y + 5}" fill="${col}" font-size="16" font-weight="600">${iso.label}</text>`;
    g += `<line x1="${lx}" x2="${lx + lw}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="1.5" opacity=".6"/>`;
    for (const [s, e] of iso.exons) { const [x, w] = span(s, e); g += `<rect x="${x}" y="${y - 7}" width="${Math.max(w, 2)}" height="14" fill="none" stroke="${col}" stroke-width="1.5"/>`; }
    // Orden de traducción 5′ → 3′. Un codón compartido toca ambos exones.
    let bases = 0;
    const cds = minus ? [...iso.cds].reverse() : iso.cds;
    for (const [s, e] of cds) {
      const [x, w] = span(s, e);
      const inicio = Math.floor(bases / 3) + 1;
      bases += e - s + 1;
      const fin = Math.min(iso.length, Math.ceil(bases / 3));
      const nombre = `${iso.label} · aminoácidos ${inicio}–${fin}`;
      g += `<rect data-iso="${iso === A ? 0 : 1}" data-inicio="${inicio}" data-fin="${fin}"
        x="${x}" y="${y - 12}" width="${Math.max(w, 2)}" height="24" fill="${col}"
        aria-label="${nombre}"><title>${nombre}</title></rect>`;
    }
    return g;
  };
  // Diferencia genómica en ambas direcciones, incluidos los dos exones de PKM.
  function exclusivos(iso, otra, y, color) {
    let tramos = iso.cds;
    for (const [a, b] of otra.cds) {
      tramos = tramos.flatMap(([s, e]) => b < s || a > e ? [[s, e]] :
        [[s, a - 1], [b + 1, e]].filter(([p, q]) => p <= q));
    }
    return tramos.map(([s, e]) => {
      const [x, w] = span(s, e);
      return `<rect pointer-events="none" x="${x}" y="${y - 12}" width="${Math.max(2, w)}" height="24" fill="${color}"/>`;
    }).join("");
  }
  svg.setAttribute("viewBox", "0 0 1200 110");
  svg.setAttribute("aria-label", `Exones y regiones codificantes de ${A.label} y ${B.label}.`);
  svg.innerHTML = row(A, 30, C.a) + exclusivos(A, B, 30, C.aOnly) +
    row(B, 75, C.b) + exclusivos(B, A, 75, C.bOnly);
}

const escalas = {
  aa: [["#FFC056", "Hidrofóbico"], ["#57DFBB", "Polar"], ["#78A5FF", "Carga +"], ["#FF6489", "Carga −"]],
  ss: [["#59DBE2", "Hélice"], ["#FFB858", "Lámina"], ["#BAB9DE", "Bucle"]],
  plddt: [["#FF7D45", "< 50"], ["#FFDA45", "50–69"], ["#69D6FF", "70–89"], ["#3679FF", "≥ 90"]]
};
function colorAtomo(modo, atomo) {
  const {resn, ss, b} = atomo;
  let grupo;
  if (modo === "aa") {
    grupo = ["ASP", "GLU"].includes(resn) ? 3 : ["LYS", "ARG", "HIS"].includes(resn) ? 2 :
      ["SER", "THR", "CYS", "ASN", "GLN", "TYR"].includes(resn) ? 1 : 0;
  } else if (modo === "ss") grupo = ss === "h" ? 0 : ss === "s" ? 1 : 2;
  else grupo = b < 50 ? 0 : b < 70 ? 1 : b < 90 ? 2 : 3;
  return escalas[modo][grupo][0];
}

async function drawStructures(isos, tramos) {
  if (isos.some(i => !i.structure)) throw new Error("Falta una estructura.");
  const pdb = await Promise.all(isos.map(i => datos(i.structure.file, "text")));
  const [izq, der] = ["viewer", "viewer-b"].map(id =>
    $3Dmol.createViewer(el(id), { backgroundAlpha: 0, disableFog: true }));
  // El primer visor también permite superponer las dos predicciones ya alineadas.
  const modelos = pdb.map(p => izq.addModel(p, "pdb"));
  const copiaB = der.addModel(pdb[1], "pdb");
  const diferentes = tramos.map(t => new Set(residuos(t)));
  const botones = [...el("modes").children];
  let modo = "split";
  let exon = null;
  const bloques = [...el("exons").querySelectorAll("[data-iso]")];
  function elegirExon(bloque) {
    exon = bloque ? {
      i: Number(bloque.dataset.iso), inicio: Number(bloque.dataset.inicio), fin: Number(bloque.dataset.fin)
    } : null;
    bloques.forEach(b => pulsar(b, b === bloque));
    el("clear-exon").hidden = !exon;
  }
  const titulos = isos.map((iso, i) => {
    botones[i + 2].textContent = iso.label;
    return `<span>${i ? "Alternativa" : "Canónica"}</span><strong>${iso.label}</strong>
      <small>${iso.length} aa · AlphaFold · pLDDT medio ${numero(iso.structure.mean_plddt)}</small>`;
  });
  el("caption-b").innerHTML = titulos[1];
  izq.linkViewer(der);
  der.linkViewer(izq);
  function centrar() {
    izq.setView([0, 0, 0, 0, 0, 0, 0, 1]);
    izq.zoomTo();
    // Mismo encuadre para las dos proteínas, incluidos sus extremos flexibles.
    if (gene === "CASP9") izq.rotate(90, "z");
    const aspecto = el("viewer").clientWidth / el("viewer").clientHeight;
    const aumento = { BCL2L1: 1.52, PKM: 1.16, CASP9: 1.22 }[gene] || 1;
    izq.zoom(Math.min(aumento, aspecto * 0.98));
    der.setSlab(-300, 300);
  }
  function pintar() {
    const tipo = el("style").value, color = el("color").value;
    const resaltar = activo(el("highlight"));
    const paralelo = modo === "split";
    el("right").hidden = !paralelo;
    el("stage").classList.toggle("single", !paralelo);
    el("sync").textContent = paralelo ? "Vistas sincronizadas" : modo === "both" ? "Superposición" : "Vista individual";
    el("caption-a").innerHTML = modo === "both" ? `<span>Superposición</span><strong>${isos[0].label} + ${isos[1].label}</strong>` : titulos[modo === "b" ? 1 : 0];
    el("caption-a").classList.toggle("alternative", modo === "b");
    el("viewer").setAttribute("aria-label", "Predicción de AlphaFold · " + el("caption-a").innerText);
    el("viewer-b").setAttribute("aria-label", "Predicción de AlphaFold · " + isos[1].label);
    el("focus").disabled = !exon && modo === "b" && !diferentes[1].size;
    const visibles = [0, 1].filter(i => modo !== (i ? "a" : "b"));
    const leyenda = color === "iso" ? visibles.map(i => [i ? C.b : C.a, isos[i].label]) : [...escalas[color]];
    if (resaltar) for (const i of visibles) {
      if (diferentes[i].size) leyenda.push([i ? C.bOnly : C.aOnly, isos[i].label + " · " + rango(tramos[i])]);
    }
    if (exon) leyenda.push(["#BF94FF", `${isos[exon.i].label} · bloque ${exon.inicio}–${exon.fin}`]);
    el("legend").innerHTML = leyenda.map(par => clave(...par)).join("");
    const camara = izq.getView();
    izq.resize();
    if (paralelo) der.resize();
    for (const visor of [izq, der]) {
      visor.removeAllSurfaces();
      visor.setStyle({}, {});
    }
    const tareas = [];
    function aplicar(visor, modelo, i) {
      const colorfunc = a => {
        if (exon?.i === i && exon.inicio <= a.resi && a.resi <= exon.fin) return "#BF94FF";
        if (resaltar && diferentes[i].has(a.resi)) return i ? C.bOnly : C.aOnly;
        return color === "iso" ? (i ? C.b : C.a) : colorAtomo(color, a);
      };
      const opacity = modo === "both" && !i ? 0.62 : 1;
      if (tipo === "surface") {
        tareas.push(visor.addSurface($3Dmol.SurfaceType.VDW, {colorfunc, opacity}, {model: modelo}));
      } else {
        modelo.setStyle({}, tipo === "stick" ?
          {stick: {colorfunc, radius: 0.16}, sphere: {colorfunc, scale: 0.22}} :
          {cartoon: {colorfunc, opacity}});
      }
    }
    if (modo !== "b") aplicar(izq, modelos[0], 0);
    if (paralelo) aplicar(der, copiaB, 1);
    else if (modo !== "a") aplicar(izq, modelos[1], 1);
    if (paralelo) der.render();
    izq.setView(camara);
    izq.render();
    if (tareas.length) {
      el("feedback").textContent = "Calculando superficies…";
      const controles = [...botones, el("style"), el("color"), el("highlight"), el("clear-exon")];
      controles.forEach(b => b.disabled = true);
      Promise.allSettled(tareas).then(resultados => {
        el("feedback").textContent = resultados.some(r => r.status === "rejected") ? "No se pudo generar la superficie. Prueba con cintas." : "";
        controles.forEach(b => b.disabled = false);
      });
    }
  }
  botones.forEach(b => b.onclick = () => {
    modo = b.dataset.mode;
    if (exon && modo === (exon.i ? "a" : "b")) elegirExon(null);
    botones.forEach(x => pulsar(x, x === b));
    pintar();
  });
  for (const bloque of bloques) {
    bloque.setAttribute("role", "button");
    bloque.setAttribute("tabindex", "0");
    bloque.onclick = () => {
      if (el("style").disabled) return;
      elegirExon(bloque);
      giro(false);
      botones[0].click();
      centrar();
      el("stage").scrollIntoView({block: "center"});
    };
    bloque.onkeydown = e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        bloque.dispatchEvent(new MouseEvent("click"));
      }
    };
  }
  el("clear-exon").onclick = () => { elegirExon(null); pintar(); };
  el("style").onchange = pintar;
  el("color").onchange = () => {
    elegirExon(null);
    pulsar(el("highlight"), el("color").value === "iso");
    pintar();
  };
  el("highlight").onclick = () => { pulsar(el("highlight"), !activo(el("highlight"))); pintar(); };
  function giro(on) {
    izq.spin(on ? "y" : false, 0.6);
    pulsar(el("spin"), on);
  }
  el("spin").onclick = () => giro(!activo(el("spin")));
  el("reset").onclick = () => { giro(false); centrar(); };
  el("focus").onclick = () => {
    giro(false);
    const i = exon?.i ?? (modo === "b" ? 1 : 0);
    const resi = exon ? residuos([[exon.inicio, exon.fin]]) : [...diferentes[i]];
    izq.zoomTo({model: modelos[i], resi});
    izq.zoom(0.82);
  };
  pintar();
  centrar();
}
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
    `¿Qué tiene que ver ${d.gene} con el cáncer?`,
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
        status.textContent = "El chat requiere una conexión a internet y una clave de Grok configurada en el servidor. Las estructuras están disponibles sin conexión.";
      }
    })
    .catch(() => {
      status.textContent = "El bot funciona con el servidor de la demo (python3 server.py). En esta copia de la página solo puedes leer.";
    });
}
