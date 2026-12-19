const PALETA = ["#54DBE1", "#FFB859", "#FF709A"];
const red = document.getElementById("graph");
const nota = document.getElementById("network-note");
const giro = document.getElementById("orbit");

async function portada() {
  // Los enlaces siguen disponibles si el navegador no puede iniciar WebGL.
  const catalogo = await fetch("data/catalog.json").then(r => r.json());
  const color = Object.fromEntries(catalogo.map((g, i) => [g.gene, PALETA[i % PALETA.length]]));
  document.getElementById("genes").innerHTML = catalogo.map(g =>
    `<li><a href="gene.html#${g.gene}" style="--gen:${color[g.gene]}"><strong>${g.gene}</strong>
      <small>${g.labels.join(" / ")}</small><span aria-hidden="true">→</span></a></li>`
  ).join("");
  const net = await fetch("data/network.json").then(r => r.json());
  const destacados = net.nodes.filter(n => n.catalog);
  const etiquetas = destacados.map(n => {
    const a = document.createElement("a");
    a.tabIndex = -1;
    a.href = "gene.html#" + n.id;
    a.textContent = n.id;
    a.style.setProperty("--gen", color[n.id]);
    document.getElementById("labels").append(a);
    return a;
  });
  const colorEnlace = l => color[l.source.id ?? l.source] || color[l.target.id ?? l.target];
  const grafo = ForceGraph3D()(red)
    .width(red.clientWidth).height(red.clientHeight)
    .backgroundColor("#070d19")
    .showNavInfo(false)
    .warmupTicks(65)
    .nodeLabel(n => n.catalog ? "" : n.id)
    .nodeColor(n => color[n.id] || color[n.group] || "#7795bf")
    .nodeVal(n => n.catalog ? 26 : 0.6)
    .nodeOpacity(0.95)
    .nodeResolution(16)
    .linkColor(l => colorEnlace(l) || "#5479B2")
    .linkOpacity(0.15)
    .linkWidth(l => colorEnlace(l) ? 0.55 : 0)
    .onNodeClick(n => { if (n.catalog) location.href = "gene.html#" + n.id; })
    .graphData(net);
  grafo.d3Force("charge").strength(-60);
  grafo.cameraPosition({z: 745 * Math.max(1, red.clientHeight / red.clientWidth)});
  nota.textContent = `${net.nodes.length} proteínas · ${net.links.length.toLocaleString("es-ES")} interacciones de STRING`;
  let girando = false;
  function rotar(on) {
    girando = on;
    giro.setAttribute("aria-pressed", on);
    giro.textContent = on ? "Pausar giro" : "Girar";
  }
  giro.hidden = false;
  giro.onclick = () => rotar(!girando);
  rotar(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  red.addEventListener("pointerdown", () => rotar(false));
  red.addEventListener("wheel", () => rotar(false), {passive: true});

  // Proyectar las etiquetas con la cámara de Three.js de la propia red.
  let anterior = performance.now();
  function actualizar(t) {
    if (girando) {
      const camara = grafo.camera();
      const angulo = Math.min(50, t - anterior) * 0.00007;
      camara.position.applyAxisAngle(camara.up, angulo);
      camara.lookAt(grafo.controls().target);
    }
    anterior = t;
    const ocupadas = [];
    destacados.forEach((n, i) => {
      if (!Number.isFinite(n.x)) return;
      const {x, y} = grafo.graph2ScreenCoords(n.x, n.y, n.z);
      let alto = y - 42;
      while (ocupadas.some(p => Math.abs(p.x - x) < 90 && Math.abs(p.alto - alto) < 34)) alto -= 34;
      ocupadas.push({x, alto});
      etiquetas[i].style.transform = `translate(${x}px,${alto}px) translateX(-50%)`;
    });
    requestAnimationFrame(actualizar);
  }
  requestAnimationFrame(actualizar);
  addEventListener("resize", () => grafo.width(red.clientWidth).height(red.clientHeight));
}
portada().catch(() => { nota.textContent = "No se pudo cargar la red. Elige un gen de la lista."; });
