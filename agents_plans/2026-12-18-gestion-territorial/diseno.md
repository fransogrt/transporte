---
description: Conectar Gestión territorial con el catálogo y su CRUD jerárquico de comunidades, provincias y municipios.
sources:
  - resource: /agents_plans/2026-12-18-prefijo-tl/refactorizacion.md
---
# Plan 2. Gestión territorial

**Ruta propuesta:**
`agents_plans/2026-12-18-gestion-territorial/diseno.md`

**Rama propuesta:** `feat/gestion-territorial`

**Dependencia:** Plan 1 completado e integrado.

**Estado:** Pendiente de aprobación.

**Aprobación previa:** ninguna

## 1. Objetivo

Conectar el catálogo territorial del backend con el panel del trabajador mediante una interfaz jerárquica que permita consultar, crear, editar y eliminar comunidades autónomas, provincias y municipios.

## 2. Contexto

El proyecto ya dispone de:

- Backend Spring Boot con persistencia JPA y MariaDB.
- Contrato OpenAPI del catálogo territorial.
- 15 comunidades autónomas, 47 provincias y 7.975 municipios iniciales.
- Servicio Angular `CatalogApi` con operaciones de lectura.
- Componente genérico de tabla.
- Marco reutilizable de diálogos.
- Pantalla de municipios con datos de ejemplo.

Se sustituirá la gestión en memoria de los registros por operaciones reales contra el backend.

## 3. Navegación

La entrada **Provincias** del menú lateral pasará a llamarse **Gestión territorial**.

```text
CATÁLOGO
  Tarifas
  Tramos
  Gestión territorial
```

### Rutas

| Pantalla | Ruta |
|---|---|
| Comunidades | `/gestion-territorial` |
| Provincias | `/gestion-territorial/:codigoComunidad` |
| Municipios | `/gestion-territorial/:codigoComunidad/:codigoProvincia` |

Ejemplo:

```text
/gestion-territorial
/gestion-territorial/01
/gestion-territorial/01/11
```

### Migas de pan

**Gestión territorial › Andalucía › Cádiz**

- Los niveles anteriores serán navegables.
- Se comprobará la correspondencia entre comunidad y provincia.
- Las rutas inválidas mostrarán un aviso y regresarán al último nivel válido.
- Los enlaces permitirán abrir nuevas pestañas.
- Los diálogos no modificarán la URL.

## 4. Listados

### Comunidades autónomas del catálogo

| Código INE ⓘ | Comunidad autónoma | Provincias | Acciones |
|---|---|---:|---|
| 01 | Andalucía | 8 | Editar · Eliminar |
| 02 | Aragón | 3 | Editar · Eliminar |

### Provincias de Andalucía

| Código INE ⓘ | Provincia | Capital | Zona logística | Municipios | Acciones |
|---|---|---|---|---:|---|
| 11 | Cádiz | Cádiz | Andalucía | 45 | Editar · Eliminar |

### Municipios de Cádiz

| Código INE ⓘ | Municipio | Acciones |
|---|---|---|
| 11001 | Alcalá de los Gazules | Editar · Eliminar |
| 11002 | Alcalá del Valle | Editar · Eliminar |

Las tablas anteriores son ejemplos de presentación.

Únicamente los nombres de comunidades y provincias serán enlaces. Los municipios se mostrarán como texto normal.

## 5. Ayuda sobre códigos INE

Los encabezados tendrán un icono de ayuda opcional y accesible mediante ratón, teclado y dispositivos táctiles.

| Nivel | Explicación |
|---|---|
| Comunidad | Código oficial de dos dígitos que identifica la comunidad autónoma. |
| Provincia | Código oficial de dos dígitos que forma el prefijo de sus municipios. |
| Municipio | Código de cinco dígitos formado por los dos de la provincia y tres propios del municipio. |

La funcionalidad estará disponible para cualquier columna de `tl-tabla`.

## 6. Búsqueda, ordenación y paginación

| Funcionalidad | Comunidades | Provincias | Municipios |
|---|---|---|---|
| Búsqueda | Frontend | Frontend | Backend |
| Ordenación | Frontend | Frontend | Backend |
| Paginación | No | No | Backend |
| Tamaño inicial | Todos | Todos | 10 |

Reglas:

- Búsqueda por nombre o código INE.
- Ignorar mayúsculas y tildes.
- Orden inicial por código INE ascendente.
- Ordenación ascendente y descendente.
- Espera de 300 ms para la búsqueda municipal.
- Reiniciar la página al modificar la búsqueda.
- Descartar respuestas correspondientes a consultas anteriores.
- Paginador municipal con tamaños seleccionables de 5, 10, 25, 50 y 100 como configuración propuesta.

El backend incorporará ordenación dinámica municipal con campos permitidos y un criterio estable de desempate.

## 7. Persistencia del estado

Se utilizarán Angular Signals y `sessionStorage`.

Cada listado conservará independientemente:

- Texto de búsqueda.
- Página actual.
- Tamaño de página.
- Columna de ordenación.
- Dirección de ordenación.

El estado estará asociado al nivel y a los códigos territoriales correspondientes.

Se conservará al navegar, recargar la página o cambiar de sección del panel. Los datos del catálogo se consultarán al backend.

## 8. Arquitectura del frontend

```text
web/src/app/
├── api/
│   └── catalog/
│       ├── catalog-api.ts
│       └── catalog.model.ts
│
├── features/
│   └── geografia/
│       ├── paginas/
│       │   ├── geografia.routes.ts
│       │   ├── comunidades/
│       │   ├── provincias/
│       │   └── municipios/
│       └── dialogos/
│           ├── dialogo-comunidad/
│           ├── dialogo-provincia/
│           └── dialogo-municipio/
│
└── shared/
    └── ui/
        ├── componentes/
        │   ├── tabla/
        │   ├── dialogo/
        │   └── migas-pan/
        └── dialogos/
            └── confirmacion/
```

Se incorporará también un servicio reutilizable de estado de tablas, respetando las dependencias establecidas en la arquitectura del proyecto.

### Componentes compartidos

| Componente | Responsabilidad |
|---|---|
| `tl-tabla` | Presentación de listados y emisión de eventos. |
| `tl-dialogo` | Marco visual de los modales. |
| `tl-migas-pan` | Navegación jerárquica reutilizable. |
| Confirmación | Confirmaciones genéricas. |
| `CatalogApi` | Comunicación HTTP con el catálogo. |

## 9. Ampliación de `tl-tabla`

El componente admitirá funcionalidades opcionales:

- Ayuda en los encabezados.
- Columnas ordenables.
- Plantillas de celda para enlaces.
- Acciones personalizadas.
- Paginación.
- Indicador de carga.
- Mensajes de listado vacío.
- Eventos de cambio de página y ordenación.
- Configuración accesible y adaptable.

La tabla seguirá siendo independiente del backend y de las reglas territoriales.

## 10. CRUD

Se implementará el CRUD completo en los tres niveles mediante diálogos de Angular Material.

### Campos

| Campo | Comunidad | Provincia | Municipio |
|---|:---:|:---:|:---:|
| Código INE | ✓ | ✓ | ✓ |
| Nombre | ✓ | ✓ | ✓ |
| Comunidad | — | ✓ | — |
| Provincia | — | — | ✓ |
| Zona logística | — | ✓ | — |
| Capital | — | Edición | — |

### Creación

- La comunidad se crea mediante código y nombre.
- La provincia hereda la comunidad seleccionada y se crea sin capital.
- El municipio hereda la provincia seleccionada.
- El código municipal incorpora automáticamente el prefijo provincial.

```text
Código INE

[ 11 🔒 ][ ___ ]
```

### Edición

- Todos los códigos INE son inmutables.
- Una provincia puede cambiar de comunidad previa confirmación.
- Un municipio no puede cambiar de provincia.
- La capital debe pertenecer a la propia provincia.
- Una capital asignada puede sustituirse por otra, pero no retirarse libremente.

El selector de capital permitirá buscar municipios de la provincia correspondiente.

## 11. Validaciones e integridad

El backend será responsable de garantizar las reglas de negocio.

| Restricción | Resultado |
|---|---|
| Código duplicado en su nivel | Rechazar operación. |
| Código con formato incorrecto | Rechazar operación. |
| Nombre vacío | Rechazar operación. |
| Comunidad con provincias | Impedir eliminación. |
| Provincia con municipios | Impedir eliminación. |
| Municipio que es capital | Impedir eliminación salvo excepción acordada. |
| Municipio que es centro de zona | Impedir eliminación. |
| Capital de otra provincia | Rechazar asignación. |
| Municipio con prefijo incorrecto | Rechazar creación. |

Se respetarán también las restricciones territoriales y referencias existentes en el backend.

### Excepción: eliminación de la última capital

Cuando una capital sea el último municipio de una provincia, se permitirá su eliminación mediante confirmación especial, siempre que no existan otras dependencias.

El backend realizará en una única transacción:

1. Comprobar que es el último municipio.
2. Verificar las demás dependencias.
3. Retirar la asignación de capital.
4. Eliminar el municipio.
5. Confirmar conjuntamente ambos cambios.

Cualquier fallo revertirá toda la operación. Se comprobará que la operación sigue cumpliendo las condiciones al ejecutarse, incluso ante cambios concurrentes.

## 12. Comportamiento de los diálogos

- Formularios reactivos.
- Validación durante la edición.
- Guardado exclusivamente mediante el botón **Guardar**.
- Prevención de envíos duplicados.
- Conservación del formulario si falla el backend.
- Cierre tras el guardado correcto.
- Confirmación al intentar descartar modificaciones.

La protección frente a cambios sin guardar se aplicará a:

- Cancelar.
- Cerrar mediante la X.
- Tecla Escape.
- Pulsación fuera del diálogo.

## 13. Notificaciones

Se utilizarán notificaciones de Angular Material situadas en la esquina inferior derecha.

- Éxito.
- Error.
- Advertencia.

Después de una operación correcta se actualizará el listado, conservando su estado. Si desaparece la última fila de una página, se recuperará la página anterior disponible.

Los errores de validación se mostrarán junto a sus campos.

## 14. Backend y contrato OpenAPI

Se actualizará primero:

`back/openapi/territorial-catalog.yaml`

### Ampliación de respuestas

| Campo | Entidades |
|---|---|
| `capitalName` | Provincia |
| `zoneName` | Provincia |
| `childCount` | Comunidad y provincia |
| `canDelete` | Todas |
| `deleteBlockedReason` | Todas |

El contrato deberá distinguir asimismo la eliminación ordinaria de la eliminación excepcional de la última capital, para que esta última requiera una confirmación expresa.

Las consultas utilizarán proyecciones y operaciones agregadas que eviten consultas adicionales por cada fila.

### Paginación municipal

Se aprovechará el endpoint existente:

```http
GET /api/municipalities?provinceCode=11&page=0&size=10
```

Se ampliará con parámetros de ordenación.

Las consultas completas existentes seguirán disponibles para selectores y desplegables.

### Persistencia

- Mantener la arquitectura JPA existente.
- Conservar la separación entre entidades y dominio.
- Reutilizar `CatalogService` y su implementación.
- Centralizar las validaciones de negocio.
- Evitar borrados en cascada.
- Verificar la integridad transaccional.

## 15. Desarrollo local y seguridad

Se habilitará un perfil `dev` que permita trabajar con el catálogo sin autenticación.

- Acceso anónimo limitado al catálogo territorial.
- Activación explícita del perfil.
- Servidor de desarrollo restringido a la máquina local.
- Protección CSRF activa.
- Integración de Angular con el mecanismo CSRF de Spring Security.
- Configuración del proxy de desarrollo para las comunicaciones con `/api`.
- Comprobación de que los demás perfiles mantienen sus restricciones.

La autenticación definitiva de trabajadores queda fuera del alcance.

## 16. Orden de implementación

| Fase | Trabajo |
|---|---|
| 1 | Revisar el contrato OpenAPI y concretar sus ampliaciones. |
| 2 | Implementar el perfil local de desarrollo y la integración CSRF. |
| 3 | Ampliar consultas, DTO y reglas de negocio del backend. |
| 4 | Implementar pruebas del contrato, persistencia y transacciones. |
| 5 | Ampliar `CatalogApi` y sus modelos Angular. |
| 6 | Desarrollar los componentes y servicios reutilizables. |
| 7 | Implementar las rutas y migas de pan. |
| 8 | Implementar gestión de comunidades. |
| 9 | Implementar gestión de provincias. |
| 10 | Implementar gestión de municipios. |
| 11 | Integrar confirmaciones, notificaciones y persistencia de estado. |
| 12 | Verificar conjuntamente frontend y backend. |
| 13 | Actualizar la wiki y revisar los criterios de aceptación. |

## 17. Estrategia de pruebas

### Backend

- Operaciones CRUD de los tres niveles.
- Códigos duplicados y formatos incorrectos.
- Integridad referencial.
- Asignación y sustitución de capital.
- Eliminación excepcional y rollback.
- Cambios concurrentes.
- Búsqueda, ordenación y paginación.
- Compatibilidad con OpenAPI.
- Seguridad del perfil `dev` y protección CSRF.

### Frontend

- Renderizado de tablas.
- Navegación jerárquica.
- Formularios y validaciones.
- Protección frente al descarte de cambios.
- Persistencia mediante `sessionStorage`.
- Ordenación y paginación.
- Presentación de errores.
- Accesibilidad mediante teclado.
- Adaptación a escritorio, tablet y móvil.

### Integración

Verificar con el backend y una base de datos de pruebas el recorrido completo desde la creación de una comunidad hasta la gestión y eliminación permitida de sus provincias y municipios.

## 18. Criterios de aceptación

- [ ] Gestión territorial sustituye a Provincias en el menú.
- [ ] Se muestran datos reales del catálogo.
- [ ] Funcionan los tres niveles de navegación.
- [ ] El CRUD persiste correctamente los cambios.
- [ ] Se reutilizan las tablas, migas de pan y modales.
- [ ] Solo los nombres de los territorios superiores son navegables.
- [ ] Funcionan las ayudas del código INE.
- [ ] Los códigos INE existentes no pueden modificarse.
- [ ] Se respetan las restricciones de eliminación.
- [ ] Se gestiona transaccionalmente la eliminación de la última capital.
- [ ] Solo los municipios utilizan paginación del servidor.
- [ ] Los filtros sobreviven a una recarga.
- [ ] No se guardan formularios sin pulsar Guardar.
- [ ] El perfil de desarrollo funciona sin autenticación y conserva CSRF.
- [ ] Se han verificado las pruebas del backend y frontend.
- [ ] La documentación refleja el comportamiento implementado.

## 19. Documentación prevista

Actualizar las páginas correspondientes de la wiki:

**Frontend**
- `frontend/arquitectura.md`
- `frontend/experiencia.md`
- `frontend/datos-y-estado.md`
- `frontend/dialogos.md`
- `frontend/ADR.md`

**Backend**
- `backend/api-e-integraciones.md`
- `backend/persistencia.md`
- `backend/seguridad.md`
- `backend/ADR.md`

**Dominio y común**
- `dominio/geografia-y-rutas.md`
- `comun/calidad.md`

### Decisiones candidatas a ADR

- **Frontend:** los listados de gestión reutilizan una tabla configurable y mantienen páginas independientes por entidad.
- **Frontend:** el estado de visualización se conserva por territorio mediante `sessionStorage`.
- **Frontend:** sustituir la decisión vigente sobre el CRUD municipal de ejemplo por la integración real con el catálogo.
- **Backend:** la eliminación de la última capital es una operación excepcional y transaccional.
- **Backend:** el acceso anónimo al catálogo se limita al perfil de desarrollo local.
- **Backend:** las respuestas del catálogo incluyen la capacidad de eliminación calculada por el servidor.

## 20. Alternativas descartadas

- Mostrar simultáneamente los tres listados.
- Utilizar una única página dinámica para las tres entidades.
- Hacer pulsable toda la fila.
- Paginar comunidades y provincias.
- Descargar todos los municipios para paginarlos en Angular.
- Conservar las preferencias únicamente en memoria.
- Utilizar `localStorage` para los filtros temporales.
- Permitir modificar los códigos INE.
- Realizar autoguardado.
- Implementar borrados en cascada.
- Configurar ahora la autenticación definitiva.

## 21. Fuera de alcance

- Inicio de sesión definitivo.
- Gestión de trabajadores y permisos.
- CRUD de zonas logísticas.
- Gestión de tarifas, tramos y expediciones.
- Rediseño completo del panel.
- Despliegue en producción.

## Aclaración aprobada sobre códigos y movilidad

El código INE municipal es único e inmutable. El código postal corresponde a las direcciones de recogida y entrega, puede repetirse y no identifica al municipio. La gestión de códigos postales y direcciones queda fuera del CRUD territorial. Sigue bloqueado mover municipios entre provincias.
