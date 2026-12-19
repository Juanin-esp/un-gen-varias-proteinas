"""Abre un gen en el VMD de escritorio (OpenGL), con las dos isoformas lado a lado y los colores de la web."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

CANDIDATES = [
    r"C:\Program Files\VMD\vmd.exe",
    r"C:\Program Files\University of Illinois\VMD\vmd.exe",
    r"C:\Program Files (x86)\University of Illinois\VMD\vmd.exe",
    "/Applications/VMD2b1.app/Contents/vmd2b1/vmd_MACOSXARM64",
]


def find_vmd():
    """Ruta de VMD: variable VMD_PATH, el PATH del sistema o las carpetas de instalación habituales."""
    env = os.environ.get("VMD_PATH")
    if env:
        return env if Path(env).is_file() else None
    return shutil.which("vmd") or next((c for c in CANDIDATES if Path(c).is_file()), None)


def _resid(ranges: list) -> str:
    return "resid " + " ".join(f"{s} to {e}" for s, e in ranges) if ranges else "none"


def scene(d: dict, data_dir: Path) -> str:
    """Script Tcl de la escena. Solo usa rutas y rangos generados por el pipeline."""
    a, b = d["isoforms"]
    only = d["comparison"]["only_in"]
    rgb = lambda k: " ".join(f"{int(d['colors'][k][i:i + 2], 16) / 255:.3f}" for i in (1, 3, 5))
    path = lambda iso: (Path(data_dir) / iso["structure"]["file"]).resolve().as_posix()
    return f"""# {d['gene']}: izquierda {a['transcript']}, derecha {b['transcript']}
color change rgb 0 {rgb('a')}
color change rgb 7 {rgb('b')}
color change rgb 4 {rgb('diff')}
color change rgb 8 1.000 1.000 1.000
color Display Background 8
catch {{display rendermode GLSL}}
display projection Orthographic
display depthcue off
axes location LowerLeft
proc isoforma {{ruta color cambio}} {{
  set m [mol new $ruta type pdb waitfor all]
  mol delrep 0 $m
  # Después de mol new, que restablece el estilo por defecto
  mol representation NewCartoon 0.32 12 4.5
  mol material Opaque
  mol color ColorID $color
  mol selection "not ($cambio)"
  mol addrep $m
  mol color ColorID 4
  mol selection $cambio
  mol addrep $m
  return $m
}}
set izq [isoforma {{{path(a)}}} 0 {{{_resid(only[a['label']])}}}]
set der [isoforma {{{path(b)}}} 7 {{{_resid(only[b['label']])}}}]
set ta [atomselect $izq all]
set tb [atomselect $der all]
set maxa [lindex [measure minmax $ta] 1 0]
set minb [lindex [measure minmax $tb] 0 0]
$tb moveby [list [expr {{$maxa - $minb + 15}}] 0 0]
mol top $izq
display resetview
# La vista se centra en la izquierda: se encuadra el conjunto
set ambas_min [lindex [measure minmax $ta] 0]
set ambas_max [lindex [measure minmax $tb] 1]
set centro {{}}
foreach p $ambas_min q $ambas_max {{ lappend centro [expr {{-($p + $q) / 2.0}}] }}
set s [expr {{2.6 / ([lindex $ambas_max 0] - [lindex $ambas_min 0])}}]
foreach m [list $izq $der] {{
  molinfo $m set center_matrix [list [transoffset $centro]]
  molinfo $m set global_matrix [list [transidentity]]
  molinfo $m set scale_matrix [list [list "$s 0 0 0" "0 $s 0 0" "0 0 $s 0" "0 0 0 1"]]
}}
menu main on
menu graphics on
"""


def open_gene(d: dict, data_dir: Path) -> None:
    vmd = find_vmd()
    if not vmd:
        raise FileNotFoundError("No encontré VMD. Indica su ruta con la variable VMD_PATH.")
    with tempfile.NamedTemporaryFile("w", suffix=".tcl", prefix="isoformas_", encoding="utf-8", delete=False) as tcl:
        tcl.write(scene(d, data_dir))
    subprocess.Popen([vmd, "-e", tcl.name])
