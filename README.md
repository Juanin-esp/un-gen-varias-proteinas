# Un gen, varias proteínas

Explorador de isoformas de proteínas humanas en 3D. Datos: GENCODE 50, AlphaFold DB, STRING. Renders: VMD.

## Ver la demo (no necesita internet)

```bash
python3 -m http.server 8765 --directory web
```

Luego abrir http://localhost:8765

## Agregar un gen

1. En `pipeline/catalog.json` añadir una entrada con el gen, sus 2 isoformas y el texto. Cada isoforma lleva:
   - `transcript`: el ID de Ensembl sin versión (ENST…);
   - `uniprot`: el ID de la isoforma en UniProt (p. ej. `Q07817-2`), que debe estar en AlphaFold DB;
   - `label` y `role`.
2. Ejecutar (necesita internet):

```bash
.venv/bin/python -m pipeline.build NOMBRE_GEN
```

```bash
.venv/bin/python -m pipeline.network
```

```bash
.venv/bin/python -m pipeline.render NOMBRE_GEN
```

La primera isoforma del catálogo es la de referencia: su parte exclusiva se pinta en rojo.

## Pruebas

```bash
.venv/bin/python -m pytest -q tests/
```
