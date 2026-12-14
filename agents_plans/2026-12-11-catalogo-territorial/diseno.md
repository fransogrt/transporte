---
description: Diseño aprobado del catálogo territorial peninsular, su carga inicial y su API de mantenimiento.
sources:
  - resource: /docs/enunciado/enunciado-transporte.pdf
    title: Enunciado de Transporte, diagramas de Rutas y Direcciones y CSV de capitales y zonas
  - resource: /agents_wiki/dominio/geografia-y-rutas.md
    title: Geografía y rutas
  - resource: /agents_wiki/backend/arquitectura.md
    title: Arquitectura del backend
  - resource: /agents_wiki/backend/persistencia.md
    title: Persistencia
  - resource: /agents_wiki/backend/ADR.md
    title: Decisiones del backend
  - resource: https://logongas.es/doku.php?id=clase:daw:daw-proyecto:aplicaciones:provincias-municipios
    title: Referencia de Logongas para los catálogos INE
---

# CRUD del catálogo territorial

**Intención.** Preparar el backend que consumirá la futura pantalla de mantenimiento de comunidades autónomas, provincias y municipios. La entrega comprende el contrato OpenAPI, las tablas, la carga inicial y el CRUD de los tres catálogos.

**Contexto.** `backend/` tiene el módulo `logistics` y declara Spring Data JPA, el driver de MariaDB y Flyway. La conexión y las primeras migraciones están pendientes. El ADR-01 del backend establece OpenAPI YAML como fuente de verdad del contrato HTTP. Las páginas 7 y 8 del enunciado muestran las relaciones de Rutas y Direcciones. La página 17 contiene las 52 filas de `provincias-transporte.csv`; se comprobó que todas las capitales existen en los archivos aportados y pertenecen a la provincia indicada.

## Modelo y carga inicial

| Tabla | Campos y relaciones |
|---|---|
| `autonomous_communities` | Código INE de dos dígitos y nombre |
| `provinces` | Código INE de dos dígitos, nombre, comunidad, zona y capital opcional |
| `municipalities` | Código INE de cinco dígitos, nombre y provincia |
| `logistic_zones` | ID, nombre y referencia al municipio que actúa como centro de zona |

Cada provincia tiene una comunidad y cada municipio, una provincia. La capital se referencia mediante el código de un municipio de la propia provincia. Las cuatro zonas son Andalucía, Levante, Norte y Centro, con sus centros en Córdoba, València, Vitoria-Gasteiz y Madrid. Sus datos son fijos.

La usuaria aportó `comunidades.csv`, `provincias.csv` y `municipios.zip` (que contiene `municipios.csv`) en este chat. Los archivos originales están en `/Users/alicia/Downloads/`. Sus 19 comunidades y ciudades autónomas, 52 entradas provinciales y 8.132 municipios tienen códigos únicos y relaciones coherentes. Usar esos archivos y el CSV del PDF como entradas para preparar migraciones reproducibles y versionadas. Si los adjuntos no están disponibles en la sesión de implementación, recuperarlos de este chat antes de preparar la carga.

1. Crear las tablas y sus claves y configurar la conexión a MariaDB.
2. Cargar **15 comunidades autónomas, 47 provincias y 7.975 municipios**, en ese orden. Filtrar las entradas provinciales `07`, `35`, `38`, `51` y `52` (Illes Balears, Las Palmas, Santa Cruz de Tenerife, Ceuta y Melilla), sus municipios y las comunidades y ciudades correspondientes.
3. Insertar las cuatro zonas con sus municipios centro. Asignar a las 47 provincias su capital y zona según el CSV del enunciado. El esquema y las migraciones deben resolver la dependencia entre provincias, municipios y zonas y garantizar un estado final coherente desde una base vacía.

## API de mantenimiento

Diseñar el contrato OpenAPI antes de implementar. Definir los parámetros, los esquemas de entrada y salida, el orden estable de los listados y los errores.

| Colección | Consultas |
|---|---|
| `/api/communities` | Listado completo y detalle por código |
| `/api/provinces` | Listado filtrable por comunidad y detalle por código. Las respuestas incluyen capital, zona y centro de zona |
| `/api/municipalities` | Listado paginado, filtro por provincia, búsqueda por nombre o código y detalle por código |
| `/api/logistic-zones` | Listado de las cuatro zonas para mantener provincias |

Las tres colecciones territoriales tendrán `POST` para el alta, `PATCH /{code}` para la edición y `DELETE /{code}` para la baja. Usar `400` para entradas inválidas, `404` para recursos inexistentes y `409` para códigos duplicados o bajas bloqueadas.

- Conservar los códigos INE como texto y rechazar la modificación del código de cualquier registro y de la provincia de un municipio. El código municipal debe empezar por el de su provincia. Rechazar altas de los territorios excluidos.
- Permitir editar el nombre de comunidades y municipios, y el nombre, comunidad, zona y capital de las provincias. El alta de provincia requiere zona y deja la capital vacía. La edición permite asignar como capital solo un municipio de esa provincia.
- Impedir las bajas en cascada. Bloquear la baja de una comunidad con provincias, una provincia con municipios o un municipio que sea capital o centro de zona. Las futuras referencias de tramos y expediciones deberán impedir también la eliminación de los municipios que utilicen.

## Verificación y ejecución

1. Revisar el contrato antes de implementar sus operaciones.
2. Ejecutar las migraciones sobre una MariaDB vacía y comprobar los recuentos, los vínculos de capitales y zonas y la exclusión territorial.
3. Verificar los tres CRUD, incluidos ceros iniciales, duplicados, inmutabilidad, capital de otra provincia, bajas permitidas y bloqueadas, listados, filtros, búsqueda y paginación.
4. Actualizar la documentación indicada al finalizar la implementación.

La implementación se hará en la rama `feature/catalogo-territorial`, creada desde `develop` en un worktree separado. Este plan se ha guardado con aprobación explícita. Su aplicación requiere una autorización posterior.

## Documentación al implementar

- Actualizar [Geografía y rutas](/agents_wiki/dominio/geografia-y-rutas.md) con el alcance del catálogo y la relación de capitales y zonas.
- Actualizar [Persistencia](/agents_wiki/backend/persistencia.md) con el esquema y el orden de las migraciones vigentes.
- Añadir a [Decisiones del backend](/agents_wiki/backend/ADR.md) un ADR titulado «El catálogo territorial contiene solo territorios peninsulares». La decisión aplica la cobertura peninsular también al catálogo de mantenimiento. Se descartó cargar los registros extrapeninsulares con zona vacía. La carga inicial filtra esos registros y las altas aplican el mismo límite.

## Estado y límites

**Estado del plan:** APPROVED

**Aprobación previa:** ninguna

La usuaria confirmó el CRUD de capitales y zonas y su carga inicial, el catálogo exclusivamente peninsular, los filtros y la paginación y la exclusión de permisos en esta entrega. Aprobó el diseño con la rama `feature/catalogo-territorial` y autorizó por separado el guardado en esta ruta.

**Dudas pendientes:** ninguna que bloquee el plan.

**Descartado:** cargar el catálogo nacional y conservar las entradas extrapeninsulares sin zona.

**Fuera de alcance:** la pantalla Angular, la autenticación y los permisos, y la gestión de tramos y expediciones y el cálculo de rutas.
