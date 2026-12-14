---
description: Cobertura territorial, catálogo logístico y reglas deterministas para construir rutas.
---

# Geografía y rutas

La aplicación solo admite envíos peninsulares. El catálogo organiza comunidades, provincias y municipios; cada provincia puede tener una capital y pertenecer a una zona logística. Las cuatro zonas son Andalucía, Levante, Norte y Centro; no equivalen a comunidades autónomas.

Un tramo conecta bidireccionalmente dos municipios e indica medio de transporte, kilómetros y duración. Los medios son camión, tren y avión. Los códigos INE se conservan como texto para preservar los ceros iniciales.

La ruta se determina por la provincia y la zona de origen y destino, no por optimización de distancia:

1. Misma provincia: camión directo.
2. Provincias distintas de la misma zona: recogida por carretera, conexión entre capitales o centros de zona y reparto por carretera.
3. Zonas distintas: recogida, conexión al centro de zona, conexión aérea entre centros, conexiones de destino y reparto.

La ruta solo existe si están disponibles todos sus tramos. Se mantienen los tramos de recogida y reparto aunque origen o destino coincidan con una capital; únicamente se omite el tren redundante cuando capital y centro de zona coinciden.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 4 y 5.
