---
description: Pasos verificables propuestos para establecer la estructura inicial del backend.
sources:
  - resource: diseno.md
---

# Estructura inicial del backend

**Estado: pendiente de revisión y aprobación tras la división del documento.** El documento único anterior recibió aprobación; esta reorganización no autoriza por sí sola la implementación.

**Aprobación previa:** ninguna para esta versión dividida y ampliada. El usuario aprobó explícitamente el documento único anterior en la conversación.

## Pasos

1. Comprobar con Java 25 las últimas versiones estables compatibles de Spring Boot y Spring Modulith, y el soporte de Flyway para MariaDB.
2. Crear el proyecto Maven `backend/` con las coordenadas, dependencias y estructura definidas en `diseno.md`.
3. Declarar los cuatro módulos, sus interfaces y paquetes DTO públicos y preparar sus carpetas internas vacías conforme al diseño.
4. Añadir una prueba de arquitectura sin levantar contexto ni conectar la base de datos: comprobar el conjunto exacto de módulos, sus paquetes y la pertenencia de las interfaces; ejecutar la verificación general de límites de Modulith.
5. Compilar con Java 25 y ejecutar la prueba de arquitectura.
6. Actualizar la documentación indicada abajo con lo realmente implementado.

## Criterios de aceptación

- El proyecto compila y la prueba de arquitectura pasa con Java 25.
- La prueba detecta exactamente los cuatro módulos previstos y verifica paquetes y pertenencia de interfaces.
- El descubrimiento produce exclusivamente `identity`, `logistics`, `sales` y `accounting`, asociados a sus paquetes bajo `modules/`, sin considerar el contenedor físico un quinto módulo.
- Los cuatro contratos públicos vacíos pertenecen a sus módulos correspondientes.
- Cada paquete `dto` declara una interfaz nombrada pública con `@NamedInterface` en `package-info.java`, reconocida por Modulith; no se añaden DTO ficticios para probarla.
- Se ejecuta `verify` para los límites generales de Modulith, además de las comprobaciones explícitas de descubrimiento y pertenencia.
- La prueba de arquitectura no arranca un contexto Spring ni establece conexión a base de datos.
- No se afirma que la verificación cubra el grafo de dependencias, las capas o la infraestructura.
- Se mantiene la seguridad predeterminada sin personalizar; no hay funcionalidad ficticia ni se exige arranque o conexión a base de datos.

## Documentación al implementar

- Actualizar `agents_wiki/backend/arquitectura.md` con la estructura efectivamente implementada.
- Crear `agents_wiki/backend/ADR.md` para registrar la decisión organizativa.
- Actualizar el índice de la wiki y revisar las páginas pertinentes de persistencia, seguridad y calidad, distinguiendo lo implementado de lo pendiente.

## Límites

Se aplican las exclusiones y condiciones de `diseno.md`. La implementación requiere autorización y no se ejecuta al guardar estos documentos.

No se incluyen negocio, endpoints, operaciones o DTO ficticios, conexión efectiva, migraciones reales, implementación JPA, seguridad personalizada, despliegue ni creación de issue. Tampoco se requiere desactivar autoconfiguración para permitir un arranque sin base de datos.

## Dudas y decisiones aplazadas

Resolver la compatibilidad de versiones y el soporte de Flyway antes de fijar dependencias. Determinar el mecanismo de declaración explícita de módulos según la versión verificada. La separación concreta entre `application` y `usecase`, el grafo y las reglas de infraestructura y elementos compartidos permanecen abiertos; no inventarlos durante esta entrega.

## Alternativas descartadas

Las alternativas y su contexto se recogen en `diseno.md`: módulos al nivel raíz, solo capas técnicas globales y exigir arranque sin base de datos.

## Trabajo futuro

- Issue futura solicitada: incorporar ejemplos verificables de dependencias permitidas y prohibidas. No crearla ahora.
- Otras decisiones aplazadas: definir restricciones `allowedDependencies` y reglas de `infrastructure` y `shared`. Concretarlas antes de diseñar ejemplos que pretendan verificarlas; no atribuir su cobertura a `verify` en esta entrega.
