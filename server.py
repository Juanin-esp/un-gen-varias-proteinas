"""Servidor local de la demo: sirve web/ y responde el chat en /api/chat usando la API de Grok.

Uso:
    python3 server.py            # http://localhost:8765, solo esta computadora
    python3 server.py --lan      # también visible para otros en la misma red (gastan tus créditos)

La clave va en un archivo .env junto a este (ver .env.example); nunca en la web ni en GitHub.

En un servicio como Render, que define la variable PORT, escucha en internet con límites de uso. Ahí la clave
se pone como variable de entorno y WEB_ORIGIN indica qué página publicada puede usar el chat.
"""
import argparse
import json
import os
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from pipeline import chat
from pipeline.vmd import desktop

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def config() -> dict:
    return {"api_key": os.environ.get("XAI_API_KEY", ""),
            "base_url": os.environ.get("GROK_BASE_URL", "https://api.grok.com/v1"),
            "model": os.environ.get("GROK_MODEL", "grok-4.3")}


class Limiter:
    """Frena el abuso del chat público: por visitante cada 5 minutos y en total por día."""

    def __init__(self, per_visitor: int = 10, per_day: int = 300, window: int = 300):
        self.per_visitor, self.per_day, self.window = per_visitor, per_day, window
        self.lock, self.hits, self.day, self.total = threading.Lock(), {}, None, 0

    def allow(self, visitor: str, now: float = None) -> bool:
        now = time.time() if now is None else now
        with self.lock:
            if self.day != int(now // 86400):
                self.day, self.total = int(now // 86400), 0
            self.hits = {v: r for v, h in self.hits.items() if (r := [t for t in h if now - t < self.window])}
            recent = self.hits.get(visitor, [])
            if self.total >= self.per_day or len(recent) >= self.per_visitor:
                return False
            self.hits[visitor] = recent + [now]
            self.total += 1
            return True


LIMITER = None  # solo en internet, ver main()


def catalog_genes() -> set:
    return {g["gene"] for g in json.loads((WEB / "data" / "catalog.json").read_text(encoding="utf-8"))}


class Handler(SimpleHTTPRequestHandler):
    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        # Sin esto el navegador puede mezclar datos viejos con código nuevo tras actualizar el proyecto
        self.send_header("Cache-Control", "no-cache")
        origin = os.environ.get("WEB_ORIGIN")
        if origin and self.path.startswith("/api/"):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        super().end_headers()

    def _body(self, limit: int) -> bytes:
        size = int(self.headers.get("Content-Length", 0))
        if not 0 < size <= limit:  # un tamaño negativo leería sin fin
            raise ValueError("Tamaño inválido")
        return self.rfile.read(size)

    def _local(self) -> bool:
        """Solo esta computadora, entrando por localhost (evita que otra web o la red abran programas)."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        return self.client_address[0] == "127.0.0.1" and host in ("localhost", "127.0.0.1")

    def _open_vmd(self):
        # Exigir JSON obliga al navegador a pedir permiso antes de aceptar peticiones de otras páginas
        if not self._local() or self.headers.get("Content-Type", "").split(";")[0] != "application/json":
            return self._json(403, {"error": "VMD solo se abre desde esta computadora."})
        try:
            gene = json.loads(self._body(1000))["gene"]
        except (ValueError, KeyError, TypeError):
            return self._json(400, {"error": "Petición inválida."})
        if not isinstance(gene, str) or gene not in catalog_genes():
            return self._json(400, {"error": "Gen desconocido."})
        data = json.loads((WEB / "data" / "genes" / f"{gene}.json").read_text(encoding="utf-8"))
        try:
            desktop.open_gene(data, WEB / "data")
        except OSError as e:
            return self._json(500, {"error": str(e)})
        return self._json(200, {"ok": True})

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Methods", "GET, POST")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "3600")
        self.end_headers()

    def do_GET(self):
        if self.path == "/api/status":
            c = config()
            return self._json(200, {"configured": bool(c["api_key"]), "model": c["model"],
                                    "vmd": self._local() and bool(desktop.find_vmd())})
        return super().do_GET()

    def do_POST(self):
        if self.path == "/api/vmd":
            return self._open_vmd()
        if self.path != "/api/chat":
            return self._json(404, {"error": "No existe."})
        try:
            req = json.loads(self._body(100_000))
            gene, question = req.get("gene"), (req.get("question") or "").strip()
        except (ValueError, AttributeError):
            return self._json(400, {"error": "Petición inválida."})
        if gene not in catalog_genes():  # evita leer archivos fuera del catálogo
            return self._json(400, {"error": "Gen desconocido."})
        if not question:
            return self._json(400, {"error": "Escribe una pregunta."})
        if LIMITER:
            # El último valor lo añade el servicio; los anteriores los puede inventar el visitante
            visitor = (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[-1].strip()
            if not LIMITER.allow(visitor):
                return self._json(429, {"error": "Hay muchas preguntas ahora mismo. Espera unos minutos."})
        data = json.loads((WEB / "data" / "genes" / f"{gene}.json").read_text(encoding="utf-8"))
        try:
            answer = chat.ask(data, req.get("history") or [], question, **config())
        except chat.ChatError as e:
            print(f"Error del chat: {e}", flush=True)
            # En internet no se muestran los detalles de la API
            return self._json(e.status, {"error": "La IA no está disponible ahora mismo." if LIMITER else str(e)})
        return self._json(200, {"answer": answer})


def main() -> None:
    global LIMITER
    ap = argparse.ArgumentParser()
    cloud = "PORT" in os.environ
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8765)))
    ap.add_argument("--lan", action="store_true", help="aceptar conexiones de otras computadoras de la red")
    args = ap.parse_args()
    load_env(ROOT / ".env")
    host = "0.0.0.0" if args.lan or cloud else "127.0.0.1"
    if cloud:
        LIMITER = Limiter(per_day=int(os.environ.get("CHAT_PER_DAY", 300)))
    c = config()
    print(f"Demo en http://localhost:{args.port}  ·  chat: {'listo, modelo ' + c['model'] if c['api_key'] else 'SIN CLAVE (añádela en .env)'}")
    if args.lan:
        print("Aviso: con --lan, cualquiera en esta red puede usar el chat con tus créditos.")
    ThreadingHTTPServer((host, args.port), partial(Handler, directory=str(WEB))).serve_forever()


if __name__ == "__main__":
    main()
