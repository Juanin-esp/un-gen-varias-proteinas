// Etiquetas unidas con una línea a su parte de la proteína; la siguen mientras se mueve. Usa $, el y reduceMotion de gene.js.

// Partes de cada isoforma: "parts" del catálogo está numerado sobre la izquierda y se traslada a la derecha
// con los residuos que ambas comparten.
function partItems(d, sides) {
  const [A, B] = d.isoforms, only = d.comparison.only_in;
  const aToB = new Map(d.comparison.pairs.map(([i, j]) => [i + 1, j + 1]));
  const bToA = new Map([...aToB].map(([i, j]) => [j, i]));
  const list = ([s, e]) => Array.from({ length: e - s + 1 }, (_, k) => s + k);
  const text = r => `${r[0]}–${r[r.length - 1]}`;
  const out = [[], []], lost = [];
  for (const p of d.parts || []) {
    const ra = list(p.range), rb = ra.map(r => aToB.get(r)).filter(Boolean), kept = rb.length / ra.length;
    const own = only[A.label].some(([s, e]) => (Math.min(e, p.range[1]) - Math.max(s, p.range[0]) + 1) / (Math.max(e, p.range[1]) - Math.min(s, p.range[0]) + 1) > 0.7);
    out[0].push({ id: p.name, name: p.name, detail: text(ra), what: p.what, res: ra, tone: own ? "d" : "a", own });
    if (p.side === "a") continue;
    if (kept < 0.5) lost.push({ name: p.name, range: p.range });
    else out[1].push({ id: p.name, name: kept < 0.85 ? `${p.name} (incompleta)` : p.name, detail: text(rb), what: p.what, res: rb, tone: "b" });
  }
  // Lo que cambia: un tramo propio se marca en su lado; si al otro le falta, se señala el punto de unión
  [[A, B, 0, aToB, bToA], [B, A, 1, bToA, aToB]].forEach(([iso, other, k, map]) => {
    only[iso.label].forEach(([s, e], n) => {
      const size = e - s + 1;
      if (size < 5) return;
      const before = map.get(s - 1), after = map.get(e + 1), id = `cambio-${k}-${n}`;
      const swapped = only[other.label].some(([x]) => x === (before || 0) + 1);
      if (!out[k].some(p => p.own && p.res[0] <= e && p.res[p.res.length - 1] >= s)) {
        out[k].push({ id: swapped ? "distinto" : id, name: swapped ? "Tramo distinto" : "Solo en esta forma", detail: `${size} aminoácidos`, what: `Residuos ${s}–${e} de ${iso.label}. ${other.label} ${swapped ? "lleva otros en su lugar" : "no los tiene"}.`, res: list([s, e]), tone: "d" });
      }
      if (swapped) return;
      const names = k === 0 ? lost.filter(p => p.range[0] <= e && p.range[1] >= s).map(p => p.name) : [];
      const at = before || after || 1;
      out[1 - k].push({ id, name: `Aquí faltan ${size}`, detail: "aminoácidos", what: names.length ? `Se pierde: ${names.join(", ")}.` : `Son los residuos ${s}–${e} de ${iso.label}.`, res: [at], tone: "d" });
    });
  });
  // Cada etiqueta apunta al carbono alfa más cercano al centro de su parte
  return out.map((items, k) => {
    const ca = new Map(sides[k].atoms.filter(a => a.atom === "CA").map(a => [a.resi, a]));
    return items.map(it => {
      const pts = it.res.map(r => ca.get(r)).filter(Boolean);
      if (!pts.length) return null;
      const m = ["x", "y", "z"].map(c => pts.reduce((n, p) => n + p[c], 0) / pts.length);
      const far = p => Math.hypot(p.x - m[0], p.y - m[1], p.z - m[2]);
      return { ...it, at: pts.reduce((q, p) => far(p) < far(q) ? p : q) };
    }).filter(Boolean);
  });
}

const labelSets = [];
(function tick() {
  labelSets.forEach(s => s.near && s.place());
  requestAnimationFrame(tick);
})();

// offset(item) permite mover una molécula completa, como en "Una sobre otra"
function createLabels(box, v, items, { pick, offset } = {}) {
  const root = el("div", "marks"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  root.append(svg);
  const nodes = items.map(it => {
    const b = el(pick ? "button" : "div", `mark-tag ${it.tone}`), line = document.createElementNS(svg.namespaceURI, "path"), c = document.createElementNS(svg.namespaceURI, "circle");
    b.append(el("strong", "", it.name));
    if (it.detail) b.append(el("span", "", it.detail));
    if (pick) {
      b.type = "button";
      b.setAttribute("aria-expanded", "false");
      b.append(el("span", "what", it.what));
      b.onclick = () => pick(it.id);
    }
    line.setAttribute("class", it.tone);
    c.setAttribute("class", it.tone);
    c.setAttribute("r", 4.5);
    svg.append(line, c);
    root.append(b);
    return { it, b, line, c, right: null, x: null, y: null };
  });
  box.append(root);
  let last = "";
  const set = {
    near: false,
    open(id) { nodes.forEach(n => n.b.setAttribute("aria-expanded", n.it.id === id)); last = ""; },
    show(on) { root.hidden = !on; last = ""; },
    place() {
      const W = box.clientWidth, H = box.clientHeight;
      if (root.hidden || !W) return;
      const key = `${v.getView()}|${W}|${H}|${offset ? nodes.map(n => offset(n.it)) : ""}`;
      if (key === last) return;
      const b0 = box.getBoundingClientRect();
      nodes.forEach(n => {
        const o = offset ? offset(n.it) : [0, 0, 0], a = n.it.at;
        const p = v.modelToScreen({ x: a.x + o[0], y: a.y + o[1], z: a.z + o[2] });
        n.px = p.x - b0.left - scrollX; n.py = p.y - b0.top - scrollY;
        n.w = n.b.offsetWidth; n.h = n.b.offsetHeight;
        // Cambia de columna solo al cruzar claramente el centro, para que no salte
        if (n.right === null || Math.abs(n.px - W / 2) > 36) n.right = n.px > W / 2;
      });
      let moving = false;
      [false, true].forEach(side => {
        const col = nodes.filter(n => n.right === side).sort((p, q) => p.py - q.py);
        let y = 8;
        // En pantallas angostas se apilan arriba para no tapar la molécula
        col.forEach(n => { n.ty = W < 480 ? y : Math.max(y, n.py - n.h / 2); y = n.ty + n.h + 7; });
        let end = H - 8;
        [...col].reverse().forEach(n => { n.ty = Math.max(8, Math.min(n.ty, end - n.h)); end = n.ty - 7; });
        col.forEach(n => {
          const tx = side ? W - n.w - 8 : 8, k = n.x === null || reduceMotion ? 1 : 0.22;
          n.x = n.x === null ? tx : n.x + (tx - n.x) * k;
          n.y = n.y === null ? n.ty : n.y + (n.ty - n.y) * k;
          if (Math.abs(tx - n.x) + Math.abs(n.ty - n.y) > 0.6) moving = true;
          n.b.style.transform = `translate(${n.x.toFixed(1)}px, ${n.y.toFixed(1)}px)`;
          const ex = side ? n.x : n.x + n.w, ey = n.y + Math.min(n.h / 2, 18), bend = ex + (side ? -14 : 14);
          n.line.setAttribute("d", `M${ex} ${ey}H${bend}L${n.px} ${n.py}`);
          n.c.setAttribute("cx", n.px);
          n.c.setAttribute("cy", n.py);
        });
      });
      last = moving ? "" : key;
    },
  };
  new IntersectionObserver(es => { set.near = es[es.length - 1].isIntersecting; }).observe(box);
  labelSets.push(set);
  return set;
}
