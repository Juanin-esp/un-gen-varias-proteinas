# Diseño: "Un gen, varias proteínas" — explorador de isoformas en 3D

Fecha: 2026-12-19 · Proyecto de hackathon · Equipo: 1 integrante de ITIN (programación) + compañeros de Biología

## 1. Intención (el porqué)

Por *splicing alternativo*, un mismo gen humano produce varias isoformas de proteína, a veces con funciones opuestas (p. ej. BCL2L1: Bcl-xL frena la apoptosis, Bcl-xS la promueve). Esas diferencias casi nunca se ven en 3D. El proyecto las hace visibles y comprensibles para un jurado de hackathon: *mismo gen, proteínas distintas, funciones distintas*.

Combina tres cosas que el jurado valora: datos genómicos reales (GENCODE), predicción de estructura con IA (AlphaFold / ColabFold) y visualización atractiva (red 3D + visor molecular + videos VMD).

## 2. Metas, no-metas y anti-metas

**Metas**
- Portada con una red 3D de proteínas (estética "nube de puntos conectados" en fondo oscuro) que lleve a cada gen del catálogo.
- Página por gen: diagrama de exones por isoforma, isoformas superpuestas en 3D con la región diferente resaltada, RMSD, y explicación biológica.
- Videos/imágenes generados con VMD para el pitch.
- Demo que funcione sin depender de internet ni de APIs externas en el momento de presentar.

**No-metas**
- Buscar cualquier gen en vivo.
- Predecir estructuras en el navegador o en tiempo real.
- Backend/servidor, cuentas de usuario, base de datos.
- Exactitud de investigación publicable: es una demo divulgativa con datos reales.

**Anti-metas (fracaso aunque "funcione")**
- Que la demo se caiga en la presentación (API caída, wifi).
- Que se vea bonito pero los compañeros de Bio no puedan defender la biología ante el jurado.
- Presentar estructuras predichas como si fueran experimentales: cada estructura debe indicar su origen y confianza (pLDDT).

## 3. Restricciones

- Duración del hackathon: **hasta las 17:00 del 2026-12-19** (a las 11:50 quedan ~5 h). Esto manda sobre todo lo demás:
  - **Catálogo de 3 genes** (hasta 5 solo si sobra tiempo), 2 isoformas por gen.
  - Bio debe elegir isoformas de **menos de ~400 aminoácidos**, para que la API de ESMFold las pliegue en segundos. ColabFold queda solo como respaldo para una isoforma puntual. Primer gen sugerido: BCL2L1 (Bcl-xL 233 aa / Bcl-xS 170 aa).
  - Un video VMD del gen principal; para los demás, imágenes fijas.
  - Cronograma:
    | Hora | ITIN | Bio |
    |---|---|---|
    | 12:00–12:30 | Pipeline GENCODE (exones, secuencias, IDs) | Elegir 3 genes + IDs de isoformas |
    | 12:30–13:30 | Estructuras (ESMFold) + RMSD + red STRING | Escribir textos por gen |
    | 13:30–15:00 | Web: portada con red + página de gen | Revisar que la biología mostrada es correcta |
    | 15:00–16:00 | Video e imágenes VMD; integrar textos | Armar el pitch |
    | 16:00–16:30 | Prueba completa sin internet | Ensayar el pitch |
    | 16:30–17:00 | Margen | Margen |
- Un solo programador; los de Bio aportan contenido, no código.
- Hardware: Mac personal (sin GPU para plegar proteínas). La predicción de estructuras se hace en Google Colab (ColabFold, gratis) o con la API pública de ESMFold (inestable, ~400 aa máx.).
- **Corrección (12:10):** la API pública de ESMFold fue reemplazada y ahora exige API key. En cambio AlphaFold DB v6 sí incluye isoformas de UniProt (p. ej. Q07817-2 = Bcl-xS). Fuente principal: AlphaFold DB por ID de isoforma UniProt, igual método para ambas isoformas. ColabFold solo si una isoforma no está en AlphaFold DB.
- Datos de GENCODE release 50 (GRCh38.p14) ya descargados en `gencode_release_50/`.

## 4. Enfoques considerados

| Enfoque | Qué es | A favor | En contra |
|---|---|---|---|
| **A. Web estática precalculada** (ELEGIDO) | Pipeline Python genera JSON/PDB una vez; la web solo los muestra; GitHub Pages | Demo a prueba de fallos, más rápido de construir, gratis | Solo los genes del catálogo |
| B. Web con backend (FastAPI) | Consulta GENCODE/STRING en vivo | "Escribe cualquier gen" impresiona | Las isoformas nuevas no se pliegan en segundos; servidor puede caerse; mucho más trabajo |
| A + búsqueda en vivo | A, más búsqueda en vivo solo de red y exones | Algo de interactividad abierta | Trabajo extra; queda como extensión si sobra tiempo |

Elegido **A** por el usuario: prioriza una demo que no falle y caber en el tiempo del hackathon.

## 5. Lo que se construye

### 5.1 Catálogo
- 10–15 genes elegidos por los compañeros de Bio, con isoformas de relevancia biológica/médica. Candidatos iniciales: BCL2L1, TP53, VEGFA, CD44, (resto a elegir por Bio).
- Por gen se comparan **2–3 isoformas** (la canónica + las más interesantes), no todas: los genes tienen decenas de transcritos.
- Bio escribe por gen: 2–4 frases de "por qué importa" y una explicación de la diferencia entre isoformas.

### 5.2 Pipeline de datos (Python, se ejecuta offline)
1. **GENCODE** (`gencode.v50.basic.annotation.gtf.gz` + `pc_translations.fa.gz` + `metadata.SwissProt/PDB`): para cada gen del catálogo, extraer transcritos codificantes, coordenadas de exones, secuencia proteica e IDs UniProt/PDB.
2. **Estructuras**:
   - Isoforma canónica: estructura experimental del PDB si existe y cubre bien la proteína; si no, AlphaFold DB.
   - Isoformas alternativas: predicción con ColabFold (notebook en Colab) o ESMFold si es corta.
   - Guardar origen y confianza (pLDDT) de cada estructura.
3. **Red de interacciones** (STRING API, *Homo sapiens*): vecinos de primer nivel de cada gen del catálogo con score alto, para llegar a unos cientos de nodos. Se guarda como JSON de nodos/aristas.
4. **VMD (scripts Tcl, modo texto)**: alinear isoformas sobre la región común, calcular RMSD, y renderizar imágenes + video rotando por gen.
5. Salida: carpeta `web/data/` con un JSON por gen, archivos PDB, `network.json`, imágenes y videos.

### 5.3 Web (estática)
- **Portada**: red 3D con `3d-force-graph`. Genes del catálogo grandes y de color; vecinos pequeños y tenues. Hover muestra el nombre; clic en un gen del catálogo abre su página. Fondo oscuro, estilo nube de puntos.
- **Página de gen**:
  - Diagrama de exones (SVG) por isoforma, alineados, mostrando qué exones se incluyen o saltan.
  - Visor 3D (`3Dmol.js`) con isoformas superpuestas: región común en gris, región distinta en color; selector de isoformas.
  - Panel: RMSD, longitud de cada isoforma, origen de la estructura (PDB / AlphaFold / predicción) y confianza.
  - Texto biológico escrito por Bio.
  - Video VMD embebido.
- Publicación en GitHub Pages.

## 6. Reparto

- **ITIN**: pipeline Python, obtención/predicción de estructuras, scripts VMD, web.
- **Bio**: elección de genes e isoformas, textos, validación de que lo mostrado es correcto, narrativa del pitch.

## 6b. Decisiones tomadas tras la revisión (decisión del diseñador, corregibles)

- **Orden de trabajo**: primero un gen (BCL2L1) de punta a punta (datos → estructuras → web); luego los otros dos.
- **Misma fuente para comparar**: todas las isoformas de un gen (incluida la canónica) se predicen con el mismo método (ESMFold), para que el RMSD mida diferencias entre isoformas y no entre métodos. La estructura experimental del PDB, si existe, se muestra aparte como referencia.
- **Triaje antes de comprometer un gen**: predicción rápida (ESMFold si cabe, si no ColabFold) para ver si la diferencia estructural es visible. Si la región distinta es desordenada (pLDDT bajo) o el RMSD es casi 0, el gen solo entra si la historia biológica lo justifica, y la web lo dice con honestidad ("la diferencia está en una región flexible").
- **Cómo nombra Bio las isoformas**: con ID de UniProt (p. ej. Q07817-2) o ID de transcrito de Ensembl (ENST…); ITIN hace el mapeo a GENCODE. Si una isoforma no está en la anotación `basic`, se usa la `comprehensive` (`gencode.v50.annotation.gtf.gz`).
- **Dónde corre la demo**: desde el portátil, sin internet. Todas las librerías (3d-force-graph, 3Dmol.js, fuentes) van incluidas localmente, no por CDN. GitHub Pages es solo el enlace público para el jurado; los videos se comprimen para no superar los límites de tamaño de archivo de GitHub.
- **VMD**: está instalado como `VMD2b1.app` pero no en el PATH; se invoca por ruta completa en modo texto para los scripts.

## 7. Lo que se deja al constructor

- Estructura de carpetas, nombres de archivos y formato exacto de los JSON.
- Framework de la web (HTML/JS plano o Vite); librerías de diagrama de exones.
- Umbral de score de STRING y número de vecinos, mientras la red quede en "cientos" de nodos.
- Cómo definir la "región común" para la alineación y el coloreado (alineamiento de secuencias por exones).
- Estilo visual concreto, siempre que la portada tenga la estética de red oscura acordada.
