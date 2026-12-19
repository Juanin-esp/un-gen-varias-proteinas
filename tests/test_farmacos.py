"""Verifica con las coordenadas originales los recuentos de la demo sin internet."""
import json
import math
from pathlib import Path

import pytest


DATOS = Path(__file__).resolve().parents[1] / "web" / "data"


@pytest.mark.parametrize(
    "gen, codigo, especie, ligando, cadenas, total, diferenciales",
    [
        ("BCL2L1", "2YXJ", "HOMO SAPIENS", "N3C", "A", 19, 10),
        ("BCL2L1", "4QNQ", "RATTUS NORVEGICUS", "1XJ", "A", 18, 9),
        ("PKM", "4G1N", "HOMO SAPIENS", "NZT", "AB", 17, 7),
    ],
)
def test_contactos_experimentales(gen, codigo, especie, ligando, cadenas, total, diferenciales):
    ficha = json.loads((DATOS / "genes" / f"{gen}.json").read_text(encoding="utf-8"))
    referencia = ficha["isoforms"][0]["label"]
    tramos = ficha["comparison"]["only_in"][referencia]
    pdb = (DATOS / "drugs" / f"{codigo}.pdb").read_text(encoding="utf-8")
    assert f"ORGANISM_SCIENTIFIC: {especie};" in pdb

    proteina, compuesto, magnesio = [], [], set()
    for linea in pdb.splitlines():
        if not linea.startswith(("ATOM  ", "HETATM")):
            continue
        cadena = linea[21]
        if cadena not in cadenas or linea[16] not in " A" or linea[76:78].strip() == "H":
            continue
        punto = tuple(float(linea[i:i+8]) for i in (30, 38, 46))
        if linea.startswith("ATOM  "):
            proteina.append((cadena, int(linea[22:26]), punto))
        elif linea[17:20] == ligando and cadena == "A":
            compuesto.append(punto)
        elif linea[17:20].strip() == "MG":
            magnesio.add(cadena)

    contactos = {
        (cadena, numero) for cadena, numero, punto in proteina
        if any(math.dist(punto, otro) <= 4 for otro in compuesto)
    }
    assert len(contactos) == total
    assert sum(any(a <= n <= b for a, b in tramos) for _, n in contactos) == diferenciales
    if gen == "PKM":
        assert magnesio == set(cadenas)
        assert {cadena for cadena, _ in contactos} == set(cadenas)
