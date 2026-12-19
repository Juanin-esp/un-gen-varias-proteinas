// Exones compartidos por la portada y la página de gen
const inRanges = (rs, v) => rs.some(([s, e]) => v >= s && v <= e);

// Trozos de ambas isoformas, en orden 5'→3', con la isoforma que usa cada uno
function segments(A, B, strand, part) {
  const cuts = [...new Set([...A[part], ...B[part]].flatMap(([s, e]) => [s, e + 1]))].sort((x, y) => x - y);
  const out = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const s = cuts[i], e = cuts[i + 1] - 1, a = inRanges(A[part], s), b = inRanges(B[part], s);
    if (a || b) out.push({ s, e, a, b, bp: e - s + 1 });
  }
  return strand === "-" ? out.reverse() : out;
}

// Parte que se traduce; si es idéntica en las dos (como en INS), los exones completos
function spliceSegments(d) {
  const [A, B] = d.isoforms, cds = segments(A, B, d.strand, "cds");
  const utr = !cds.some(x => x.a !== x.b);
  return { utr, segs: utr ? segments(A, B, d.strand, "exons") : cds };
}
