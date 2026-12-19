#!/bin/bash
# Ejecuta VMD en modo texto (sin ventana). Uso: pipeline/vmd/vmd.sh script.tcl arg1 arg2 ...
VMDDIR="${VMDDIR:-/Applications/VMD2b1.app/Contents/vmd2b1}"
export VMDDIR TCL_LIBRARY="$VMDDIR/scripts/tcl" STRIDE_BIN="$VMDDIR/stride_MACOSXARM64" TACHYON_BIN="$VMDDIR/tachyon_MACOSXARM64"
script="$1"; shift
exec "$VMDDIR/vmd_MACOSXARM64" -dispdev text -e "$script" -args "$@"
