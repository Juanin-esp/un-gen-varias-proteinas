const $ = id => document.getElementById(id);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const json = url => fetch(url).then(r => { if (!r.ok) throw new Error(`falta ${url}`); return r.json(); });
let choose = () => {};

const helix = import("./helix.js").then(m => m.createHelix($("helix"))).catch(e => { console.error(e); return null; });
helix.then(h => { if (!h) $("helix").hidden = true; });

json("data/catalog.json").then(catalog => {
  const select = $("gene-select"), quick = $("quick");
  catalog.forEach(g => {
    select.add(new Option(`${g.gene}: ${g.labels.join(" y ")}`, g.gene));
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = g.gene;
    b.style.setProperty("--g", g.colors.a);
    b.onclick = () => choose(g.gene);
    quick.append(b);
  });

  choose = gene => {
    const g = catalog.find(x => x.gene === gene);
    applyTheme(g.colors);
    select.value = gene;
    $("question").textContent = g.question;
    $("summary").textContent = g.why;
    $("enter").textContent = `Explorar ${gene}`;
    $("enter").href = `gene.html#${gene}`;
    quick.querySelectorAll("button").forEach(b => {
      const on = b.textContent === gene;
      b.setAttribute("aria-pressed", on);
      if (on) quick.scrollTo({ left: b.offsetLeft - quick.clientWidth / 2 + b.offsetWidth / 2, behavior: reduce ? "auto" : "smooth" });
    });
    const btns = g.labels.map((label, i) => {
      const b = document.createElement("button"), name = document.createElement("strong"), fate = document.createElement("span");
      b.type = "button";
      b.className = i ? "b" : "a";
      name.textContent = label;
      fate.textContent = g.fates[i];
      b.append(name, fate);
      b.onclick = () => iso(i);
      return b;
    });
    const iso = i => {
      btns.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
      helix.then(h => h && h.setIso(i));
    };
    $("fates").replaceChildren(...btns);
    btns[0].setAttribute("aria-pressed", "true");
    btns[1].setAttribute("aria-pressed", "false");
    Promise.all([helix, json(`data/genes/${gene}.json`)]).then(([h, d]) => {
      if (!h || select.value !== gene) return; // se eligió otro gen mientras cargaba
      h.setGene(spliceSegments(d).segs, g.colors);
      h.setIso(btns[1].getAttribute("aria-pressed") === "true" ? 1 : 0);
    }).catch(console.error);
  };
  select.onchange = () => choose(select.value);
  choose("BCL2L1");
}).catch(e => { $("summary").textContent = `No se pudieron cargar los datos: ${e.message}`; });

/* ---------- red de interacciones: se carga al acercarse ---------- */
const script = src => new Promise((ok, no) => {
  const s = document.createElement("script");
  s.src = src; s.onload = ok; s.onerror = no;
  document.head.append(s);
});
new IntersectionObserver((es, io) => {
  if (!es.some(e => e.isIntersecting)) return;
  io.disconnect();
  script("vendor/3d-force-graph.min.js")
    .catch(() => script("https://cdn.jsdelivr.net/npm/3d-force-graph@1.81.0/dist/3d-force-graph.min.js"))
    .then(() => Promise.all([json("data/network.json"), json("data/catalog.json")])).then(drawNetwork)
    .catch(e => { console.error(e); $("graph").textContent = "No se pudo cargar la red."; });
}, { rootMargin: "400px" }).observe($("red"));

function drawNetwork([net, catalog]) {
  const color = Object.fromEntries(catalog.map(g => [g.gene, g.colors]));
  const el = $("graph");
  const ends = l => color[l.source.id || l.source] || color[l.target.id || l.target];
  const graph = ForceGraph3D()(el)
    .width(el.clientWidth).height(el.clientHeight)
    .backgroundColor("#F6F8FA").showNavInfo(false)
    .graphData(net)
    .nodeLabel(n => `<span style="color:#14202A;font-weight:600">${n.id}</span>`)
    .nodeColor(n => n.catalog ? color[n.id].a : color[n.group] ? color[n.group].b : "#B4C0C8")
    .nodeVal(n => n.catalog ? 34 : 1.2)
    .nodeOpacity(1).nodeResolution(20)
    .linkColor(l => ends(l) ? ends(l).a : "#8795A0")
    .linkOpacity(0.16)
    .onNodeClick(n => { if (n.catalog) location.href = `gene.html#${n.id}`; });
  graph.d3Force("charge").strength(-60);
  graph.cameraPosition({ z: 520 });
  // La rueda debe desplazar la página, no acercar la red
  graph.controls().noZoom = true;
  graph.controls().enableZoom = false;

  let held = false, angle = 0, seen = true;
  el.addEventListener("pointerdown", () => { held = true; });
  new IntersectionObserver(es => {
    seen = es[es.length - 1].isIntersecting;
    if (seen) graph.resumeAnimation(); else graph.pauseAnimation();
  }).observe(el);
  if (!reduce) setInterval(() => {
    if (held || !seen || document.hidden) return;
    angle += 0.002;
    graph.cameraPosition({ x: 520 * Math.sin(angle), y: 0, z: 520 * Math.cos(angle) });
  }, 33);
  new ResizeObserver(() => graph.width(el.clientWidth).height(el.clientHeight)).observe(el);
}
