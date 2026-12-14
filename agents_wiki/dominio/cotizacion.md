---
description: Clasificación de mercancía y cálculo de precio y plazo de una expedición.
---

# Cotización

Una expedición se clasifica con el peso y volumen totales de sus bultos. Cada bulto requiere cantidad, peso y las tres dimensiones unitarias positivos. El volumen en metros cúbicos se obtiene de `largo × ancho × alto / 1.000.000`, con dimensiones en centímetros.

La categoría admisible más pequeña se asigna automáticamente salvo para mercancía peligrosa, que requiere la categoría de contenedor grande peligroso. Si se superan los límites de peso o volumen, la expedición se rechaza; no se divide automáticamente.

El precio suma el precio de cada línea de bultos:

`tarifa de categoría × distancia × volumen unitario × peso unitario × cantidad`

La distancia y plazo proceden de la ruta construida. El precio incluye IVA y se conserva con precisión monetaria hasta redondear el importe final.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 6 y 7.
