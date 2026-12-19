# Uso: vmd.sh render.tcl <pdbA> <pdbB> <residuos_comunes_A> <residuos_comunes_B> <solo_A> <dir_salida> <n_fotogramas>
# Los residuos van como texto de selección VMD, p. ej. "1 to 125 189 to 233".
lassign $argv pdbA pdbB comA comB onlyA outdir nframes
file mkdir $outdir

set a [mol new $pdbA]
set b [mol new $pdbB]

# RMSD con VMD sobre los Cα comunes (comprobación independiente del pipeline)
set sa [atomselect $a "name CA and resid $comA"]
set sb [atomselect $b "name CA and resid $comB"]
set rmsd [measure rmsd $sb $sa]
set fit [measure fit $sb $sa]
set rmsd_fit [measure rmsd $sb $sa]
puts "VMD_RMSD [format %.2f $rmsd] ($sa [$sa num] Cα)"
set fh [open "$outdir/vmd_rmsd.txt" w]; puts $fh [format %.2f $rmsd]; close $fh

# Colores de la web
color change rgb 0 0.357 0.486 1.0   ;# azul DAPI  -> isoforma B
color change rgb 1 1.0 0.361 0.541   ;# rojo mCherry -> solo en A
color change rgb 2 0.541 0.576 0.71  ;# gris lavanda -> A común
color change rgb 8 0.027 0.039 0.122 ;# fondo campo oscuro
color Display Background white
color Display Background 8
display projection orthographic
display depthcue off
axes location off

foreach m [list $a $b] { mol delrep 0 $m }
mol representation NewCartoon 0.32 12 4.5
mol color ColorID 2
mol selection "not resid $onlyA"
mol material AOChalky
mol addrep $a
mol color ColorID 1
mol selection "resid $onlyA"
mol addrep $a
mol color ColorID 0
mol selection "all"
mol addrep $b

display resize 1280 960
mol top $a
display resetview
scale by 2.1

for {set i 0} {$i < $nframes} {incr i} {
  render TachyonInternal [format "%s/frame_%03d.tga" $outdir $i]
  rotate y by [expr {360.0 / $nframes}]
}
puts "VMD_DONE"
quit
