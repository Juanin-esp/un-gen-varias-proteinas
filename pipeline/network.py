"""Red de interacciones de STRING alrededor de los genes del catálogo -> web/data/network.json

Uso: .venv/bin/python -m pipeline.network
"""
import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = "https://string-db.org/api/json"
CALLER = "hackathon_isoformas"


def _get(endpoint: str, **params) -> list:
    params.update(species=9606, caller_identity=CALLER)
    url = f"{API}/{endpoint}?{urllib.parse.urlencode(params)}"
    with urllib.request.urlopen(url, timeout=120) as r:
        return json.load(r)


def build_network(genes: list, add_nodes: int = 250, score: int = 700) -> dict:
    partners = {}
    for g in genes:
        for row in _get("interaction_partners", identifiers=g, required_score=score, limit=50):
            partners.setdefault(row["preferredName_B"], g)
    edges = _get("network", identifiers="\r".join(genes), required_score=score, add_nodes=add_nodes)
    links, names = {}, set()
    for e in edges:
        a, b = sorted((e["preferredName_A"], e["preferredName_B"]))
        links[(a, b)] = max(links.get((a, b), 0), e["score"])
        names.update((a, b))
    names.update(genes)
    nodes = []
    for n in sorted(names):
        if n in genes:
            nodes.append({"id": n, "group": n, "catalog": True})
        else:
            nodes.append({"id": n, "group": partners.get(n, "outer"), "catalog": False})
    return {"nodes": nodes,
            "links": [{"source": a, "target": b, "score": s} for (a, b), s in links.items()],
            "source": f"STRING (Homo sapiens, score >= {score / 1000})"}


if __name__ == "__main__":
    catalog = json.loads((ROOT / "pipeline" / "catalog.json").read_text(encoding="utf-8"))
    net = build_network([g["gene"] for g in catalog["genes"]])
    out = ROOT / "web" / "data" / "network.json"
    out.write_text(json.dumps(net))
    print(f"{len(net['nodes'])} nodos, {len(net['links'])} conexiones -> {out}")
