// Selecciones al estilo de VMD ("protein and resid 10 to 40", "within 4 of element S") sobre los átomos de 3Dmol.
// VMDSel.select(atomos, texto) -> Uint8Array con 1 en cada átomo elegido. Lanza Error si el texto no es válido.
(function (root) {
  const AA = "ALA ARG ASN ASP CYS GLN GLU GLY HIS ILE LEU LYS MET PHE PRO SER THR TRP TYR VAL".split(" ");
  const set = s => new Set(s.split(" "));
  const BACKBONE = set("N CA C O OXT");
  const RES = {
    protein: new Set(AA), acidic: set("ASP GLU"), basic: set("ARG HIS LYS"), charged: set("ASP GLU ARG HIS LYS"),
    aromatic: set("HIS PHE TRP TYR"), hydrophobic: set("ALA LEU VAL ILE PRO PHE MET TRP"),
    polar: set("ARG ASN ASP CYS GLN GLU GLY HIS LYS SER THR TYR"),
  };
  const FLAGS = {
    all: () => true, none: () => false,
    backbone: a => BACKBONE.has(a.atom), sidechain: a => RES.protein.has(a.resn) && !BACKBONE.has(a.atom),
    helix: a => a.ss === "h", sheet: a => a.ss === "s", coil: a => a.ss !== "h" && a.ss !== "s",
    noh: a => a.elem !== "H", hydrogen: a => a.elem === "H",
  };
  for (const k in RES) FLAGS[k] = a => RES[k].has(a.resn);
  const TEXT = { name: a => a.atom, resname: a => a.resn, element: a => a.elem, chain: a => a.chain };
  const NUM = { resid: a => a.resi, residue: a => a.resi, index: a => a.index, serial: a => a.serial, x: a => a.x, y: a => a.y, z: a => a.z, beta: a => a.b };
  const OPS = { "<": (p, q) => p < q, ">": (p, q) => p > q, "<=": (p, q) => p <= q, ">=": (p, q) => p >= q, "=": (p, q) => p === q, "==": (p, q) => p === q, "!=": (p, q) => p !== q };
  const WORDS = new Set(["and", "or", "not", "(", ")"]);

  function parse(text) {
    const tok = text.match(/"[^"]*"|<=|>=|!=|==|[()<>=]|[^\s()<>=!"]+/g) || [];
    let i = 0;
    const peek = () => tok[i], low = () => (tok[i] || "").toLowerCase();
    const need = w => { if (low() !== w) throw new Error(`Falta "${w}"${tok[i] ? ` antes de "${tok[i]}"` : " al final"}.`); i++; };
    const num = () => { const n = Number(tok[i]); if (tok[i] === undefined || Number.isNaN(n)) throw new Error(`Falta un número${tok[i] ? ` en lugar de "${tok[i]}"` : " al final"}.`); i++; return n; };
    const or = () => { let l = and(); while (low() === "or") { i++; const a = l, b = and(); l = ev => { const x = ev(a), y = ev(b); return x.map((v, k) => v | y[k]); }; } return l; };
    const and = () => { let l = unary(); while (low() === "and") { i++; const a = l, b = unary(); l = ev => { const x = ev(a), y = ev(b); return x.map((v, k) => v & y[k]); }; } return l; };
    const unary = () => {
      if (low() === "not") { i++; const a = unary(); return ev => ev(a).map(v => 1 - v); }
      if (low() === "within") { i++; const d = num(); need("of"); const a = unary(); return ev => within(ev.atoms, ev(a), d); }
      if (low() === "same") { i++; need("residue"); need("as"); const a = unary(); return ev => sameResidue(ev.atoms, ev(a)); }
      return atom();
    };
    const test = f => ev => Uint8Array.from(ev.atoms, a => f(a) ? 1 : 0);
    const atom = () => {
      const w = low();
      if (!w) throw new Error("La selección está incompleta.");
      if (w === "(") { i++; const a = or(); need(")"); return a; }
      i++;
      if (Object.hasOwn(FLAGS, w)) return test(FLAGS[w]);
      if (Object.hasOwn(TEXT, w)) {
        const vals = new Set();
        while (peek() !== undefined && !WORDS.has(low())) vals.add(tok[i++].replace(/"/g, "").toUpperCase());
        if (!vals.size) throw new Error(`Falta un valor después de "${w}".`);
        return test(a => vals.has(String(TEXT[w](a)).toUpperCase()));
      }
      if (Object.hasOwn(NUM, w)) {
        const get = NUM[w];
        if (Object.hasOwn(OPS, peek() || "")) { const op = OPS[tok[i++]], n = num(); return test(a => op(get(a), n)); }
        const rs = [];
        while (peek() !== undefined && !WORDS.has(low())) { const s = num(); let e = s; if (low() === "to") { i++; e = num(); } rs.push([s, e]); }
        if (!rs.length) throw new Error(`Falta un número después de "${w}".`);
        return test(a => rs.some(([s, e]) => get(a) >= s && get(a) <= e));
      }
      throw new Error(`No conozco "${tok[i - 1]}". Prueba con protein, resid, resname, element o within.`);
    };
    const tree = or();
    if (i < tok.length) throw new Error(`Sobra "${tok[i]}".`);
    return tree;
  }

  function within(atoms, sel, d) {
    const out = new Uint8Array(atoms.length), c = Math.max(d, 0.1), grid = new Map();
    const cell = v => Math.floor(v / c), key = (x, y, z) => `${x},${y},${z}`;
    atoms.forEach((a, k) => { if (sel[k]) { const q = key(cell(a.x), cell(a.y), cell(a.z)); grid.has(q) ? grid.get(q).push(a) : grid.set(q, [a]); } });
    atoms.forEach((a, k) => {
      const X = cell(a.x), Y = cell(a.y), Z = cell(a.z);
      for (let x = X - 1; x <= X + 1 && !out[k]; x++) for (let y = Y - 1; y <= Y + 1 && !out[k]; y++) for (let z = Z - 1; z <= Z + 1 && !out[k]; z++)
        if ((grid.get(key(x, y, z)) || []).some(b => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 <= d * d)) out[k] = 1;
    });
    return out;
  }
  function sameResidue(atoms, sel) {
    const id = a => `${a.chain}:${a.resi}`, hit = new Set();
    atoms.forEach((a, k) => { if (sel[k]) hit.add(id(a)); });
    return Uint8Array.from(atoms, a => hit.has(id(a)) ? 1 : 0);
  }
  function select(atoms, text) {
    const ev = f => f(ev);
    ev.atoms = atoms;
    return ev(parse(text));
  }
  root.VMDSel = { select };
  if (typeof module !== "undefined") module.exports = root.VMDSel;
})(typeof window === "undefined" ? globalThis : window);
