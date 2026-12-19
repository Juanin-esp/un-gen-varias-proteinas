"""Extrae genes, exones y secuencias proteicas de los archivos de GENCODE."""
import gzip
import re

_ATTR = re.compile(r'(\S+) "([^"]*)"')


def _strip_version(tid: str) -> str:
    return tid.split(".")[0]


def load_gene(gtf_path: str, gene_name: str) -> dict:
    """Devuelve los transcritos codificantes de un gen."""
    return load_genes(gtf_path, [gene_name])[gene_name]


def load_genes(gtf_path: str, names: list) -> dict:
    """Lee el GTF una sola vez, en streaming, y devuelve {gen: transcritos codificantes}."""
    genes = {n: {"gene": n, "gene_id": None, "chrom": None, "strand": None, "transcripts": {}} for n in names}
    name_re = re.compile(r'gene_name "([^"]+)"')
    with gzip.open(gtf_path, "rt", encoding="utf-8") as fh:
        for line in fh:
            m = name_re.search(line)
            gene = genes.get(m.group(1)) if m else None
            if gene is None:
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
    for n, gene in genes.items():
        if gene["gene_id"] is None:
            raise KeyError(f"{n} no está en {gtf_path}")
        for t in gene["transcripts"].values():
            t["exons"].sort()
            t["cds"].sort()
    return genes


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
