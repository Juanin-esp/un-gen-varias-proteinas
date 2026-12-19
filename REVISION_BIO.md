# Revisión de Biología

Los datos de esta primera parte se comprobaron con GENCODE 50 y UniProt. Los textos de función, enfermedades y farmacología son divulgativos y **necesitan la revisión de alguien de Biología o Salud** antes de presentarlos como definitivos. Se editan en `pipeline/catalog.json`; después se ejecuta `python -m pipeline.build`.

## Cambios frente a `isoview_3d_completo_prompt.py`

- **BCL2L1**: Bcl-xS es ENST00000376055 (170 aa). El 376062 del archivo mide 233 aa, como Bcl-xL.
- **PKM**: PKM1 y PKM2 difieren en 22 aminoácidos (entre 389 y 433), no en 56. PKM2 va a la izquierda porque es la canónica en UniProt.
- **VEGFA, MAPT, FAS, CASP9, BDNF, BRCA1**: se cambiaron transcritos o accesiones que no existían en GENCODE 50 o no correspondían a la isoforma.
- **INS**: los dos transcritos producen la misma proteína; cambia la región 5′ no traducida.
- **RMSD**: los valores del archivo se reemplazaron por los calculados.
- **Insulina**: se quitó la dosis numérica; es individualizada.
- **Dosis**: navitoclax, idasanutlin, rimiducid, asunercept, BIIB080, ranibizumab y bevacizumab se contrastaron con publicaciones de ensayos y fichas oficiales. Semorinemab y el horario de sertralina siguen sin confirmar.

## Lista por gen

### BCL2L1

- [ ] **Bcl-xL** (ENST00000307677, Q07817): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Bcl-xL: Navitoclax (ABT-263), inhibidor de Bcl-xL, Bcl-2 y Bcl-w (en ensayos clínicos). Dosis: En el ensayo de fase 3 TRANSFORM-1 (mielofibrosis, junto con ruxolitinib): inicio con 200 mg al día, o 100 mg si las plaquetas están bajas, con ajuste posterior. Fármaco en investigación, no aprobado.
- [ ] **Bcl-xS** (ENST00000376055, Q07817-2): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Bcl-xS: Oligonucleótidos antisentido moduladores de empalme (terapia experimental). Dosis: Uso exclusivamente experimental/hospitalario bajo protocolo oncológico; sin presentación comercial oral.

### TP53

- [ ] **p53α** (ENST00000269305, P04637): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de p53α: Eprenetapopt (APR-246) / Idasanutlin. Dosis: En el ensayo de fase 3 MIRROS (leucemia mieloide aguda): idasanutlin 300 mg por vía oral dos veces al día, junto con citarabina. No mejoró la supervivencia global. Ninguno de los dos fármacos está aprobado.
- [ ] **Δ133p53α** (ENST00000504937, P04637-7): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Δ133p53α: sin fármaco directo

### VEGFA

- [ ] **VEGF165a** (ENST00000523950, P15692-4): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de VEGF165a: Ranibizumab / Bevacizumab / Aflibercept (Inhibidores de VEGF-A). Dosis: Ranibizumab: 0.5 mg por inyección intravítrea una vez al mes. Bevacizumab, según la indicación: 5 o 10 mg/kg cada 2 semanas, o 7.5 o 15 mg/kg cada 3 semanas, por vía intravenosa.
- [ ] **VEGF165b** (ENST00000518824, P15692-8): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de VEGF165b: Proteína recombinante rhVEGF165b (en fase preclínica). Dosis: En investigación preclínica; sin dosis comercial aprobada.

### MAPT

- [ ] **Tau 4R** (ENST00000351559, P10636-8): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Tau 4R: BIIB080 (IONIS-MAPTRx) / Semorinemab (en ensayos clínicos). Dosis: Administración intratecal o intravenosa periódica dentro de protocolos neurológicos especializados.
- [ ] **Tau 3R** (ENST00000431008, P10636-5): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Tau 3R: No existe fármaco comercial específico exclusivo para Tau 3R

### PKM

- [ ] **PKM2** (ENST00000335181, P14618): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de PKM2: TEPP-46 (ML-265) - Activador alostérico experimental de PKM2. Dosis: Uso en investigación preclínica; sin presentación farmacéutica comercial.
- [ ] **PKM1** (ENST00000568459, P14618-2): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de PKM1: Mitapivat (activador alostérico de piruvato quinasa en anemias hemolíticas). Dosis: Mitapivat (en deficiencia de piruvato quinasa): inicio con 5 mg dos veces al día por vía oral, titulable hasta 20-50 mg dos veces al día bajo control médico.

### FAS

- [ ] **FAS de membrana** (ENST00000652046, P25445): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de FAS de membrana: Asunercept (APG101) - Proteína de fusión inhibidora de la vía FasL/Fas. Dosis: En glioblastoma recurrente (fase 2): 400 mg por semana por vía intravenosa, antes de la reirradiación. Fármaco en investigación, no aprobado.
- [ ] **FAS soluble** (ENST00000357339, P25445-6): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de FAS soluble: sin fármaco directo

### CASP9

- [ ] **Caspasa-9** (ENST00000333868, P55211): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Caspasa-9: Rimiducid (AP1903) - Activador químico de iCasp9 en terapia celular. Dosis: En ensayos publicados: 0.4 mg/kg por vía intravenosa para eliminar células T con iCasp9 ante enfermedad injerto contra huésped aguda. En investigación.
- [ ] **Caspasa-9b** (ENST00000348549, P55211-2): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Caspasa-9b: sin fármaco directo

### BDNF

- [ ] **BDNF** (ENST00000439476, P23560): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de BDNF: Sertralina / Fluoxetina (inductores indirectos de vía BDNF-TrkB). Dosis: Sertralina (referencia clínica en adultos): 50 mg a 200 mg una vez al día por vía oral, siempre bajo prescripción psiquiátrica/médica.
- [ ] **BDNF extendido** (ENST00000314915, P23560-2): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de BDNF extendido: sin fármaco directo

### INS

- [ ] **Insulina** (ENST00000381330, P01308): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Insulina: Insulina humana recombinante (Regular / NPH) y análogos (Insulina Glargina, Insulina Lispro). Dosis: No hay una dosis general. La calcula el equipo médico para cada persona según su glucosa, peso y alimentación; un error puede ser grave.
- [ ] **Insulina (intrón 1)** (ENST00000397262, P01308): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de Insulina (intrón 1): sin fármaco directo

### BRCA1

- [ ] **BRCA1 completa** (ENST00000357654, P38398): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de BRCA1 completa: Olaparib / Talazoparib (Inhibidores de PARP). Dosis: Olaparib (referencia clínica en adultos): 300 mg (dos tabletas de 150 mg) dos veces al día por vía oral, bajo prescripción oncológica.
- [ ] **BRCA1-Δ11q** (ENST00000491747, P38398-3): función, ventajas, desventajas y enfermedades.
- [ ] Farmacología de BRCA1-Δ11q: sin fármaco directo

## Tabla de fármacos (web/data/pharma.json)

- [ ] Confirmar en la fuente el estado de eprenetapopt e idasanutlin (TP53): la tabla dice que llegaron a fase 3 sin aprobación.
- [ ] Confirmar las indicaciones y el estado de los demás fármacos antes de presentarlos como definitivos.
- Corregido respecto al documento de partida: idasanutlin es DB12325 (no DB11842) y rimiducid es DB04974 (no DB12670).

## Etiquetas de los modelos 3D (campo parts de pipeline/catalog.json)

- Los rangos salen de las anotaciones de UniProt. En MAPT se restaron 317 posiciones para pasar de la secuencia canónica (758 aa) a tau 2N4R (441 aa).
- [ ] Confirmar los rangos que no están en UniProt: unión al receptor (34–135) y a heparina (137–185) en VEGFA, insertos del inicio (45–102) en MAPT, y dominio B (117–218) y sitio activo (270–296) en PKM.
- [ ] Revisar las frases cortas que explican cada parte.
