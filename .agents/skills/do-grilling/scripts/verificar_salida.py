#!/usr/bin/env python3
"""Verificación mecánica del documento de entendimiento compartido de do-grilling.

Uso:
    python3 verificar_salida.py <ruta-del-documento.md>

Comprueba lo mecánico: secciones del template, tabla de decisiones con estados
válidos, coherencia de «Ramas abiertas» y ausencia de marcadores pendientes.
Lo que exige criterio (fidelidad a la sesión, decisiones inventadas) lo juzga
el subagente verificador, no este script.

Salida: la primera línea es PASS o FAIL; después, una línea por hallazgo con
formato <fichero>:<tipo>:<descripcion>.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

PENDIENTES = re.compile(r"\b(TODO|TBD|FIXME|XXX)\b|por definir|\?\?\?", re.IGNORECASE)
ESTADOS = {"resuelta", "abierta"}


def seccion(texto: str, titulo: str) -> str:
    """Contenido de una sección '## <titulo>' hasta el próximo '## ' ('' si no existe)."""
    lineas = texto.splitlines()
    inicio = None
    for i, linea in enumerate(lineas):
        if linea.strip().lower() == titulo.lower():
            inicio = i + 1
            break
    if inicio is None:
        return ""
    fin = len(lineas)
    for j in range(inicio, len(lineas)):
        if lineas[j].startswith("## "):
            fin = j
            break
    return "\n".join(lineas[inicio:fin])


def tiene_seccion(texto: str, titulo: str) -> bool:
    """True si existe el encabezado '## <titulo>', tenga o no contenido."""
    return any(l.strip().lower() == titulo.lower() for l in texto.splitlines())


def filas_de_decision(texto: str) -> list[list[str]]:
    """Filas de la tabla de Decisiones con id de decisión (| D1 | ...)."""
    filas = []
    for linea in seccion(texto, "## Decisiones").splitlines():
        if re.match(r"^\|\s*D\d+\s*\|", linea):
            celdas = [c.strip() for c in linea.strip().strip("|").split("|")]
            filas.append(celdas)
    return filas


def main() -> int:
    if len(sys.argv) != 2:
        print("FAIL")
        print("-:uso:falta la ruta del documento: verificar_salida.py <ruta-del-documento.md>")
        return 1

    ruta = Path(sys.argv[1]).expanduser().resolve()
    problemas: list[str] = []
    nombre = ruta.name

    if not ruta.is_file() or ruta.stat().st_size == 0:
        print("FAIL")
        print(f"{nombre}:estructura:no existe el documento o está vacío: {ruta}")
        return 1

    texto = ruta.read_text(encoding="utf-8")
    primera = texto.splitlines()[0].strip() if texto.splitlines() else ""
    if not primera.startswith("# Entendimiento compartido:"):
        problemas.append(f"{nombre}:estructura:la primera línea debe ser '# Entendimiento compartido: <tema>'")

    for titulo in ("## Decisiones", "## Ramas abiertas", "## Siguientes pasos"):
        if not tiene_seccion(texto, titulo):
            problemas.append(f"{nombre}:estructura:falta la sección '{titulo}'")

    filas = filas_de_decision(texto)
    if not filas:
        problemas.append(f"{nombre}:contenido:la tabla de Decisiones no tiene ninguna fila '| D<n> |'")
    abiertas = 0
    for celdas in filas:
        id_dec = celdas[0] if celdas else "?"
        if len(celdas) < 4:
            problemas.append(f"{nombre}:contenido:{id_dec}: la fila debe tener 4 columnas (#, Decisión, Estado, Resolución)")
            continue
        estado = celdas[2].lower().rstrip(".")
        if estado not in ESTADOS:
            problemas.append(f"{nombre}:contenido:{id_dec}: estado '{celdas[2]}' no válido (Resuelta o Abierta)")
        elif estado == "abierta":
            abiertas += 1
        if not celdas[3]:
            problemas.append(f"{nombre}:contenido:{id_dec}: la Resolución está vacía")

    ramas = seccion(texto, "## Ramas abiertas").strip()
    dice_ninguna = ramas.lower().startswith("ninguna")
    if abiertas and dice_ninguna:
        problemas.append(f"{nombre}:contenido:hay {abiertas} decisiones Abiertas y 'Ramas abiertas' dice que no hay ninguna")
    if not abiertas and filas and not dice_ninguna:
        problemas.append(f"{nombre}:contenido:no hay decisiones Abiertas y 'Ramas abiertas' no empieza diciendo «Ninguna»")

    if not seccion(texto, "## Siguientes pasos").strip():
        problemas.append(f"{nombre}:contenido:la sección 'Siguientes pasos' está vacía")

    marcador = PENDIENTES.search(texto)
    if marcador:
        problemas.append(f"{nombre}:contenido:marcador pendiente '{marcador.group(0)}' en el documento final")

    fallos = problemas
    print("FAIL" if fallos else "PASS")
    for p in fallos:
        print(p)
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
