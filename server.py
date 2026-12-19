"""Servidor local de la demo: sirve web/ y responde el chat en /api/chat usando la API de Grok.

Uso:
    python3 server.py            # http://localhost:8765, solo esta computadora
    python3 server.py --lan      # también visible para otros en la misma red (gastan tus créditos)

La clave va en un archivo .env junto a este (ver .env.example); nunca en la web ni en GitHub.
"""
import argparse
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from pipeline import chat

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def config() -> dict:
    return {"api_key": os.environ.get("XAI_API_KEY", ""),
            "base_url": os.environ.get("GROK_BASE_URL", "https://api.grok.com/v1"),
            "model": os.environ.get("GROK_MODEL", "grok-4.3")}


def catalog_genes() -> set:
    return {g["gene"] for g in json.loads((WEB / "data" / "catalog.json").read_text())}


class Handler(SimpleHTTPRequestHandler):
    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/status":
            c = config()
            return self._json(200, {"configured": bool(c["api_key"]), "model": c["model"]})
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/chat":
            return self._json(404, {"error": "No existe."})
        try:
            size = int(self.headers.get("Content-Length", 0))
            req = json.loads(self.rfile.read(min(size, 100_000)))
            gene, question = req.get("gene"), (req.get("question") or "").strip()
        except (ValueError, AttributeError):
            return self._json(400, {"error": "Petición inválida."})
        if gene not in catalog_genes():  # evita leer archivos fuera del catálogo
            return self._json(400, {"error": "Gen desconocido."})
        if not question:
            return self._json(400, {"error": "Escribe una pregunta."})
        data = json.loads((WEB / "data" / "genes" / f"{gene}.json").read_text())
        try:
            answer = chat.ask(data, req.get("history") or [], question, **config())
        except chat.ChatError as e:
            return self._json(e.status, {"error": str(e)})
        return self._json(200, {"answer": answer})


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--lan", action="store_true", help="aceptar conexiones de otras computadoras de la red")
    args = ap.parse_args()
    load_env(ROOT / ".env")
    host = "0.0.0.0" if args.lan else "127.0.0.1"
    c = config()
    print(f"Demo en http://localhost:{args.port}  ·  chat: {'listo, modelo ' + c['model'] if c['api_key'] else 'SIN CLAVE (añádela en .env)'}")
    if args.lan:
        print("Aviso: con --lan, cualquiera en esta red puede usar el chat con tus créditos.")
    ThreadingHTTPServer((host, args.port), partial(Handler, directory=str(WEB))).serve_forever()


if __name__ == "__main__":
    main()
