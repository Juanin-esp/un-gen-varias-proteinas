"""Genera web/data/ a partir de catalog.json, GENCODE y AlphaFold DB.

Uso: .venv/bin/python -m pipeline.build [GEN ...]
"""
import json
import os
import sys
from pathlib import Path

from pipeline.gencode import load_genes, load_proteins
from pipeline import structures as st

ROOT = Path(__file__).resolve().parents[1]
GENCODE = Path(os.environ.get("GENCODE_DIR") or ROOT / "gencode_release_50")
GTF = GENCODE / "gencode.v50.basic.annotation.gtf.gz"
GTF_FULL = GENCODE / "gencode.v50.annotation.gtf.gz"
FASTA = GENCODE / "gencode.v50.pc_translations.fa.gz"
OUT = ROOT / "web" / "data"


def _ranges(idx: list) -> list:
    """[3,4,5,9,10] -> [[3,5],[9,10]] (posiciones 1-based)."""
    out = []
    for i in sorted(idx):
        if out and i == out[-1][1] + 1:
            out[-1][1] = i
        else:
            out.append([i, i])
    return out


def local_structure(name: str, transcript: str, seq: str) -> tuple:
    """Estructura ya publicada en web/data, para no perderla si AlphaFold DB no responde.

    Devuelve (texto PDB, fuente) o (None, None). Solo se usa si la secuencia coincide.
    """
    path = OUT / "structures" / f"{name}_{transcript}.pdb"
    if not path.exists():
        return None, None
    pdb = path.read_text(encoding="utf-8")
    if st.pdb_sequence(pdb) != seq:
        return None, None
    source = "AlphaFold DB"
    try:
        old = json.loads((OUT / "genes" / f"{name}.json").read_text(encoding="utf-8"))
        source = next(i["structure"]["source"] for i in old["isoforms"]
                      if i["transcript"] == transcript and i.get("structure"))
    except (OSError, ValueError, KeyError, StopIteration):
        pass
    return pdb, source


def build_gene(entry: dict, gene: dict, prots: dict) -> dict:
    name = entry["gene"]
    print(f"== {name}")

    isoforms = []
    for iso in entry["isoforms"]:
        t = iso["transcript"]
        seq = prots[t]
        pdb, version = st.fetch_alphafold(iso["uniprot"])
        source = f"AlphaFold DB v{version}"
        if not pdb:  # sin conexión o API caída: se conserva la copia local
            pdb, source = local_structure(name, t, seq)
            if pdb:
                print(f"  Se conserva la estructura local de {t}")
        rec = {**iso, "name": gene["transcripts"][t]["name"], "length": len(seq), "sequence": seq,
               "exons": gene["transcripts"][t]["exons"], "cds": gene["transcripts"][t]["cds"],
               "structure": None}
        if pdb:
            if st.pdb_sequence(pdb) != seq:
                print(f"  AVISO: la secuencia de AlphaFold {iso['uniprot']} no coincide con {t}")
            rec["structure"] = {"source": source, "uniprot": iso["uniprot"],
                                "mean_plddt": st.mean_plddt(pdb), "plddt": st.plddt_per_residue(pdb),
                                "file": f"structures/{name}_{t}.pdb"}
            rec["_pdb"] = pdb
        isoforms.append(rec)

    a, b = isoforms[0], isoforms[1]
    pairs = st.aligned_pairs(a["sequence"], b["sequence"])
    comparison = {"common_residues": len(pairs),
                  "only_in": {a["label"]: _ranges([i + 1 for i in set(range(a["length"])) - {p[0] for p in pairs}]),
                              b["label"]: _ranges([j + 1 for j in set(range(b["length"])) - {p[1] for p in pairs}])},
                  "rmsd": None}
    if a.get("_pdb") and b.get("_pdb"):
        pa, pb = st.ca_coords(a["_pdb"]), st.ca_coords(b["_pdb"])
        ia, ib = [p[0] for p in pairs], [p[1] for p in pairs]
        comparison["rmsd"] = round(st.kabsch_rmsd(pa[ia], pb[ib]), 2)
        # RMSD solo con residuos confiables (pLDDT >= 70 en ambas)
        conf = [(x, y) for x, y in pairs if a["structure"]["plddt"][x] >= 70 and b["structure"]["plddt"][y] >= 70]
        if len(conf) >= 3:
            cx, cy = [c[0] for c in conf], [c[1] for c in conf]
            comparison["rmsd_confident"] = round(st.kabsch_rmsd(pa[cx], pb[cy]), 2)
            comparison["confident_residues"] = len(conf)
        # La superposición usa la parte confiable si alcanza; las colas desordenadas la deformarían
        fit = conf if len(conf) >= 20 else pairs
        r, t = st.kabsch_transform(pa[[p[0] for p in fit]], pb[[p[1] for p in fit]])
        b["_pdb"] = st.transform_pdb(b["_pdb"], r, t)  # B superpuesta sobre A
        comparison["pairs"] = pairs

    (OUT / "structures").mkdir(parents=True, exist_ok=True)
    for iso in isoforms:
        if iso.get("_pdb"):
            (OUT / iso["structure"]["file"]).write_text(iso.pop("_pdb"), encoding="utf-8", newline="\n")
    data = {"gene": name, "gene_id": gene["gene_id"], "chrom": gene["chrom"], "strand": gene["strand"],
            **{k: v for k, v in entry.items() if k != "isoforms"}, "isoforms": isoforms, "comparison": comparison,
            "source": "GENCODE release 50 (GRCh38.p14)"}
    (OUT / "genes").mkdir(parents=True, exist_ok=True)
    (OUT / "genes" / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8", newline="\n")
    print(f"  {a['label']} {a['length']} aa / {b['label']} {b['length']} aa · RMSD {comparison['rmsd']} Å "
          f"(confiable: {comparison.get('rmsd_confident')} Å) · solo en {a['label']}: {comparison['only_in'][a['label']]}")
    return data


def main(only: list) -> None:
    catalog = json.loads((ROOT / "pipeline" / "catalog.json").read_text(encoding="utf-8"))
    todo = [e for e in catalog["genes"] if not only or e["gene"] in only]
    tids = {i["transcript"] for e in todo for i in e["isoforms"]}
    genes = load_genes(str(GTF), [e["gene"] for e in todo])
    if tids - {t for g in genes.values() for t in g["transcripts"]} and GTF_FULL.exists():
        genes = load_genes(str(GTF_FULL), [e["gene"] for e in todo])  # alguna isoforma no está en 'basic'
    prots = load_proteins(str(FASTA), tids)
    index = []
    for entry in catalog["genes"]:
        entry.setdefault("colors", {"a": "#0B5D43", "b": "#43B97F", "diff": "#D9982B"})
        if not only or entry["gene"] in only:
            build_gene(entry, genes[entry["gene"]], prots)
        index.append({"gene": entry["gene"], "name": entry.get("official_name", ""), "question": entry.get("question", ""),
                      "why": entry.get("why", ""), "fates": [i.get("fate", {}).get("text", "") for i in entry["isoforms"]],
                      "labels": [i["label"] for i in entry["isoforms"]], "colors": entry["colors"]})
    (OUT / "catalog.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main(sys.argv[1:])
