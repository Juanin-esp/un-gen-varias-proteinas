# Uso: vmd.sh render.tcl <pdbA> <pdbB> <residuos_comunes_A> <residuos_comunes_B> <solo_A> <solo_B> <dir_salida> <n_fotogramas> <color_A> <color_B> <color_cambio>
# Comunes: rangos de residuos ("1 to 125 189 to 233"). solo_A/solo_B: selección VMD completa ("resid 126 to 188" o "none").
lassign $argv pdbA pdbB comA comB onlyA onlyB outdir nframes colA colB colDiff
file mkdir $outdir

set a [mol new $pdbA]
set b [mol new $pdbB]

# Estructura secundaria con STRIDE externo (el STRIDE interno de VMD 2.0b1 se cierra con proteínas grandes)
proc assign_ss {mol pdb} {
  set out [exec $::env(STRIDE_BIN) $pdb]
  foreach line [split $out "\n"] {
    if {[string range $line 0 2] ne "ASG"} continue
    set resid [string trim [string range $line 11 14]]
    set code [string index $line 24]
    if {$code eq "b"} { set code B }
    set sel [atomselect $mol "resid $resid"]
    $sel set structure $code
    $sel delete
  }
}
# Solo si vmd.sh lo indica (macOS); en Windows el STRIDE interno funciona
if {[info exists ::env(STRIDE_BIN)]} {
  assign_ss $a $pdbA
  assign_ss $b $pdbB
}

# RMSD con VMD sobre los Cα comunes (comprobación independiente del pipeline)
set sa [atomselect $a "name CA and resid $comA"]
set sb [atomselect $b "name CA and resid $comB"]
# Los PDB vienen superpuestos por la parte confiable: aquí se ajustan todos los comunes, se mide y se deshace
set fit [measure fit $sb $sa]
$sb move $fit
set rmsd [measure rmsd $sb $sa]
$sb move [measure inverse $fit]
puts "VMD_RMSD [format %.2f $rmsd] ($sa [$sa num] Cα)"
set fh [open "$outdir/vmd_rmsd.txt" w]; puts $fh [format %.2f $rmsd]; close $fh

# Colores del gen, los mismos de la web (#RRGGBB)
proc color_web {id hex} {
  scan $hex "#%2x%2x%2x" r g b
  color change rgb $id [expr {$r / 255.0}] [expr {$g / 255.0}] [expr {$b / 255.0}]
}
color_web 0 $colB    ;# isoforma B (derecha)
color_web 1 $colDiff ;# solo en A
color_web 2 $colA    ;# A común (izquierda)
color_web 3 $colDiff ;# solo en B
color change rgb 8 1.0 1.0 1.0 ;# fondo blanco
color Display Background white
color Display Background 8
display projection orthographic
display depthcue off
axes location off

foreach m [list $a $b] { mol delrep 0 $m }
mol representation NewCartoon 0.32 12 4.5
mol color ColorID 2
mol selection "not ($onlyA)"
mol material AOChalky
mol addrep $a
mol color ColorID 1
mol selection "$onlyA"
mol addrep $a
mol color ColorID 0
mol selection "not ($onlyB)"
mol addrep $b
mol color ColorID 3
mol selection "$onlyB"
mol addrep $b

display resize 1024 768
mol top $a
display resetview
scale by 2.1

for {set i 0} {$i < $nframes} {incr i} {
  set frame [format "%s/frame_%03d.tga" $outdir $i]
  if {![file exists $frame]} { render TachyonInternal $frame }
  rotate y by [expr {360.0 / $nframes}]
}
close [open "$outdir/done" w] ;# VMD en Windows pierde el final de su salida al cerrarse
puts "VMD_DONE"
quit
