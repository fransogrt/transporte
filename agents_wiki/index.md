# Transporte

Transportes Levante es un proyecto del curso de Spec-Driven Development. La web
pública empieza en `web/`, con Angular y Angular Material. La terminología del
producto parte de la especificación unificada conservada en `fuentes/`.

## Dominio

- [Glosario del dominio](dominio/glosario.md) — Términos funcionales de la contratación, el transporte y la facturación.
- [Usuarios y actores](dominio/usuarios.md) — Actores de la plataforma y las capacidades funcionales que les corresponden.
- [Geografía y rutas](dominio/geografia-y-rutas.md) — Cobertura territorial, catálogo logístico y reglas deterministas para construir rutas.
- [Cotización](dominio/cotizacion.md) — Clasificación de mercancía y cálculo de precio y plazo de una expedición.
- [Pedidos y expediciones](dominio/pedidos.md) — Contratación, pagos, estados y conservación histórica de pedidos y expediciones.
- [Seguimiento de expediciones](dominio/seguimiento.md) — Estados logísticos, historial y privacidad del seguimiento de una expedición.
- [Facturación y contabilidad](dominio/facturacion-y-contabilidad.md) — Cobros, facturas emitidas, albaranes, gastos y consultas contables.

## Backend

- [Decisiones del backend](backend/ADR.md) — Decisiones sobre módulos y carpetas internas, contrato HTTP, seguridad, catálogo territorial y sus migraciones en el backend.
- [Arquitectura del backend](backend/arquitectura.md) — Estructura de carpetas del backend modular, responsabilidades de controller, application, domain y persistence, y límites entre módulos.
- [Persistencia](backend/persistencia.md) — Acceso JPA del catálogo con un DAO por tabla cuyas consultas llama el repositorio, entidades y proyecciones en subcarpetas de repository, listados con capacidad de eliminación y ordenación, detalles por nivel, configuración de MariaDB y reglas de integridad e históricos.
- [API e integraciones](backend/api-e-integraciones.md) — Contratos HTTP, mensajería y reglas de idempotencia para sistemas externos.
- [Seguridad](backend/seguridad.md) — Autenticación y autorización de clientes, trabajadores y aplicaciones integradas, y el perfil de desarrollo local.

## Frontend

- [Decisiones de frontend](frontend/ADR.md) — Decisiones vigentes sobre Angular, la estructura docente, los diálogos y sus confirmaciones destructivas, la cabecera de portal, el panel de trabajador, la gestión territorial y su tabla, el motivo de no eliminación, el prefijo del código INE, las migas por nivel, las zonas y las dos variantes de color.
- [Arquitectura del frontend](frontend/arquitectura.md) — Estructura obligatoria de carpetas, dependencias, rutas y estilos de la aplicación Angular.
- [Diálogos](frontend/dialogos.md) — Ubicación, apertura, resultados y accesibilidad de los diálogos de Angular Material, y los avisos temporales.
- [Datos y estado del frontend](frontend/datos-y-estado.md) — Consumo de la API REST, estado de interfaz, almacenamiento local y uso de JavaScript moderno.
- [Experiencia de usuario](frontend/experiencia.md) — Áreas de la aplicación y criterios de interacción, navegación territorial, secciones en construcción, accesibilidad y diseño adaptable.
- [Mapa de seguimiento](frontend/mapa-de-seguimiento.md) — Representación animada y accesible de una ruta de expedición autorizada por el backend.
- [Paleta de color](frontend/paleta.md) — Colores de referencia de las variantes Ruta clásica y Logística premium, tonos derivados para el sistema de diseño y lenguaje visual que aplica la interfaz, descrito en `DESIGN.md`.

## Común

- [Decisiones comunes](comun/ADR.md) — Decisiones vigentes que afectan a todo el proyecto.
- [Glosario común](comun/glosario.md) — Términos técnicos compartidos entre las partes del proyecto.
- [Calidad y pruebas](comun/calidad.md) — Estrategia de pruebas, verificación de contratos, ejecución en local y en CI, evidencia de cada verificación y controles de calidad del proyecto.
- [Despliegue](comun/despliegue.md) — Tecnologías previstas y topología de despliegue reproducible de la aplicación.
- [Flujo Git](comun/flujo-git.md) — Flujo Git del proyecto, con ramas permanentes, PR, worktrees de trabajo, checks que se ejecutan en las PR hacia develop y evidencias de verificación que se publican con la PR.
- [Herramientas del proyecto](comun/herramientas.md) — Herramientas que usan el agente y la persona que trabajan en el proyecto, de dónde se cargan, qué archivos lee la skill de diseño impeccable, cuáles quedan solo en local y qué limitaciones tiene en este repositorio.
