import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "pipeline" / "catalog.json").read_text(encoding="utf-8"))["genes"]


def test_parts_fit_in_left_isoform_and_match_web_data():
    """Las etiquetas de los visores apuntan a residuos que existen y la web usa las del catálogo."""
    for entry in CATALOG:
        data = json.loads((ROOT / "web" / "data" / "genes" / f"{entry['gene']}.json").read_text(encoding="utf-8"))
        assert data["parts"] == entry["parts"], entry["gene"]
        for part in entry["parts"]:
            start, end = part["range"]
            assert 1 <= start <= end <= data["isoforms"][0]["length"], (entry["gene"], part["name"])
            assert part["what"]
