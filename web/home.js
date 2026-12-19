const PALETTE = ["#FF5C8A", "#5B7CFF", "#FFC857", "#7FE3D0", "#C49BFF"];

Promise.all([
  fetch("data/network.json").then(r => r.json()),
  fetch("data/catalog.json").then(r => r.json()),
]).then(([net, catalog]) => {
  const color = {};
  catalog.forEach((g, i) => { color[g.gene] = PALETTE[i % PALETTE.length]; });

  document.getElementById("genes").innerHTML = catalog.map(g =>
    `<li><a href="gene.html?g=${g.gene}" style="border-color:${color[g.gene]}">${g.gene}<small>${g.labels.join(" / ")}</small></a></li>`
  ).join("");

  const nodeColor = n => n.catalog ? color[n.id] : (color[n.group] ? color[n.group] + "AA" : "#8A93B566");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const el = document.getElementById("graph");
  const graph = ForceGraph3D()(el)
    .width(el.clientWidth).height(el.clientHeight)
    .backgroundColor("#070A1F")
    .graphData(net)
    .nodeLabel(n => n.catalog ? `${n.id} · clic para ver sus isoformas` : n.id)
    .nodeColor(nodeColor)
    .nodeVal(n => n.catalog ? 22 : 0.5)
    .nodeOpacity(0.9)
    .nodeResolution(12)
    .linkColor(l => {
      const s = typeof l.source === "object" ? l.source : { id: l.source };
      const t = typeof l.target === "object" ? l.target : { id: l.target };
      return color[s.id] || color[t.id] || "#5B7CFF";
    })
    .linkOpacity(0.12)
    .linkWidth(l => (color[l.source.id] || color[l.target.id]) ? 0.6 : 0)
    .onNodeClick(n => { if (n.catalog) location.href = `gene.html?g=${n.id}`; });

  graph.d3Force("charge").strength(-60);
  graph.cameraPosition({ z: 420 });

  if (!reduce) {
    let angle = 0;
    setInterval(() => {
      angle += 0.0015;
      graph.cameraPosition({ x: 420 * Math.sin(angle), z: 420 * Math.cos(angle) });
    }, 30);
  }
  addEventListener("resize", () => graph.width(el.clientWidth).height(el.clientHeight));
});
