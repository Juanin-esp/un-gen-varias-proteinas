import os
from pathlib import Path

from pipeline.gencode import load_gene, load_proteins

DATA = Path(os.environ.get("GENCODE_DIR") or Path(__file__).resolve().parents[1] / "gencode_release_50")
GTF = DATA / "gencode.v50.basic.annotation.gtf.gz"
FASTA = DATA / "gencode.v50.pc_translations.fa.gz"

BCL_XL = "ENST00000307677"
BCL_XS = "ENST00000376055"


def test_load_gene_bcl2l1():
    g = load_gene(str(GTF), "BCL2L1")
    assert g["gene"] == "BCL2L1"
    assert g["gene_id"].startswith("ENSG00000171552")
    assert g["chrom"] == "chr20"
    assert g["strand"] == "-"
    assert BCL_XL in g["transcripts"] and BCL_XS in g["transcripts"]
    xl = g["transcripts"][BCL_XL]
    assert xl["name"] == "BCL2L1-201"
    assert len(xl["exons"]) >= 2 and len(xl["cds"]) >= 2
    assert all(s <= e for s, e in xl["exons"])


def test_load_proteins_lengths():
    p = load_proteins(str(FASTA), {BCL_XL, BCL_XS})
    assert len(p[BCL_XL]) == 233
    assert len(p[BCL_XS]) == 170
    assert p[BCL_XL].startswith("M")
