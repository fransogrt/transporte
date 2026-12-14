---
description: Tareas verificables para implementar y comprobar el CRUD y la carga inicial del catálogo territorial peninsular.
sources:
  - resource: diseno.md
    title: Diseño aprobado del CRUD del catálogo territorial
---

# Tareas del catálogo territorial

**Intención.** Ejecutar el diseño aprobado en pasos verificables, desde el contrato HTTP hasta la carga inicial, el CRUD y la actualización de la documentación.

**Contexto.** El módulo `logistics` es el punto de partida. Los diagramas, fuentes de datos, reglas del negocio y alcance son los de [diseno.md](diseno.md).

**Estado del plan:** APPROVED

**Aprobación previa:** ninguna

El diseño de origen está aprobado. La usuaria autorizó el guardado y aprobó el fichero de tareas en dos confirmaciones separadas.

## Tareas

- [ ] **T01 · Preparar el entorno de trabajo.** Al aplicar el plan, crear `feature/catalogo-territorial` desde `develop` en un worktree separado. **Aceptación.** Verificar la base y que el worktree tiene activa la rama prevista.
- [ ] **T02 · Definir OpenAPI.** Documentar los tres CRUD, la consulta de zonas y las representaciones que utilizará la pantalla. **Aceptación.** El YAML valida e incluye filtros de comunidad y provincia, búsqueda municipal, paginación con orden estable y respuestas `400`, `404` y `409`.
- [ ] **T03 · Crear el esquema.** Configurar la conexión a MariaDB y preparar las migraciones Flyway de comunidades, provincias, municipios y zonas. **Aceptación.** Las migraciones crean las cuatro tablas desde una base vacía, conservan los códigos INE como texto y protegen las referencias sin bajas en cascada.
- [ ] **T04 · Cargar el catálogo peninsular.** Usar los tres archivos aportados y el CSV de capitales y zonas del enunciado, siguiendo el orden del diseño. **Aceptación.** Una base migrada contiene 15 comunidades, 47 provincias, 7.975 municipios y 4 zonas. Las 47 provincias tienen la capital y zona previstas y no hay registros de los cinco territorios provinciales excluidos.
- [ ] **T05 · Implementar el CRUD.** Exponer las operaciones del contrato desde `logistics`. **Aceptación.** Funcionan el alta, listado, detalle, edición y baja de comunidades, provincias y municipios. Las zonas se consultan. Se rechazan códigos duplicados, cambios de código o de provincia de un municipio, capitales de otra provincia, altas extrapeninsulares y bajas con referencias existentes según las reglas del diseño.
- [ ] **T06 · Verificar la entrega.** Ejecutar las pruebas de integración con MariaDB y las comprobaciones del contrato HTTP. **Aceptación.** Pasan las verificaciones de carga, ceros iniciales, altas y bajas permitidas y bloqueadas, edición, consulta de zonas, filtros, búsqueda y paginación.
- [ ] **T07 · Actualizar la wiki.** Documentar el resultado tras la verificación. **Aceptación.** Las páginas de Geografía y rutas y Persistencia reflejan lo implementado y el ADR del backend registra el alcance peninsular.

T02 precede a la implementación del CRUD. T04 requiere el esquema de T03. T06 verifica el resultado de T02 a T05 antes del cierre de documentación en T07.

## Documentación al implementar

- [Geografía y rutas](/agents_wiki/dominio/geografia-y-rutas.md) y [Persistencia](/agents_wiki/backend/persistencia.md).
- [Decisiones del backend](/agents_wiki/backend/ADR.md). Añadir «El catálogo territorial contiene solo territorios peninsulares», con la justificación y las consecuencias aprobadas en el diseño. Actualizar el índice si cambia una descripción.

## Dudas, descartes y alcance

**Dudas pendientes:** ninguna adicional respecto al diseño.

**Descartado:** cargar el catálogo nacional y conservar los territorios extrapeninsulares sin zona.

**Fuera de alcance:** la pantalla Angular, la autenticación y los permisos, y la gestión de tramos y expediciones y el cálculo de rutas.
