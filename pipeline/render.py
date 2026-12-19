"""Renders VMD de cada gen -> web/data/media/<GEN>.webp (animación de un giro completo).

Uso: .venv/bin/python -m pipeline.render [GEN ...]
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

from pipeline.vmd.desktop import find_vmd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web" / "data"
VMD = ROOT / "pipeline" / "vmd" / "vmd.sh"
TCL = ROOT / "pipeline" / "vmd" / "render.tcl"


def _command(args: list) -> list:
    """En Windows se llama a vmd.exe directamente; en macOS, al script que prepara sus rutas."""
    if os.name != "nt":
        return [str(VMD), str(TCL), *args]
    exe = find_vmd()
    if not exe:
        raise FileNotFoundError("No encontré VMD. Indica su ruta con la variable VMD_PATH.")
    return [exe, "-dispdev", "text", "-e", TCL.as_posix(), "-args", *args]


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


def render_gene(gene: str, frames: int = 36) -> Path:
    d = json.loads((DATA / "genes" / f"{gene}.json").read_text(encoding="utf-8"))
    a, b = d["isoforms"]
    pairs = d["comparison"]["pairs"]
    com_a = _sel(_runs([p[0] + 1 for p in pairs]))
    com_b = _sel(_runs([p[1] + 1 for p in pairs]))
    region = lambda rs: f"resid {_sel(rs)}" if rs else "none"
    only_a = region(d["comparison"]["only_in"][a["label"]])
    only_b = region(d["comparison"]["only_in"][b["label"]])
    with tempfile.TemporaryDirectory() as tmp:
        # VMD 1.9.4 para Windows a veces se cierra a mitad del render: se retoma desde el último fotograma completo
        for _ in range(8):
            # VMD en modo texto se cierra si su entrada estándar llega a EOF: se mantiene abierta hasta que termina
            proc = subprocess.Popen(_command([(DATA / a["structure"]["file"]).as_posix(), (DATA / b["structure"]["file"]).as_posix(),
                                              com_a, com_b, only_a, only_b, Path(tmp).as_posix(), str(frames), *(d["colors"][k] for k in ("a", "b", "diff"))]),
                                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                                    encoding="utf-8", errors="replace")
            log = proc.stdout.read()
            proc.wait()
            proc.stdin.close()
            if (Path(tmp) / "done").exists():
                break
            for last in sorted(Path(tmp).glob("frame_*.tga"))[-1:]:
                last.unlink()  # puede haber quedado a medias
        else:
            raise RuntimeError(f"VMD no terminó el render de {gene}:\n{log[-2000:]}")
        print(f"  RMSD de todos los comunes: {(Path(tmp) / 'vmd_rmsd.txt').read_text().strip()} Å según VMD, {d['comparison']['rmsd']} Å según el pipeline")
        imgs = [Image.open(p).convert("RGB").resize((760, 570), Image.LANCZOS)
                for p in sorted(Path(tmp).glob("frame_*.tga"))]
        out = DATA / "media" / f"{gene}.webp"
        out.parent.mkdir(exist_ok=True)
        imgs[0].save(out, save_all=True, append_images=imgs[1:], duration=110, loop=0, quality=72)
    print(f"  {out} ({out.stat().st_size // 1024} KB)")
    return out


if __name__ == "__main__":
    catalog = json.loads((ROOT / "pipeline" / "catalog.json").read_text(encoding="utf-8"))
    for g in catalog["genes"]:
        if not sys.argv[1:] or g["gene"] in sys.argv[1:]:
            print(f"== {g['gene']}")
            render_gene(g["gene"])
