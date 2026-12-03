---
type: esquema
description: Reglas para mantener páginas e índice.
---

# Cómo actualizar la wiki

Lee `wiki-read.md` y `OKF.md` antes de editar. Describe solo lo que está
vigente y puedas comprobar. Reescribe la información que cambie, sin dejar
versiones antiguas en la misma página; Git conserva el historial.

- Usa nombres en minúsculas con guiones entre palabras. Reserva `index.md`
  para índices y `TEMA.md` para la entrada de un tema.
- Da a cada página un `type`, una `description` y un título `#`.
- Al crear, mover o eliminar una página, o cambiar su título o descripción,
  actualiza `index.md`. Mantén idénticas la descripción de la página y la
  frase que la acompaña en el índice.
- Pon cada decisión vigente en el `ADR.md` de su parte o tema. Cada ADR
  incluye contexto, decisión, alternativas descartadas y consecuencias.
  Numéralos correlativamente dentro de su archivo y no reutilices números.
  Refleja también la regla resultante en la página donde se aplica.
- Añade al glosario los términos propios del dominio antes de usarlos para
  nombrar requisitos, clases o campos.
- Documenta conceptos, arquitectura y procedimientos que ayuden a trabajar;
  remite al código para listas de endpoints, componentes o archivos que
  ya se puedan consultar allí.
- Mantén la wiki autónoma: incorpora solo el resultado que siga siendo
  cierto, sin remitir a documentos preparatorios.
