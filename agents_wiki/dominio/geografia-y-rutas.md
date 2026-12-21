---
description: Cobertura territorial, catálogo logístico y reglas deterministas para construir rutas.
---

# Geografía y rutas

La aplicación admite envíos dentro de la península. El catálogo de mantenimiento contiene únicamente las comunidades, provincias y municipios de ese ámbito, según el ADR-04 de [Decisiones del backend](../backend/ADR.md).

Cada provincia pertenece a una comunidad y a una de las cuatro zonas logísticas fijas, Andalucía, Levante, Norte y Centro. Al darla de alta, la capital queda vacía y se puede asignar después entre los municipios de la propia provincia. Una capital asignada se sustituye por otro municipio de esa misma provincia, pero no se retira. Una provincia puede pasar a otra comunidad; un municipio puede cambiar de provincia salvo si es capital o centro logístico, incluso cuando es el último municipio de la provincia. Cada zona tiene un municipio como centro logístico. Una provincia con municipios o una comunidad con provincias no se pueden borrar. Tampoco se pueden borrar los municipios que sean centro de zona ni los que sean capital, salvo en un caso: cuando la capital es el último municipio de su provincia, se puede borrar con una confirmación expresa y la provincia queda sin capital y sin municipios; si al ejecutarlo ya no se cumple esa condición, se aplican las reglas ordinarias.

Las comunidades y provincias tienen códigos INE únicos y fijos. Al trasladar un municipio se sustituyen las dos primeras cifras por las de la provincia de destino y se conservan las tres últimas, incluidos los ceros iniciales. Solo el traslado permite repetir un INE: se conservan ambos municipios y cualquiera puede ser elegido capital. En el alta se rechaza todo código ocupado. El código postal corresponde a las direcciones de recogida y entrega, puede repetirse y no identifica al municipio, así que no forma parte de este catálogo.

Un tramo conecta bidireccionalmente dos municipios e indica medio de transporte, kilómetros y duración. Los medios son camión, tren y avión. Los códigos INE se conservan como texto para preservar los ceros iniciales.

La ruta se determina por la provincia y la zona de origen y destino, no por optimización de distancia:

1. Misma provincia: camión directo.
2. Provincias distintas de la misma zona: recogida por carretera, conexión entre capitales o centros de zona y reparto por carretera.
3. Zonas distintas: recogida, conexión al centro de zona, conexión aérea entre centros, conexiones de destino y reparto.

La ruta solo existe si están disponibles todos sus tramos. Se mantienen los tramos de recogida y reparto aunque origen o destino coincidan con una capital; únicamente se omite el tren redundante cuando capital y centro de zona coinciden.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 4 y 5.
