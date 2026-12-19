# Tsáchi Bio 3D

**Un gen, varias proteínas**

Explorador de isoformas de proteínas humanas en 3D. Datos: GENCODE 50, AlphaFold DB, STRING. Renders: VMD.

## Ver la demo

macOS o Linux:

```bash
python3 server.py
```

Windows (PowerShell), con el entorno de la sección Requisitos:

```powershell
.venv\Scripts\python.exe server.py
```

Luego abrir http://localhost:8765. Todo funciona sin internet salvo el chat.

### Qué incluye

| Gen | Izquierda (canónica) | Derecha (alternativa) |
|---|---|---|
| BCL2L1 | Bcl-xL (233 aa) | Bcl-xS (170 aa) |
| TP53 | p53α (393 aa) | Δ133p53α (261 aa) |
| VEGFA | VEGF165a (191 aa) | VEGF165b (191 aa) |
| MAPT | Tau 4R (441 aa) | Tau 3R (410 aa) |
| PKM | PKM2 (531 aa) | PKM1 (531 aa) |
| FAS | FAS de membrana (335 aa) | FAS soluble (314 aa) |
| CASP9 | Caspasa-9 (416 aa) | Caspasa-9b (266 aa) |
| BDNF | BDNF (247 aa) | BDNF extendido (255 aa) |
| INS | Insulina (110 aa) | Insulina (intrón 1) (110 aa) |
| BRCA1 | BRCA1 completa (1863 aa) | BRCA1-Δ11q (759 aa) |

- **Portada con Three.js** (`web/helix.js`): hélice de ADN cuyos tramos son los exones reales; al cambiar de isoforma, los que no usa salen de la hélice.
- **Célula animada** (WebGL propio, `web/cell.js`): muestra el destino de la célula con cada isoforma. Es ilustrativa, no una simulación.
- **Dos visores 3D** con la misma postura inicial, giro sincronizado, zoom independiente y lo que cambia en el color de contraste.
- **Modo VMD** (`web/vmdpanel.js`, `web/vmdsel.js`): forma, color, vistas rápidas, plano de corte y selección de átomos con la sintaxis de VMD, por ejemplo `same residue as (within 4 of resid 126 to 188)`. La palabra `cambia` es nuestra: equivale a los residuos propios de cada isoforma. Admite un subconjunto del lenguaje; si algo no existe, lo dice.
- **Abrir en VMD de escritorio**: aparece si `server.py` corre en la misma computadora y encuentra VMD. Si está en otra carpeta, indícala con la variable `VMD_PATH`.
- **Etiquetas en cada modelo** (`web/labels.js`): señalan las partes de la proteína y las siguen al moverla; al tocar una se explica y se resalta. Salen de `parts` en `pipeline/catalog.json`, numeradas sobre la isoforma izquierda.
- **Una sobre otra** (`web/merge.js`): un deslizador junta las dos isoformas hasta superponerlas. Se elige por dónde entra cada una, cómo gira y qué destacar; la posición final no depende del modo.
- **Exones en 3D**: al elegir un bloque del diagrama de exones, su tramo se colorea y se acerca en el visor.
- **Fármacos unidos a la proteína** (`web/farmacos.js`): complejos experimentales del PDB para BCL2L1 (2YXJ, 4QNQ) y PKM (4G1N), con los residuos de contacto.
- **Íconos propios** (`web/icons.js`), y niveles Curioso, Estudiante y Científico.
- **Guti, la mesa de ayuda** (`web/guti.js`): la bolita de abajo a la derecha explica cada sección al bajar, hace el recorrido guiado y responde preguntas. Las más comunes tienen respuesta guardada y funcionan sin internet.
- **Modo claro y oscuro**: se elige en la cabecera y el navegador lo recuerda. Los colores de cada gen se adaptan (`web/theme.js`).
- **Red de interacciones** (`web/network.js`): se gira, se desplaza y sus puntos se mueven; al pasar el cursor por uno de los 10 genes se ven sus dos formas. Las imágenes están en `web/data/thumbs/GEN_a.webp` y `GEN_b.webp`.
- **Tabla de fármacos** en la portada, con filtros, estado y enlaces a fuentes oficiales (`web/data/pharma.json`).
- Ventajas, desventajas, enfermedades y farmacología por isoforma. Esos textos deben pasar la lista de [REVISION_BIO.md](REVISION_BIO.md).

### Preguntas libres a Guti (Grok)

Con una clave, Guti también responde preguntas libres usando los datos del gen (isoformas, regiones, RMSD, textos). Usa la API de Grok (xAI) a través de `server.py`, así la clave nunca llega al navegador ni a GitHub.

1. Copiar `.env.example` como `.env` y pegar la clave en `XAI_API_KEY=`.
2. Reiniciar `python3 server.py`. Sin clave o sin internet, Guti usa sus respuestas guardadas y el resto de la web sigue funcionando.

Para usar la IA desde una página publicada, se sube este repositorio a un servicio como Render con estos valores:

- Comando de construcción: `true`. Comando de inicio: `python server.py`.
- Variables: `XAI_API_KEY` (secreta), `WEB_ORIGIN` (por ejemplo `https://darimca.github.io`) y, si se quiere, `CHAT_PER_DAY` (300 preguntas al día por defecto).

La dirección del servicio va en `GUTI_API`, en `web/guti.js`.

`python3 server.py --lan` deja entrar a otras computadoras de la red (usan tus créditos).

## Agregar un gen

1. En `pipeline/catalog.json` añadir una entrada con el gen, sus 2 isoformas y el texto. Cada isoforma lleva:
   - `transcript`: el ID de Ensembl sin versión (ENST…);
   - `uniprot`: el ID de la isoforma en UniProt (p. ej. `Q07817-2`), que debe estar en AlphaFold DB;
   - `label`, `role`, `full_name`, `simple`, `description`, `fate`, `pros`, `cons`, `diseases` y `pharma` (copia la forma de otro gen).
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

La primera isoforma del catálogo es la de referencia: va a la izquierda. Los colores salen del campo `colors` del gen: `a` izquierda, `b` derecha y `diff` lo que cambia.

En Windows usa `.venv\Scripts\python.exe` en lugar de `.venv/bin/python`.

## Requisitos

- Python 3.10+ con `requests`, `numpy`, `pillow` y `pytest` (`python3 -m venv .venv && .venv/bin/pip install requests numpy pillow pytest`).
- [VMD](https://www.ks.uiuc.edu/Research/vmd/) para los renders (en Windows se busca solo o con `VMD_PATH`; en macOS `pipeline/vmd/vmd.sh` usa la variable `VMDDIR`).
- Los archivos de GENCODE release 50 en `gencode_release_50/`, o en la carpeta que indique la variable `GENCODE_DIR` (no se suben al repositorio): `gencode.v50.basic.annotation.gtf.gz` y `gencode.v50.pc_translations.fa.gz`, de https://ftp.ebi.ac.uk/pub/databases/gencode/Gencode_human/release_50/

## Licencia

El código de este proyecto es software libre bajo la [GNU General Public License v3.0](LICENSE).

Datos y librerías de terceros, con sus propias licencias:

- **Complejos con fármacos** (`web/data/drugs/`): RCSB PDB, entradas 2YXJ, 4QNQ y 4G1N, dominio público (CC0).
- **Estructuras 3D** (`web/data/structures/`): AlphaFold DB, © DeepMind y EMBL-EBI, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Jumper et al., *Nature* 2021; Varadi et al., *Nucleic Acids Research* 2024. Las estructuras de la segunda isoforma están rotadas para superponerlas a la primera.
- **Red de interacciones** (`web/data/network.json`): [STRING](https://string-db.org), CC BY 4.0. Szklarczyk et al., *Nucleic Acids Research* 2023.
- **Anotación de genes**: [GENCODE](https://www.gencodegenes.org) release 50. Frankish et al., *Nucleic Acids Research* 2023.
- **Librerías** (`web/vendor/`): [3Dmol.js](https://3dmol.org) 2.5.5 (BSD-3-Clause) [Three.js](https://threejs.org) r170 (MIT) y [3d-force-graph](https://github.com/vasturiano/3d-force-graph) 1.81.0 (MIT).
- **Tipografías** (`web/vendor/fonts/`): Marcellus e Instrument Sans, SIL Open Font License 1.1.
- **Renders**: hechos con [VMD](https://www.ks.uiuc.edu/Research/vmd/) (Humphrey et al., *J. Mol. Graphics* 1996) y STRIDE (Frishman & Argos, *Proteins* 1995).

## Pruebas

```bash
.venv/bin/python -m pytest -q tests/
```
