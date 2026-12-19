"""IA de Guti, la mesa de ayuda: arma el contexto de un gen y consulta la API de Grok (compatible con OpenAI)."""
import json
import urllib.error
import urllib.request

MAX_HISTORY = 10
MAX_QUESTION = 1000

SYSTEM = """Eres Guti, el asistente de la mesa de ayuda y divulgador de biología molecular de una web de hackathon llamada "Tsáchi Bio 3D".
Respondes en español, en 2 a 5 frases claras, para un jurado que no es especialista.
Usa los datos del gen que se dan abajo: vienen de GENCODE 50, de modelos de AlphaFold DB y de cálculos de la propia web.
Si algo no está en los datos y no lo sabes con seguridad, dilo. No des consejos médicos.
Recuerda que las estructuras son predicciones de AlphaFold, no estructuras experimentales.

Datos del gen:
{context}"""


class ChatError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def _ranges(rs: list) -> str:
    return ", ".join(f"{s}–{e}" if s != e else str(s) for s, e in rs) or "ninguna"


def gene_context(d: dict) -> str:
    """Resumen compacto del gen (sin secuencias ni listas por residuo)."""
    cmp = d["comparison"]
    lines = [f"Gen {d['gene']}, cromosoma {d['chrom'].replace('chr', '')}, cadena {d['strand']}."]
    why = d.get("why", "").split(":", 1)[-1].strip() if d.get("why", "").startswith("BORRADOR") else d.get("why", "")
    if why:
        lines.append(f"Contexto biológico: {why}")
    if d.get("mechanism"):
        lines.append(f"Splicing: {d['mechanism']}")
    for iso in d["isoforms"]:
        s = iso.get("structure") or {}
        lines.append(f"- {iso['label']} ({iso['name']}, {iso['transcript']}): {iso['role']}. {iso['length']} aminoácidos. "
                     f"Solo en esta isoforma: posiciones {_ranges(cmp['only_in'].get(iso['label'], []))}. "
                     f"Estructura: {s.get('source', 'ninguna')} {s.get('uniprot', '')}, pLDDT medio {s.get('mean_plddt', '?')}/100."
                     + (f" {iso['description']}" if iso.get("description") else ""))
    lines.append(f"Aminoácidos comunes: {cmp['common_residues']}. RMSD con todos los comunes: {cmp.get('rmsd')} Å. "
                 f"RMSD con los {cmp.get('confident_residues', '?')} comunes de alta confianza (pLDDT ≥ 70): {cmp.get('rmsd_confident')} Å.")
    return "\n".join(lines)


def build_messages(d: dict, history: list, question: str) -> list:
    clean = [m for m in history if isinstance(m, dict) and m.get("role") in ("user", "assistant")
             and isinstance(m.get("content"), str)]
    clean = [{"role": m["role"], "content": m["content"][:MAX_QUESTION * 2]} for m in clean][-MAX_HISTORY:]
    return [{"role": "system", "content": SYSTEM.format(context=gene_context(d))}, *clean,
            {"role": "user", "content": question[:MAX_QUESTION]}]


def ask(d: dict, history: list, question: str, api_key: str,
        base_url: str = "https://api.grok.com/v1", model: str = "grok-4.3", timeout: int = 60) -> str:
    if not api_key:
        raise ChatError("Falta la clave de la API de Grok (XAI_API_KEY en el archivo .env).", 503)
    body = json.dumps({"model": model, "messages": build_messages(d, history, question),
                       "temperature": 0.4, "max_completion_tokens": 600}).encode()
    req = urllib.request.Request(f"{base_url.rstrip('/')}/chat/completions", data=body, method="POST",
                                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:300]
        raise ChatError(f"La API de Grok respondió {e.code}: {detail}", 502)
    except (urllib.error.URLError, TimeoutError) as e:
        raise ChatError(f"No se pudo conectar con la API de Grok ({e}). ¿Hay internet?", 504)
    try:
        return data["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, AttributeError):
        raise ChatError("Respuesta inesperada de la API de Grok.", 502)
