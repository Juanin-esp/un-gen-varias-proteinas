import json
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

import server
from pipeline.vmd import desktop

DATA = Path(server.WEB) / "data"
GENES = [g["gene"] for g in json.loads((DATA / "catalog.json").read_text(encoding="utf-8"))]


@pytest.mark.parametrize("gene", GENES)
def test_scene_points_to_existing_structures(gene):
    d = json.loads((DATA / "genes" / f"{gene}.json").read_text(encoding="utf-8"))
    tcl = desktop.scene(d, DATA)
    for iso in d["isoforms"]:
        path = (DATA / iso["structure"]["file"]).resolve()
        assert path.is_file()
        assert path.as_posix() in tcl
    assert tcl.count("{") == tcl.count("}")


@pytest.fixture
def post(monkeypatch):
    opened = []
    monkeypatch.setattr(desktop, "open_gene", lambda d, _: opened.append(d["gene"]))
    srv = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    def send(body, **headers):
        req = urllib.request.Request(f"http://127.0.0.1:{srv.server_port}/api/vmd", json.dumps(body).encode(),
                                     {"Content-Type": "application/json", **headers})
        try:
            return urllib.request.urlopen(req).status, opened
        except urllib.error.HTTPError as e:
            return e.code, opened
    yield send
    srv.shutdown()
    srv.server_close()


def test_vmd_opens_only_catalog_genes_from_this_computer(post):
    assert post({"gene": "INS"}) == (200, ["INS"])
    assert post({"gene": "../server"}) == (400, ["INS"])
    assert post({"gene": "INS"}, **{"Content-Type": "text/plain"}) == (403, ["INS"])
    assert post({"gene": "INS"}, Host="otra-web.com") == (403, ["INS"])
