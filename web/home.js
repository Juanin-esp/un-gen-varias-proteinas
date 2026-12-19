const $ = id => document.getElementById(id);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const json = url => fetch(url).then(r => { if (!r.ok) throw new Error(`falta ${url}`); return r.json(); });
let choose = () => {};
setupMode();

const helix = import("./helix.js").then(m => m.createHelix($("helix"))).catch(e => { console.error(e); return null; });
helix.then(h => { if (!h) $("helix").hidden = true; });

json("data/catalog.json").then(catalog => {
  const select = $("gene-select"), quick = $("quick");
  catalog.forEach(g => {
    select.add(new Option(`${g.gene}: ${g.labels.join(" y ")}`, g.gene));
    const b = document.createElement("button");
    b.type = "button";
    b.append(icon(g.gene), g.gene);
    b.style.setProperty("--ga", g.colors.a);
    b.style.setProperty("--gb", g.colors.b);
    b.onclick = () => choose(g.gene);
    quick.append(b);
  });

  let colors = null;
  choose = gene => {
    const g = catalog.find(x => x.gene === gene);
    colors = applyTheme(g.colors);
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
      h.setGene(spliceSegments(d).segs, colors);
      h.setIso(btns[1].getAttribute("aria-pressed") === "true" ? 1 : 0);
    }).catch(console.error);
  };
  select.onchange = () => choose(select.value);
  choose("BCL2L1");
  onMode.push(() => {
    const alt = $("fates").lastChild.getAttribute("aria-pressed") === "true";
    choose(select.value);
    if (alt) $("fates").lastChild.click();
  });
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

json("data/pharma.json").then(drawPharma).catch(e => { console.error(e); $("pharma-empty").hidden = false; $("pharma-empty").textContent = "No se pudo cargar la tabla de fármacos."; });
