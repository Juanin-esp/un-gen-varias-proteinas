"""Genera web/data/ a partir de catalog.json, GENCODE y AlphaFold DB.

Uso: .venv/bin/python -m pipeline.build [GEN ...]
"""
import json
import sys
from pathlib import Path

from pipeline.gencode import load_gene, load_proteins
from pipeline import structures as st

ROOT = Path(__file__).resolve().parents[1]
GENCODE = ROOT / "gencode_release_50"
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


def build_gene(entry: dict) -> dict:
    name = entry["gene"]
    print(f"== {name}")
    tids = [iso["transcript"] for iso in entry["isoforms"]]
    gene = load_gene(str(GTF), name)
    if not all(t in gene["transcripts"] for t in tids) and GTF_FULL.exists():
        gene = load_gene(str(GTF_FULL), name)  # isoforma fuera de 'basic'
    prots = load_proteins(str(FASTA), set(tids))

    isoforms = []
    for iso in entry["isoforms"]:
        t = iso["transcript"]
        seq = prots[t]
        pdb, version = st.fetch_alphafold(iso["uniprot"])
        rec = {**iso, "name": gene["transcripts"][t]["name"], "length": len(seq), "sequence": seq,
               "exons": gene["transcripts"][t]["exons"], "cds": gene["transcripts"][t]["cds"],
               "structure": None}
        if pdb:
            if st.pdb_sequence(pdb) != seq:
                print(f"  AVISO: la secuencia de AlphaFold {iso['uniprot']} no coincide con {t}")
            rec["structure"] = {"source": f"AlphaFold DB v{version}", "uniprot": iso["uniprot"],
                                "mean_plddt": st.mean_plddt(pdb), "plddt": st.plddt_per_residue(pdb),
                                "file": f"structures/{name}_{iso['label']}.pdb"}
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
        r, t = st.kabsch_transform(pa[ia], pb[ib])
        comparison["rmsd"] = round(st.kabsch_rmsd(pa[ia], pb[ib]), 2)
        # RMSD solo con residuos confiables (pLDDT >= 70 en ambas)
        conf = [(x, y) for x, y in pairs if a["structure"]["plddt"][x] >= 70 and b["structure"]["plddt"][y] >= 70]
        if len(conf) >= 3:
            cx, cy = [c[0] for c in conf], [c[1] for c in conf]
            comparison["rmsd_confident"] = round(st.kabsch_rmsd(pa[cx], pb[cy]), 2)
            comparison["confident_residues"] = len(conf)
        b["_pdb"] = st.transform_pdb(b["_pdb"], r, t)  # B superpuesta sobre A
        comparison["pairs"] = pairs

    (OUT / "structures").mkdir(parents=True, exist_ok=True)
    for iso in isoforms:
        if iso.get("_pdb"):
            (OUT / iso["structure"]["file"]).write_text(iso.pop("_pdb"))
    data = {"gene": name, "gene_id": gene["gene_id"], "chrom": gene["chrom"], "strand": gene["strand"],
            "why": entry.get("why", ""), "isoforms": isoforms, "comparison": comparison,
            "source": "GENCODE release 50 (GRCh38.p14)"}
    (OUT / "genes").mkdir(parents=True, exist_ok=True)
    (OUT / "genes" / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False))
    print(f"  {a['label']} {a['length']} aa / {b['label']} {b['length']} aa · RMSD {comparison['rmsd']} Å "
          f"(confiable: {comparison.get('rmsd_confident')} Å) · solo en {a['label']}: {comparison['only_in'][a['label']]}")
    return data


def main(only: list) -> None:
    catalog = json.loads((ROOT / "pipeline" / "catalog.json").read_text())
    index = []
    for entry in catalog["genes"]:
        if not only or entry["gene"] in only:
            build_gene(entry)
        index.append({"gene": entry["gene"], "labels": [i["label"] for i in entry["isoforms"]]})
    (OUT / "catalog.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main(sys.argv[1:])
