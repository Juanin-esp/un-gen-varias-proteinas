"""La regeneración sin conexión no debe borrar estructuras que ya estaban bien."""
import json

from pipeline import build

PDB = (
    "ATOM      1  CA  MET A   1      1.000   0.000   0.000  1.00 90.00           C\n"
    "ATOM      2  CA  GLY A   2      2.000   1.000   0.000  1.00 70.00           C\n"
)


def _publicar(tmp_path):
    (tmp_path / "structures").mkdir()
    (tmp_path / "genes").mkdir()
    (tmp_path / "structures" / "GEN_ENST1.pdb").write_text(PDB)
    ficha = {"isoforms": [{"transcript": "ENST1", "structure": {"source": "AlphaFold DB v6"}}]}
    (tmp_path / "genes" / "GEN.json").write_text(json.dumps(ficha))


def test_conserva_la_estructura_local(tmp_path, monkeypatch):
    _publicar(tmp_path)
    monkeypatch.setattr(build, "OUT", tmp_path)
    assert build.local_structure("GEN", "ENST1", "MG") == (PDB, "AlphaFold DB v6")


def test_descarta_la_copia_si_la_secuencia_cambio(tmp_path, monkeypatch):
    _publicar(tmp_path)
    monkeypatch.setattr(build, "OUT", tmp_path)
    assert build.local_structure("GEN", "ENST1", "MK") == (None, None)
    assert build.local_structure("GEN", "ENST2", "MG") == (None, None)
