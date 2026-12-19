"""Renders VMD de cada gen -> web/data/media/<GEN>.webp (animación de un giro completo).

Uso: .venv/bin/python -m pipeline.render [GEN ...]
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web" / "data"
VMD = ROOT / "pipeline" / "vmd" / "vmd.sh"
TCL = ROOT / "pipeline" / "vmd" / "render.tcl"


def _sel(ranges: list) -> str:
    return " ".join(f"{s} to {e}" for s, e in ranges)


def _runs(idx: list) -> list:
    out = []
    for i in sorted(idx):
        if out and i == out[-1][1] + 1:
            out[-1][1] = i
        else:
            out.append([i, i])
    return out


def render_gene(gene: str, frames: int = 72) -> Path:
    d = json.loads((DATA / "genes" / f"{gene}.json").read_text())
    a, b = d["isoforms"]
    pairs = d["comparison"]["pairs"]
    com_a = _sel(_runs([p[0] + 1 for p in pairs]))
    com_b = _sel(_runs([p[1] + 1 for p in pairs]))
    region = lambda rs: f"resid {_sel(rs)}" if rs else "none"
    only_a = region(d["comparison"]["only_in"][a["label"]])
    only_b = region(d["comparison"]["only_in"][b["label"]])
    with tempfile.TemporaryDirectory() as tmp:
        # VMD en modo texto se cierra si su entrada estándar llega a EOF: se mantiene abierta hasta que termina
        proc = subprocess.Popen([str(VMD), str(TCL), str(DATA / a["structure"]["file"]), str(DATA / b["structure"]["file"]),
                                 com_a, com_b, only_a, only_b, tmp, str(frames)],
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        log = proc.stdout.read()
        proc.wait()
        proc.stdin.close()
        if "VMD_DONE" not in log:
            raise RuntimeError(f"VMD no terminó el render de {gene}:\n{log[-2000:]}")
        print(f"  RMSD según VMD (todos los comunes): {(Path(tmp) / 'vmd_rmsd.txt').read_text().strip()} Å")
        imgs = [Image.open(p).convert("RGB").resize((960, 720), Image.LANCZOS)
                for p in sorted(Path(tmp).glob("frame_*.tga"))]
        out = DATA / "media" / f"{gene}.webp"
        out.parent.mkdir(exist_ok=True)
        imgs[0].save(out, save_all=True, append_images=imgs[1:], duration=60, loop=0, quality=80)
        imgs[0].save(DATA / "media" / f"{gene}.png")
    print(f"  {out} ({out.stat().st_size // 1024} KB)")
    return out


if __name__ == "__main__":
    catalog = json.loads((ROOT / "pipeline" / "catalog.json").read_text())
    for g in catalog["genes"]:
        if not sys.argv[1:] or g["gene"] in sys.argv[1:]:
            print(f"== {g['gene']}")
            render_gene(g["gene"])
