# Explorador de isoformas 3D — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web estática que muestra una red de proteínas y, por gen, sus isoformas en 3D superpuestas con RMSD y exones.

**Architecture:** Pipeline Python offline (`pipeline/`) genera `web/data/` (JSON + PDB + imágenes). Web estática (`web/`) en HTML/JS plano con librerías vendorizadas en `web/vendor/`. VMD en modo texto para alinear, RMSD y renders.

**Tech Stack:** Python 3.13 (venv `.venv`), requests, pytest; ESMFold API (`https://api.esmatlas.com/foldSequence/v1/pdb/`); STRING API; 3d-force-graph; 3Dmol.js; VMD 2b1 (`/Applications/VMD2b1.app/Contents/vmd2b1/vmd_MACOSXARM64`).

**Spec:** `docs/superpowers/specs/2026-12-19-isoformas-design.md`

## Global Constraints

- Fecha límite 17:00 del 2026-12-19. Un gen (BCL2L1) de punta a punta antes de añadir más.
- Catálogo en `pipeline/catalog.json`: por gen, nombre, 2 transcritos ENST (o UniProt) y texto de Bio.
- Isoformas < 400 aa (límite ESMFold).
- La demo funciona sin internet: nada por CDN en `web/`.
- Cada estructura indica origen ("ESMFold") y pLDDT medio (columna B-factor del PDB).

## Review Focus

- Isoforma que no está en `basic` → buscar en la anotación comprehensive (`gencode.v50.annotation.gtf.gz`).
- ESMFold caído o secuencia > 400 aa → el pipeline no se detiene; marca la isoforma como "sin estructura" y la web lo muestra.
- Abrir `web/index.html` con `file://` bloquea `fetch` → servir con `python3 -m http.server` desde `web/`.
- Gen con más de 2 isoformas codificantes → solo las 2 del catálogo.
- Archivos .gz grandes → leer en streaming, sin cargar el GTF completo en memoria.

---

### Task 1: Extracción GENCODE

**Files:** Create `pipeline/gencode.py`, `pipeline/catalog.json`; Test `tests/test_gencode.py`

**Interfaces — Produces:**
- `load_gene(gtf_path: str, gene_name: str) -> dict` → `{"gene": str, "gene_id": str, "chrom": str, "strand": str, "transcripts": {ENST_sin_version: {"name": str, "exons": [[start,end],...], "cds": [[start,end],...], "protein_id": str}}}`
- `load_proteins(fasta_path: str, transcript_ids: set[str]) -> dict[str, str]` (ENST sin versión → secuencia aa)

- [ ] Test: `load_gene(basic_gtf, "BCL2L1")` contiene ≥2 transcritos; el transcrito de Bcl-xL produce proteína de 233 aa y el de Bcl-xS de 170 aa.
- [ ] Implementar (lectura gzip en streaming, filtrando por `gene_name "X"`).
- [ ] Pasar test. Escribir `web/data/genes/BCL2L1.json` con exones + secuencias.

### Task 2: Estructuras + RMSD

**Files:** Create `pipeline/structures.py`, `pipeline/vmd_align.tcl`; Test `tests/test_structures.py`

**Interfaces — Produces:** `fold(seq: str, out_path: str) -> float | None` (pLDDT medio, None si falla); `rmsd(pdb_a, pdb_b) -> float` vía VMD en modo texto, alineando Cα de la región común (alineamiento global de secuencias).

- [ ] Test: `mean_plddt` de un PDB de ejemplo; mapeo de residuos comunes de dos secuencias con una deleción interna.
- [ ] Implementar, plegar ambas isoformas de BCL2L1 y guardar en `web/data/structures/`. Añadir RMSD y pLDDT al JSON del gen.

### Task 3: Red STRING

**Files:** Create `pipeline/network.py`; output `web/data/network.json` (`{"nodes":[{"id","group","catalog":bool}],"links":[{"source","target","score"}]}`)

- [ ] Consultar `interaction_partners` (species 9606, `required_score` 700, `limit` 50) por gen del catálogo; deduplicar nodos.

### Task 4: Web

**Files:** `web/index.html` (red, 3d-force-graph), `web/gene.html?g=BCL2L1` (exones SVG + 3Dmol + panel + texto), `web/style.css`, `web/vendor/*.js`

- [ ] Vendorizar librerías. Portada oscura; clic en gen del catálogo → `gene.html`.
- [ ] Página gen: isoforma A gris, isoforma B de color en la región distinta; panel con RMSD, longitudes, origen y pLDDT.
- [ ] Verificar en el navegador con `python3 -m http.server`.

### Task 5: VMD renders + prueba final

- [ ] Script Tcl: cargar ambas isoformas alineadas, NewCartoon, render de imágenes + fotogramas de rotación → video (si `ffmpeg` existe; si no, GIF/frames).
- [ ] Prueba completa con wifi apagado.
