// Tabla de fármacos por gen (data/pharma.json), con filtros y enlaces a fuentes oficiales
const PHARMA_GROUPS = [["", "Todos"], ["directo", "Principio activo directo"], ["diana", "Diana terapéutica"], ["ensayo", "Desarrollo clínico"]];

function pharmaLinks(row) {
  const p = document.createElement("p");
  p.className = "links";
  row.links.forEach(l => {
    const a = document.createElement("a");
    a.href = l.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = `${l.name} ↗`;
    p.append(a);
  });
  return p;
}

function drawPharma(rows) {
  const body = $("pharma-body"), find = $("pharma-find"), groups = $("pharma-groups"), empty = $("pharma-empty");
  const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  let group = "";
  const trs = rows.map(r => {
    const tr = body.insertRow(), th = document.createElement("th"), a = document.createElement("a");
    th.scope = "row";
    a.href = `gene.html#${r.gene}`; a.textContent = r.gene;
    th.append(a);
    tr.append(th);
    const cell = (label, ...nodes) => { const c = tr.insertCell(); c.dataset.label = label; c.append(...nodes); };
    const strong = document.createElement("strong"), how = document.createElement("span"), st = document.createElement("span");
    strong.textContent = r.drug; how.textContent = r.how; how.className = "how";
    st.textContent = r.status; st.className = `state ${r.state}`;
    cell("Fármaco", strong, how);
    cell("Para qué se estudia o usa", r.conditions.join(", "));
    cell("Estado", st);
    cell("Fuentes", pharmaLinks(r));
    return { tr, r, text: plain([r.gene, r.drug, r.status, ...r.conditions].join(" ")) };
  });
  const apply = () => {
    const q = plain(find.value.trim());
    let n = 0;
    trs.forEach(x => { x.tr.hidden = !((!group || x.r.group === group) && x.text.includes(q)); if (!x.tr.hidden) n++; });
    empty.hidden = n > 0;
  };
  PHARMA_GROUPS.forEach(([key, name]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = name;
    b.setAttribute("aria-pressed", key === group);
    b.onclick = () => { group = key; [...groups.children].forEach(x => x.setAttribute("aria-pressed", x === b)); apply(); };
    groups.append(b);
  });
  find.oninput = apply;
}
