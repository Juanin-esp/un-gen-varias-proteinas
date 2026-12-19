"""Estructuras de AlphaFold DB, pLDDT, alineamiento de isoformas y RMSD."""
import json
import urllib.request

import numpy as np

AA3 = {
    "ALA": "A", "ARG": "R", "ASN": "N", "ASP": "D", "CYS": "C", "GLN": "Q", "GLU": "E",
    "GLY": "G", "HIS": "H", "ILE": "I", "LEU": "L", "LYS": "K", "MET": "M", "PHE": "F",
    "PRO": "P", "SER": "S", "THR": "T", "TRP": "W", "TYR": "Y", "VAL": "V",
}


def _ca_lines(pdb_text: str):
    return [l for l in pdb_text.splitlines() if l.startswith("ATOM") and l[12:16].strip() == "CA"]


def pdb_sequence(pdb_text: str) -> str:
    return "".join(AA3.get(l[17:20], "X") for l in _ca_lines(pdb_text))


def ca_coords(pdb_text: str) -> np.ndarray:
    return np.array([[float(l[30:38]), float(l[38:46]), float(l[46:54])] for l in _ca_lines(pdb_text)])


def mean_plddt(pdb_text: str) -> float:
    vals = [float(l[60:66]) for l in _ca_lines(pdb_text)]
    return round(sum(vals) / len(vals), 1)


def plddt_per_residue(pdb_text: str) -> list:
    return [float(l[60:66]) for l in _ca_lines(pdb_text)]


def fetch_alphafold(uniprot: str) -> tuple:
    """Devuelve (texto PDB, versión del modelo) desde AlphaFold DB, o (None, None) si no existe."""
    try:
        with urllib.request.urlopen(f"https://alphafold.ebi.ac.uk/api/prediction/{uniprot}", timeout=60) as r:
            entries = json.load(r)
        entry = next(e for e in entries if e["uniprotAccession"] == uniprot)
        with urllib.request.urlopen(entry["pdbUrl"], timeout=120) as r:
            return r.read().decode(), entry.get("latestVersion")
    except Exception as exc:  # API caída o isoforma ausente: el pipeline sigue
        print(f"  AlphaFold DB sin estructura para {uniprot}: {exc}")
        return None, None


def aligned_pairs(a: str, b: str, min_block: int = 5) -> list:
    """Pares (i en a, j en b) de residuos idénticos en bloques contiguos.

    Las isoformas difieren por exones enteros, así que se buscan bloques idénticos
    largos (no residuos sueltos que coinciden por azar).
    """
    from difflib import SequenceMatcher
    blocks = SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()
    return [(blk.a + k, blk.b + k) for blk in blocks if blk.size >= min_block for k in range(blk.size)]


def kabsch_transform(p: np.ndarray, q: np.ndarray) -> tuple:
    """Rotación R y traslación t que llevan q sobre p (q @ R.T + t ≈ p)."""
    pc, qc = p.mean(0), q.mean(0)
    h = (q - qc).T @ (p - pc)
    u, _, vt = np.linalg.svd(h)
    d = np.sign(np.linalg.det(vt.T @ u.T))
    r = vt.T @ np.diag([1, 1, d]) @ u.T
    return r, pc - qc @ r.T


def kabsch_rmsd(p: np.ndarray, q: np.ndarray) -> float:
    r, t = kabsch_transform(p, q)
    return float(np.sqrt(((q @ r.T + t - p) ** 2).sum(1).mean()))


def transform_pdb(pdb_text: str, r: np.ndarray, t: np.ndarray) -> str:
    out = []
    for l in pdb_text.splitlines():
        if l.startswith(("ATOM", "HETATM")):
            x = np.array([float(l[30:38]), float(l[38:46]), float(l[46:54])]) @ r.T + t
            l = f"{l[:30]}{x[0]:8.3f}{x[1]:8.3f}{x[2]:8.3f}{l[54:]}"
        out.append(l)
    return "\n".join(out) + "\n"
