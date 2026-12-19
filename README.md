# Un gen, varias proteínas

Explorador de isoformas de proteínas humanas en 3D. Datos: GENCODE 50, AlphaFold DB, STRING. Renders: VMD.

## Ver la demo

```bash
python3 server.py
```

Luego abrir http://localhost:8765. Todo funciona sin internet salvo el chat.

### Chat "Pregúntale a la proteína" (Grok)

Cada página de gen tiene un bot que responde preguntas usando los datos de ese gen (isoformas, regiones, RMSD, textos). Usa la API de Grok (xAI) a través de `server.py`, así la clave nunca llega al navegador ni a GitHub.

1. Copiar `.env.example` como `.env` y pegar la clave en `XAI_API_KEY=`.
2. Reiniciar `python3 server.py`. Sin clave o sin internet, el chat lo indica y el resto de la web sigue funcionando.

`python3 server.py --lan` deja entrar a otras computadoras de la red (usan tus créditos).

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

## Requisitos

- Python 3.10+ con `requests`, `numpy`, `pillow` y `pytest` (`python3 -m venv .venv && .venv/bin/pip install requests numpy pillow pytest`).
- [VMD](https://www.ks.uiuc.edu/Research/vmd/) para los renders (`pipeline/vmd/vmd.sh` usa la ruta de macOS; cámbiala con la variable `VMDDIR`).
- Los archivos de GENCODE release 50 en `gencode_release_50/` (no se suben al repositorio): `gencode.v50.basic.annotation.gtf.gz` y `gencode.v50.pc_translations.fa.gz`, de https://ftp.ebi.ac.uk/pub/databases/gencode/Gencode_human/release_50/

## Licencia

El código de este proyecto es software libre bajo la [GNU General Public License v3.0](LICENSE).

Datos y librerías de terceros, con sus propias licencias:

- **Estructuras 3D** (`web/data/structures/`): AlphaFold DB, © DeepMind y EMBL-EBI, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Jumper et al., *Nature* 2021; Varadi et al., *Nucleic Acids Research* 2024. Las estructuras de la segunda isoforma están rotadas para superponerlas a la primera.
- **Red de interacciones** (`web/data/network.json`): [STRING](https://string-db.org), CC BY 4.0. Szklarczyk et al., *Nucleic Acids Research* 2023.
- **Anotación de genes**: [GENCODE](https://www.gencodegenes.org) release 50. Frankish et al., *Nucleic Acids Research* 2023.
- **Librerías** (`web/vendor/`): [3Dmol.js](https://3dmol.org) 2.5.5 (BSD-3-Clause) y [3d-force-graph](https://github.com/vasturiano/3d-force-graph) 1.81.0 (MIT).
- **Renders**: hechos con [VMD](https://www.ks.uiuc.edu/Research/vmd/) (Humphrey et al., *J. Mol. Graphics* 1996) y STRIDE (Frishman & Argos, *Proteins* 1995).

## Pruebas

```bash
.venv/bin/python -m pytest -q tests/
```
