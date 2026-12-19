// "Una sobre otra": un deslizador acerca las dos isoformas hasta superponerlas. La segunda ya viene
// alineada sobre la primera (pipeline/structures.py), así que juntarlas es quitar la separación.
function setupMerge(d, sides, items) {
  const box = $("merge-view"), range = $("merge-range"), out = $("merge-out"), [A, B] = d.isoforms;
  const rm = d.comparison.rmsd_confident ?? d.comparison.rmsd, same = A.sequence === B.sequence;
  const dist = (a, m) => Math.hypot(a.x - m[0], a.y - m[1], a.z - m[2]);
  // Radio que abarca casi toda la molécula, sin las colas más largas
  const size = s => {
    const ca = s.atoms.filter(a => a.atom === "CA"), core = ca.filter(a => !s.focus.predicate || s.focus.predicate(a));
    s.mid = ["x", "y", "z"].map(k => core.reduce((n, a) => n + a[k], 0) / core.length);
    const r = ca.map(a => dist(a, s.mid)).sort((p, q) => p - q);
    return r[Math.floor(r.length * 0.9)] + 4;
  };
  const radius = Math.max(...sides.map(size)), gap = radius * 2.1;
  let v, models, labels, frame = 0, busy = false, zoomed = 1;
  let off = [0, 0, 0];

  const near = () => range.value / 100;
  const fitAt = t => Math.max(1, (gap * (1 - t) / 2 + radius) / (radius * Math.max(0.5, box.clientWidth / box.clientHeight)));
  // La separación va siempre en horizontal respecto a la pantalla, aunque se gire la escena
  function shift() {
    const [x, y, z, w] = v.getView().slice(4), k = gap * (1 - near()) / 2;
    off = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)].map(c => c * k);
    models.forEach((m, i) => { const s = i ? 1 : -1; m.renderedMolObj.position.set(off[0] * s, off[1] * s, off[2] * s); });
  }
  function draw() {
    if (!v) return;
    busy = true;
    const f = fitAt(near());
    if (f !== zoomed) { v.zoom(zoomed / f); zoomed = f; }
    shift();
    v.render();
    busy = false;
  }
  function tell() {
    const n = Number(range.value);
    range.style.setProperty("--p", `${n}%`);
    range.setAttribute("aria-valuetext", n === 100 ? "Superpuestas" : n === 0 ? "Separadas" : `${n} % juntas`);
    $("merge-go").lastChild.textContent = n > 50 ? "Separar" : "Juntar";
    out.textContent = n < 100 ? (n ? `Juntándose: ${n} %` : "Separadas. Desliza para juntarlas.")
      : same ? "Superpuestas: coinciden por completo, porque tienen la misma secuencia."
      : `Superpuestas. Las partes comunes se separan ${rm} Å en promedio (RMSD)${rm < 2 ? ": casi la misma forma." : ": la forma cambia o se reorienta."}`;
  }
  function paint() {
    models.forEach((m, i) => m.setStyle({}, { cartoon: { colorfunc: a => inRanges(sides[i].only, a.resi) ? C.diff : i ? C.b : C.a, arrows: true, thickness: 0.5 } }));
    v.setBackgroundColor(C.bg);
    v.render();
    draw();
  }
  function start() {
    v = $3Dmol.createViewer(box, { backgroundColor: C.bg });
    models = sides.map(s => v.addModel(s.pdb, "pdb"));
    v.zoomTo({ predicate: a => dist(a, sides[0].mid) <= radius });
    paint();
    v.setViewChangeCallback(() => { if (!busy) draw(); });
    const centre = i => ({ id: `n${i}`, name: d.isoforms[i].label, detail: i ? "derecha" : "izquierda", tone: i ? "b" : "a", side: i,
      at: sides[i].atoms.filter(a => a.atom === "CA").reduce((q, a) => dist(a, sides[i].mid) < dist(q, sides[i].mid) ? a : q) });
    const marks = [0, 1].flatMap(i => [centre(i), ...items[i].filter(x => x.tone === "d").map(x => ({ ...x, side: i }))]);
    labels = createLabels(box, v, marks, { offset: it => off.map(c => it.side ? c : -c) });
    onMode.push(paint);
    addEventListener("resize", () => { v.resize(); draw(); });
  }
  range.oninput = () => { cancelAnimationFrame(frame); tell(); draw(); };
  $("merge-go").onclick = () => {
    cancelAnimationFrame(frame);
    const from = Number(range.value), to = from > 50 ? 0 : 100, t0 = performance.now(), ms = reduceMotion ? 0 : 1600;
    const step = now => {
      const k = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1, e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      range.value = Math.round(from + (to - from) * e);
      tell();
      draw();
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  tell();
  // El tercer visor se crea al acercarse a la sección
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "400px" });
  io.observe(box);
}
