"""Extrae genes, exones y secuencias proteicas de los archivos de GENCODE."""
import gzip
import re

_ATTR = re.compile(r'(\S+) "([^"]*)"')


def _strip_version(tid: str) -> str:
    return tid.split(".")[0]


def load_gene(gtf_path: str, gene_name: str) -> dict:
    """Lee el GTF en streaming y devuelve los transcritos codificantes de un gen."""
    needle = f'gene_name "{gene_name}";'
    gene = {"gene": gene_name, "gene_id": None, "chrom": None, "strand": None, "transcripts": {}}
    with gzip.open(gtf_path, "rt") as fh:
        for line in fh:
            if needle not in line:
                continue
            f = line.rstrip("\n").split("\t")
            feature, start, end = f[2], int(f[3]), int(f[4])
            attrs = dict(_ATTR.findall(f[8]))
            gene["gene_id"] = attrs["gene_id"]
            gene["chrom"], gene["strand"] = f[0], f[6]
            if feature == "gene" or attrs.get("transcript_type") != "protein_coding":
                continue
            tid = _strip_version(attrs["transcript_id"])
            t = gene["transcripts"].setdefault(
                tid, {"name": attrs["transcript_name"], "exons": [], "cds": [], "protein_id": None}
            )
            if feature == "exon":
                t["exons"].append([start, end])
            elif feature == "CDS":
                t["cds"].append([start, end])
                t["protein_id"] = attrs.get("protein_id")
    if gene["gene_id"] is None:
        raise KeyError(f"{gene_name} no está en {gtf_path}")
    for t in gene["transcripts"].values():
        t["exons"].sort()
        t["cds"].sort()
    return gene


def load_proteins(fasta_path: str, transcript_ids: set) -> dict:
    """Devuelve {ENST sin versión: secuencia de aminoácidos} para los transcritos pedidos."""
    out, current = {}, None
    with gzip.open(fasta_path, "rt") as fh:
        for line in fh:
            if line.startswith(">"):
                tid = _strip_version(line[1:].split("|")[1])
                current = tid if tid in transcript_ids else None
                if current:
                    out[current] = []
            elif current:
                out[current].append(line.strip())
    return {k: "".join(v) for k, v in out.items()}
