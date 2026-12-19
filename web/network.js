// Red 3D de interacciones: se gira, se desplaza y sus nodos se mueven. Al pasar el cursor por un gen del catálogo
// aparece su vista previa con las dos isoformas.
const NET_BG = { claro: "#F6F8FA", oscuro: "#10171E" };

function drawNetwork([net, catalog]) {
  const box = $("graph"), card = $("net-card"), names = $("net-names");
  const genes = Object.fromEntries(catalog.map(g => [g.gene, g]));
  const id = x => x.id || x;
  const tone = g => isDark() ? g.colors.b : g.colors.a;
  const owner = l => genes[id(l.source)] || genes[id(l.target)];
  const friends = {};
  net.links.forEach(l => {
    (friends[id(l.source)] ||= new Set()).add(id(l.target));
    (friends[id(l.target)] ||= new Set()).add(id(l.source));
  });

  const graph = ForceGraph3D({ controlType: "orbit" })(box)
    .width(box.clientWidth).height(box.clientHeight)
    .showNavInfo(false).nodeLabel(() => "")
    .nodeVal(n => n.catalog ? 42 : 1.6)
    .nodeOpacity(1).nodeResolution(20).linkOpacity(0.2)
    .warmupTicks(120).cooldownTime(1500);
  const paint = () => graph
    .backgroundColor(NET_BG[isDark() ? "oscuro" : "claro"])
    .nodeColor(n => n.catalog ? tone(genes[n.id]) : genes[n.group] ? genes[n.group].colors.b : isDark() ? "#5C6B77" : "#B4C0C8")
    .linkColor(l => owner(l) ? tone(owner(l)) : "#8795A0");
  paint();
  onMode.push(() => { paint(); Object.values(tags).forEach(t => t.style.setProperty("--g", tone(genes[t.textContent]))); });
  graph.d3Force("charge").strength(-90).distanceMax(160);
  // Atracción suave al centro: sin ella, los grupos sin conexión (VEGFA) se alejan de la vista
  graph.d3Force("pull", alpha => net.nodes.forEach(n => ["x", "y", "z"].forEach(k => { n["v" + k] -= n[k] * 0.09 * alpha; })));
  graph.graphData(net);

  /* ---------- cámara ---------- */
  const controls = graph.controls();
  controls.enableZoom = false;
  controls.autoRotateSpeed = 0.6;
  controls.autoRotate = !reduce;
  // Sin un clic previo, la rueda sigue desplazando la página
  box.addEventListener("pointerdown", () => { controls.enableZoom = true; controls.autoRotate = false; });
  $("net-stage").addEventListener("pointerleave", () => { controls.enableZoom = false; });
  const zoom = k => {
    controls.autoRotate = false;
    const { x, y, z } = graph.cameraPosition(), t = controls.target;
    graph.cameraPosition({ x: t.x + (x - t.x) * k, y: t.y + (y - t.y) * k, z: t.z + (z - t.z) * k }, { x: t.x, y: t.y, z: t.z }, reduce ? 0 : 300);
  };
  $("net-in").onclick = () => zoom(0.75);
  $("net-out").onclick = () => zoom(1.33);
  // Encuadra los 10 genes y casi toda la red, sin dejar que los puntos más lejanos la achiquen
  const fit = ms => {
    const c = ["x", "y", "z"].map(k => net.nodes.reduce((s, n) => s + n[k], 0) / net.nodes.length);
    const far = net.nodes.map(n => Math.hypot(n.x - c[0], n.y - c[1], n.z - c[2])).sort((p, q) => p - q);
    const r = far[Math.floor(far.length * 0.92)] + 15, cam = graph.camera();
    const d = r / Math.sin(cam.fov * Math.PI / 360) / Math.min(1, cam.aspect);
    graph.cameraPosition({ x: c[0], y: c[1], z: c[2] + d }, { x: c[0], y: c[1], z: c[2] }, ms);
  };
  $("net-fit").onclick = () => { fit(reduce ? 0 : 600); controls.autoRotate = !reduce; };
  let fitted = false;
  graph.onEngineTick(() => { if (!fitted && net.nodes[0].x !== undefined) { fitted = true; fit(0); } });

  /* ---------- nombres de los 10 genes ---------- */
  const main = net.nodes.filter(n => n.catalog), tags = {};
  main.forEach(n => {
    const s = document.createElement("span");
    s.textContent = n.id;
    s.style.setProperty("--g", tone(genes[n.id]));
    names.append(s);
    tags[n.id] = s;
  });
  let seen = true;
  function place() {
    if (seen) {
      main.forEach(n => {
        if (n.x === undefined) return;
        const p = graph.graph2ScreenCoords(n.x, n.y, n.z);
        tags[n.id].style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -190%)`;
      });
    }
    requestAnimationFrame(place);
  }
  place();

  /* ---------- vista previa ---------- */
  let mouse = { x: 0, y: 0 }, touch = false, current = null;
  box.addEventListener("pointermove", e => {
    const r = box.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (current && !touch) moveCard();
  }, true);
  box.addEventListener("pointerdown", e => { touch = e.pointerType === "touch"; }, true);
  function moveCard() {
    const w = card.offsetWidth, h = card.offsetHeight, W = box.clientWidth, H = box.clientHeight;
    const x = touch ? (W - w) / 2 : mouse.x + 24 + w < W ? mouse.x + 24 : Math.max(8, mouse.x - w - 24);
    const y = touch ? H - h - 12 : Math.min(Math.max(8, mouse.y - h / 2), Math.max(8, H - h - 8));
    card.style.transform = `translate(${x}px, ${y}px)`;
  }
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  function side(g, i) {
    const f = make("figure"), img = make("img"), cap = make("figcaption");
    img.src = `data/thumbs/${g.gene}_${"ab"[i]}.webp`;
    img.alt = `Estructura 3D de ${g.labels[i]}`;
    img.width = 220; img.height = 180;
    img.onerror = () => img.remove();
    cap.append(make("span", "where", i ? "Derecha · Alternativa" : "Izquierda · Canónica"), make("strong", "", g.labels[i]), make("span", "", g.fates[i]));
    f.append(img, cap);
    f.style.setProperty("--g", i ? g.colors.b : g.colors.a);
    return f;
  }
  function show(n) {
    current = n;
    box.style.cursor = n ? "pointer" : "";
    card.hidden = !n;
    if (!n) return;
    const g = genes[n.id], near = [...(friends[n.id] || [])];
    card.className = g ? "net-card" : "net-card small";
    if (g) {
      const pair = make("div", "pair"), go = make("a", "", `Abrir ${g.gene}`);
      pair.append(side(g, 0), side(g, 1));
      go.href = `gene.html#${g.gene}`;
      card.replaceChildren(make("p", "gene-name", g.gene), make("p", "", g.question), pair, go);
    } else {
      const known = near.filter(x => genes[x]);
      card.replaceChildren(make("p", "gene-name", n.id), make("p", "", known.length ? `Interactúa con ${known.join(", ")}.` : `Interactúa con ${near.length} proteínas de esta red.`));
    }
    moveCard();
  }
  graph.onNodeHover(n => { if (!touch) show(n); })
    .onNodeClick(n => {
      if (touch) show(n);
      else if (n.catalog) location.href = `gene.html#${n.id}`;
    })
    .onNodeDrag(() => show(null))
    .onBackgroundClick(() => show(null));
  addEventListener("keydown", e => { if (e.key === "Escape") show(null); });

  new IntersectionObserver(es => {
    seen = es[es.length - 1].isIntersecting;
    if (seen) graph.resumeAnimation(); else graph.pauseAnimation();
  }).observe(box);
  new ResizeObserver(() => graph.width(box.clientWidth).height(box.clientHeight)).observe(box);
}
