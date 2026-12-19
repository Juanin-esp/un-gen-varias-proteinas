"""Límites y permisos del chat cuando el servidor está en internet."""
import json
import threading
import urllib.error
import urllib.request
from functools import partial
from http.server import ThreadingHTTPServer

import pytest

import server


def test_limite_por_visitante_y_por_dia():
    lim = server.Limiter(per_visitor=2, per_day=3, window=300)
    assert [lim.allow("a", now=t) for t in (0, 1, 2)] == [True, True, False]
    assert lim.allow("b", now=3)
    assert not lim.allow("c", now=4)  # se agotó el día
    assert lim.allow("a", now=86400)


@pytest.fixture
def url(monkeypatch):
    monkeypatch.setenv("WEB_ORIGIN", "https://ejemplo.github.io")
    monkeypatch.setattr(server, "LIMITER", server.Limiter(per_visitor=1))
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), partial(server.Handler, directory=str(server.WEB)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_port}/api/"
    httpd.shutdown()


def _ask(url):
    body = json.dumps({"gene": "INS", "question": "Hola"}).encode()
    return urllib.request.urlopen(urllib.request.Request(url + "chat", data=body, headers={"Content-Type": "application/json"}))


def test_permite_la_pagina_publicada(url):
    r = urllib.request.urlopen(urllib.request.Request(url + "chat", method="OPTIONS"))
    assert r.status == 204
    assert r.headers["Access-Control-Allow-Origin"] == "https://ejemplo.github.io"


def test_responde_y_luego_frena(url, monkeypatch):
    monkeypatch.setattr(server.chat, "ask", lambda *a, **k: "Respuesta")
    assert json.loads(_ask(url).read()) == {"answer": "Respuesta"}
    with pytest.raises(urllib.error.HTTPError) as e:
        _ask(url)
    assert e.value.code == 429


def test_no_revela_el_error_de_la_api(url, monkeypatch):
    def falla(*a, **k):
        raise server.chat.ChatError("detalle interno", 502)
    monkeypatch.setattr(server.chat, "ask", falla)
    with pytest.raises(urllib.error.HTTPError) as e:
        _ask(url)
    assert "detalle interno" not in e.value.read().decode()
