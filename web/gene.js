const C = { a: "#8A93B5", aOnly: "#FF5C8A", b: "#5B7CFF", bOnly: "#FFC857", cds: "#E8ECF8" };
const gene = location.hash.slice(1) || new URLSearchParams(location.search).get("g") || "BCL2L1";
addEventListener("hashchange", () => location.reload());

fetch(`data/genes/${gene}.json`)
  .then(r => { if (!r.ok) throw new Error(`No hay datos para ${gene}. Ejecuta el pipeline para este gen.`); return r.json(); })
  .then(render)
  .catch(err => { document.getElementById("name").textContent = gene; document.getElementById("why").textContent = err.message; });

function render(d) {
  const [A, B] = d.isoforms;
  const cmp = d.comparison;
  document.title = `${d.gene}: ${A.label} y ${B.label}`;
  document.getElementById("name").textContent = d.gene;
  document.getElementById("locus").textContent = `Cromosoma ${d.chrom.replace("chr", "")}, cadena ${d.strand === "-" ? "reversa" : "directa"} · ${d.source}`;
  const why = document.getElementById("why");
  const text = d.why.replace(/^BORRADOR[^:]*:\s*/, "");
  why.textContent = text.charAt(0).toUpperCase() + text.slice(1);
  if (d.why.startsWith("BORRADOR")) why.insertAdjacentHTML("beforeend", ' <span class="draft">(texto pendiente de revisión)</span>');

  const onlyA = cmp.only_in[A.label], onlyB = cmp.only_in[B.label];
  const fmt = rs => rs.map(([s, e]) => s === e ? `${s}` : `${s}–${e}`).join(", ");
  const count = rs => rs.reduce((n, [s, e]) => n + e - s + 1, 0);
  document.getElementById("isos").innerHTML = [
    [A, C.a, onlyA.length ? `Tiene ${count(onlyA)} aminoácidos que ${B.label} no tiene (posiciones ${fmt(onlyA)}), en rojo.` : ""],
    [B, C.b, onlyB.length ? `Tiene ${count(onlyB)} aminoácidos propios (posiciones ${fmt(onlyB)}), en ámbar.` : `Todos sus aminoácidos están también en ${A.label}.`],
  ].map(([iso, col, extra]) => `
    <div class="iso">
      <span class="swatch" style="background:${col}"></span><strong>${iso.label}</strong>
      <p>${iso.role}. ${iso.length} aminoácidos · ${iso.name} (${iso.transcript}).</p>
      ${extra ? `<p>${extra}</p>` : ""}
    </div>`).join("");

  const rm = cmp.rmsd_confident ?? cmp.rmsd;
  document.getElementById("rmsd").textContent = rm == null ? "Sin estructura" : `${rm} Å`;
  document.getElementById("rmsd-text").textContent = rm == null ? "" :
    `RMSD entre las dos estructuras, medido sobre los ${cmp.confident_residues ?? cmp.common_residues} aminoácidos que comparten y que AlphaFold predice con confianza. ` +
    (rm < 1 ? "Menos de 1 Å: la parte común tiene prácticamente la misma forma; la diferencia está en la región que cambia."
      : rm < 2 ? "Entre 1 y 2 Å: la parte común se parece mucho, con ajustes pequeños."
      : "Más de 2 Å: la parte común se acomoda de forma distinta en el espacio.");
  const src = [A, B].map(i => i.structure ? `${i.label}: ${i.structure.source} (${i.structure.uniprot}), confianza media ${i.structure.mean_plddt}/100` : `${i.label}: sin estructura disponible`);
  document.getElementById("source").textContent = `Estructuras predichas, no experimentales. ${src.join(". ")}.`;

  const img = document.getElementById("render-img");
  img.onload = () => { document.getElementById("render").hidden = false; };
  img.alt = `${A.label} y ${B.label} superpuestas, girando, renderizadas con VMD`;
  img.src = `data/media/${d.gene}.webp`;

  setupChat(d, A, B);
  drawExons(d, A, B);
  drawStructures(A, B, onlyA, onlyB);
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
  const INTRON = 28, W = 1200, labelW = 110;
  const exonBp = merged.reduce((n, [s, e]) => n + e - s + 1, 0);
  const scale = (W - labelW - INTRON * (merged.length - 1)) / exonBp;
  const pos = bp => {
    let x = 0;
    for (const [s, e] of merged) {
      if (bp > e) { x += (e - s + 1) * scale + INTRON; continue; }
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
    for (const [s, e] of iso.cds) { const [x, w] = span(s, e); g += `<rect x="${x}" y="${y - 12}" width="${Math.max(w, 2)}" height="24" fill="${col}"/>`; }
    return g;
  };
  // Parte codificante que solo tiene A (genómica): CDS de A menos CDS de B
  const missing = [];
  for (const [s, e] of A.cds) {
    let segs = [[s, e]];
    for (const [bs, be] of B.cds) {
      segs = segs.flatMap(([x, y]) => (be < x || bs > y) ? [[x, y]] : [[x, bs - 1], [be + 1, y]].filter(([p, q]) => p <= q));
    }
    missing.push(...segs);
  }
  const hl = missing.map(([s, e]) => { const [x, w] = span(s, e); return `<rect x="${x}" y="18" width="${Math.max(w, 2)}" height="24" fill="${C.aOnly}"/>`; }).join("");
  svg.setAttribute("viewBox", `0 0 ${W} 110`);
  svg.setAttribute("aria-label", `Exones de ${A.label} y ${B.label}. Las cajas llenas son la parte que codifica proteína; en rojo, la que ${B.label} no usa.`);
  svg.innerHTML = row(A, 30, C.a) + hl + row(B, 75, C.b);
}

function drawStructures(A, B, onlyA, onlyB) {
  const el = document.getElementById("viewer");
  if (!A.structure || !B.structure) { el.textContent = "Falta la estructura de una de las isoformas."; return; }
  const viewer = $3Dmol.createViewer(el, { backgroundColor: "#0A0E2A" });
  const resi = rs => rs.flatMap(([s, e]) => Array.from({ length: e - s + 1 }, (_, i) => s + i));
  const plddtColor = { prop: "b", gradient: "roygb", min: 50, max: 90 };

  Promise.all([A, B].map(i => fetch(`data/${i.structure.file}`).then(r => r.text()))).then(([pa, pb]) => {
    const ma = viewer.addModel(pa, "pdb"), mb = viewer.addModel(pb, "pdb");
    const style = mode => {
      viewer.setStyle({}, {});
      if (mode === "plddt") {
        ma.setStyle({}, { cartoon: { colorscheme: plddtColor } });
      } else {
        if (mode !== "b") {
          ma.setStyle({}, { cartoon: { color: C.a, opacity: mode === "both" ? 0.85 : 1 } });
          if (onlyA.length) ma.setStyle({ resi: resi(onlyA) }, { cartoon: { color: C.aOnly } });
        }
        if (mode !== "a") {
          mb.setStyle({}, { cartoon: { color: C.b } });
          if (onlyB.length) mb.setStyle({ resi: resi(onlyB) }, { cartoon: { color: C.bOnly } });
        }
      }
      viewer.render();
    };
    style("both");
    viewer.zoomTo();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const spinBtn = document.getElementById("spin");
    const setSpin = on => { viewer.spin(on ? "y" : false); spinBtn.setAttribute("aria-pressed", on); };
    setSpin(!reduce);
    spinBtn.onclick = () => setSpin(spinBtn.getAttribute("aria-pressed") !== "true");

    const btns = [...document.querySelectorAll("#controls [data-mode]")];
    btns.find(b => b.dataset.mode === "a").textContent = `Solo ${A.label}`;
    btns.find(b => b.dataset.mode === "b").textContent = `Solo ${B.label}`;
    btns.find(b => b.dataset.mode === "plddt").textContent = `Confianza de ${A.label}`;
    btns.forEach(b => b.onclick = () => {
      btns.forEach(x => x.setAttribute("aria-pressed", x === b));
      style(b.dataset.mode);
    });
  });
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
        status.textContent = "El bot está listo, pero falta la clave de la API de Grok: pégala en el archivo .env y reinicia el servidor.";
      }
    })
    .catch(() => {
      status.textContent = "El bot funciona con el servidor de la demo (python3 server.py). En esta copia de la página solo puedes leer.";
    });
}
