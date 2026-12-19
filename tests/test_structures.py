import numpy as np

from pipeline.structures import aligned_pairs, ca_coords, mean_plddt, kabsch_rmsd, pdb_sequence

PDB = (
    "ATOM      1  N   MET A   1      0.000   0.000   0.000  1.00 90.00           N\n"
    "ATOM      2  CA  MET A   1      1.000   0.000   0.000  1.00 90.00           C\n"
    "ATOM      3  CA  GLY A   2      2.000   1.000   0.000  1.00 70.00           C\n"
    "ATOM      4  CA  LYS A   3      3.000   0.000   1.000  1.00 50.00           C\n"
)


def test_mean_plddt_uses_ca_bfactor():
    assert mean_plddt(PDB) == 70.0


def test_pdb_sequence_and_coords():
    assert pdb_sequence(PDB) == "MGK"
    assert ca_coords(PDB).shape == (3, 3)


def test_aligned_pairs_internal_deletion():
    a = "MSQSNREKAVVDFLSYKLSQKGYSWSQF"
    b = "MSQSNREKA" + "SYKLSQKGYSWSQF"  # falta "VVDFL" (índices 9-13 de a)
    pairs = aligned_pairs(a, b)
    assert pairs[:9] == [(i, i) for i in range(9)]
    assert (14, 9) in pairs
    assert len(pairs) == len(b)


def test_kabsch_rmsd_rotation_invariant():
    rng = np.random.default_rng(0)
    p = rng.normal(size=(20, 3))
    t = np.deg2rad(40)
    rot = np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]])
    q = p @ rot.T + np.array([5.0, -2.0, 1.0])
    assert kabsch_rmsd(p, q) < 1e-6
