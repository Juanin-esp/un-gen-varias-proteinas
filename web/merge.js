// "Una sobre otra": un deslizador acerca las dos isoformas hasta superponerlas. La segunda ya viene
// alineada sobre la primera (pipeline/structures.py), así que juntarlas es quitar la separación.

// Cada modo da un valor a la izquierda y otro a la derecha, en ejes de la pantalla (x derecha, y arriba, z hacia ti).
// Se aplican mientras están separadas y llegan a cero al juntarse: la superposición final es siempre la misma.
const MERGE_PATHS = { // por dónde entra cada una
  lados: [[-1, 0, 0], [1, 0, 0]],
  vertical: [[0, 0.72, 0], [0, -0.72, 0]],
  diagonal: [[-0.95, 0.42, 0], [0.95, -0.42, 0]],
  cruz: [[-1.1, -0.2, 0], [0.4, 0.65, 0]],
};
const MERGE_TURNS = { // eje por ángulo que le falta girar a cada una
  recto: [[0, 0, 0], [0, 0, 0]],
  igual: [[0, Math.PI, 0], [0, Math.PI, 0]],
  opuesto: [[0, Math.PI * 0.6, 0], [0, -Math.PI * 0.6, 0]],
  cabeza: [[0, 0, 0], [0, 0, Math.PI]],
};
// Juntas, dos tonos del mismo color se confunden: aquí la derecha usa el más alejado de la izquierda y de lo que cambia
function rightTone() {
  const gap = (x, y) => Math.hypot(...rgb(x).map((v, i) => v - rgb(y)[i]));
  const free = c => Math.min(gap(c, C.a), gap(c, C.diff));
  const best = ["#7C5CE0", "#1E9BD7", "#D9437F", "#14A38B"].reduce((p, q) => free(q) > free(p) ? q : p);
  return until(best, isDark() ? "#FFFFFF" : "#000000", C.bg, isDark() ? 5 : 3);
}
// Gira el vector p con el cuaternión q
function turn([x, y, z, w], [a, b, c]) {
  const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
}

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
  const mode = { path: "lados", turn: "opuesto", show: "ambas", swap: false };
  // pose: [entrada izq, entrada der, giro izq, giro der]; place: dónde queda cada molécula ahora mismo
  const target = () => [...MERGE_PATHS[mode.path].map(p => p.map(c => mode.swap ? -c : c)), ...MERGE_TURNS[mode.turn]];
  let pose = target(), blend = 0, place = [0, 1].map(() => ({ q: [0, 0, 0, 1], pos: [0, 0, 0] }));

  const near = () => range.value / 100;
  // Cuánto hay que alejarse para que quepan las dos, según por dónde entren
  const fitAt = t => {
    const reach = k => gap * (1 - t) / 2 * Math.max(Math.abs(pose[0][k]), Math.abs(pose[1][k])) + radius;
    return Math.max(1, reach(0) / (radius * Math.max(0.5, box.clientWidth / box.clientHeight)), reach(1) / radius);
  };
  // Entradas y giros van respecto a la pantalla, aunque se gire la escena
  function shift() {
    const [x, y, z, w] = v.getView().slice(4), toModel = p => turn([-x, -y, -z, w], p), far = 1 - near();
    models.forEach((m, i) => {
      const go = toModel(pose[i]).map(c => c * gap * far / 2), r = toModel(pose[i + 2]), ang = Math.hypot(...r);
      const k = ang ? Math.sin(ang * far / 2) / ang : 0, q = [r[0] * k, r[1] * k, r[2] * k, Math.cos(ang * far / 2)];
      const mid = turn(q, sides[i].mid); // gira sobre su propio centro
      const pos = sides[i].mid.map((c, n) => c - mid[n] + go[n]), o = m.renderedMolObj;
      place[i] = { q, pos };
      o.useQuaternion = true;
      ["x", "y", "z", "w"].forEach((c, n) => { o.quaternion[c] = q[n]; });
      o.position.set(...pos);
    });
  }
  const placed = it => {
    const { q, pos } = place[it.side], [x, y, z] = turn(q, [it.at.x, it.at.y, it.at.z]);
    return { x: x + pos[0], y: y + pos[1], z: z + pos[2] };
  };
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
    const only = mode.show, right = rightTone();
    ["--b", "--b-fill"].forEach(k => $("merge").style.setProperty(k, right));
    models.forEach((m, i) => {
      const base = i ? right : C.a, plain = only === "cambios" ? mix(base, C.bg, 0.42) : base;
      const faded = only === "izquierda" ? i === 1 : only === "derecha" ? i === 0 : false;
      m.setStyle({}, { cartoon: { colorfunc: a => inRanges(sides[i].only, a.resi) ? C.diff : plain, arrows: true, thickness: 0.5, opacity: faded ? 0.35 : 1 } });
    });
    v.setBackgroundColor(C.bg);
    v.render();
    draw();
  }
  // Pasa con suavidad de un modo a otro
  function change() {
    cancelAnimationFrame(blend);
    if (near() > 0.5) slide(0); // juntas no se notaría el cambio
    const from = pose, to = target(), t0 = performance.now(), ms = reduceMotion ? 0 : 600;
    const step = now => {
      const k = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1, e = k * k * (3 - 2 * k);
      pose = from.map((p, i) => p.map((c, n) => c + (to[i][n] - c) * e));
      draw();
      if (k < 1) blend = requestAnimationFrame(step);
    };
    blend = requestAnimationFrame(step);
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
    labels = createLabels(box, v, marks, { at: placed });
    onMode.push(paint);
    addEventListener("resize", () => { v.resize(); draw(); });
  }
  range.oninput = () => { cancelAnimationFrame(frame); tell(); draw(); };
  function slide(to) {
    cancelAnimationFrame(frame);
    const from = Number(range.value), t0 = performance.now(), ms = reduceMotion ? 0 : 1600;
    const step = now => {
      const k = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1, e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      range.value = Math.round(from + (to - from) * e);
      tell();
      draw();
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  $("merge-go").onclick = () => slide(Number(range.value) > 50 ? 0 : 100);
  document.querySelectorAll("#merge-modes [data-group]").forEach(g => {
    const btns = [...g.querySelectorAll("button")], key = g.dataset.group;
    btns.forEach(b => {
      b.setAttribute("aria-pressed", b.value === mode[key]);
      b.onclick = () => {
        mode[key] = b.value;
        btns.forEach(x => x.setAttribute("aria-pressed", x === b));
        if (key !== "show") change(); else if (v) paint();
      };
    });
  });
  $("merge-swap").onclick = e => {
    mode.swap = !mode.swap;
    e.currentTarget.setAttribute("aria-pressed", mode.swap);
    change();
  };
  $("merge-diff").hidden = !sides.some(s => s.only.length);
  tell();
  // El tercer visor se crea al acercarse a la sección
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "400px" });
  io.observe(box);
}
