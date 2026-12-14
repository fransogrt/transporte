---
description: Diseño aprobado para mejorar la experiencia visual de la pantalla pública de registro sin alterar su comportamiento.
sources:
  - resource: /agents_wiki/frontend/experiencia.md
    title: Experiencia de usuario
  - resource: /agents_wiki/frontend/ADR.md
    title: Decisiones de frontend
  - resource: /agents_wiki/frontend/arquitectura.md
    title: Arquitectura del frontend
  - resource: /agents_wiki/frontend/paleta.md
    title: Paleta de color
---

# Mejora visual de la pantalla de registro

**Estado del plan:** APPROVED. La persona usuaria aprobó explícitamente el contenido y autorizó por separado su guardado.

**Aprobación previa:** ninguna

## Intención

Facilitar que una empresa entienda y complete el formulario público de registro con una presentación más clara, cuidada y adaptable, coherente con la página de acceso. El registro actual se presenta como un formulario sencillo, mientras que `/acceso` ya distingue una zona de presentación y un panel para el formulario.

## Contexto

- `web/src/app/features/registro/paginas/registro/registro.html`, `registro.scss` y `registro.ts` contienen la pantalla, sus estilos y la validación reactiva. Solicita nombre de empresa, CIF, IBAN y contraseña.
- `web/src/app/features/registro/paginas/registro/registro.spec.ts` comprueba campos, errores, cancelación y redirección después del envío válido.
- `web/src/app/features/acceso/paginas/acceso/acceso.html` y `acceso.scss` ofrecen la referencia visual próxima, con presentación y panel que se apilan antes de las 64 rem.
- La wiki establece Angular Material y tokens de diseño para los controles y estilos (ADR-01 de `agents_wiki/frontend/ADR.md`), y pide etiquetas visibles, errores próximos al campo, foco visible y adaptación a móvil (`agents_wiki/frontend/experiencia.md`). Los tokens actuales aún no aplican las dos variantes de la paleta documentada.

## Diseño y alcance verificable

1. Reorganizar solo `/registro` para dar protagonismo al formulario y acompañarlo de una presentación breve, usando la jerarquía, los recursos de diseño y la composición de `/acceso` como referencia, sin copiar contenido ajeno al registro ni introducir afirmaciones sobre funcionalidades todavía no disponibles.
2. Mejorar la legibilidad y el orden visual del título «Registrarse», las indicaciones pertinentes, los cuatro campos y las acciones «Cancelar» y «Registrarse». Mantener etiquetas visibles y errores junto al campo. Conservar los textos factuales y las validaciones salvo los ajustes de redacción estrictamente necesarios para que las indicaciones sean claras y fieles a las reglas existentes.
3. En anchos estrechos, disponer el contenido en una columna, sin recortes ni desplazamiento horizontal, con campos y acciones legibles y alcanzables. En anchos amplios, separar claramente presentación y formulario. Reutilizar tokens actuales y comprobar contraste, foco visible y navegación con teclado; no implantar una nueva variante de paleta como parte de esta tarea.
4. Conservar los campos, las reglas de validación, la cancelación hacia la portada y el envío válido tal como están. No conectar con el backend ni modificar `/acceso`.

## Criterios de aceptación y verificación

- En `/registro` se reconocen la misma identidad y patrones visuales de `/acceso`, y el formulario sigue siendo el contenido prioritario.
- En móvil y escritorio se pueden leer y usar título, campos, mensajes de error y acciones sin desbordamientos ni elementos ocultos.
- Los cuatro campos siguen siendo empresa, CIF, IBAN y contraseña, con los mismos requisitos. Al enviar vacío aparecen sus errores junto al campo; cancelar vuelve a la portada y enviar datos válidos conserva la redirección actual.
- Se comprueba el recorrido por teclado, el foco visible, el contraste de los estados relevantes y la legibilidad de los errores.
- Se actualizan las pruebas afectadas y se ejecutan `npm run build` y `npm test -- --watch=false` desde `web/`. Si la interfaz se puede abrir, se revisan visualmente estado inicial y errores en tamaños estrecho y amplio; se distingue esta comprobación de lo inferido por código.

## Decisiones y registro

| ID | Área y pregunta | Alternativas y recomendación | Respuesta y decisión | Motivo y dependencias | Estado |
| --- | --- | --- | --- | --- | --- |
| D1 | Alcance: ¿mejorar experiencia/diseño o hacer funcional el registro? | Experiencia visual sin integración (recomendada); integración con backend; corrección puntual. | «mejorar la experiencia y diseño» y «quiero mejorar la experiencia visual de la pantalla, con @diseno-ui»: limitar a la experiencia visual. | Evita ampliar el encargo al backend. | APPROVED |
| D2 | Composición: ¿seguir el estilo de `/acceso` o usar una composición distinta? | Mantener coherencia con `/acceso` (recomendada); composición independiente. | «sí»: mantener coherencia visual. | Registro y acceso forman parte del mismo recorrido público; depende de D1. | APPROVED |
| D3 | Envío válido: ¿sustituir la redirección por un aviso de que no existe alta real? | Sustituirla por aviso (recomendado); conservarla. | «no hace falta por ahora»: conservar el comportamiento actual. | No alterar el flujo durante esta mejora visual; depende de D1. | APPROVED |

No hubo delegación de decisiones, guardado ni aprobación del plan, ni revocaciones o limitaciones de delegación. La persona usuaria autorizó explícitamente guardar este fichero y aprobó explícitamente el plan, en respuestas separadas. La mejora visual usa las decisiones de frontend vigentes; no se identifica una decisión arquitectónica nueva que requiera ADR. Si durante la ejecución surge una elección no obvia, proponer su texto y destino en `agents_wiki/frontend/ADR.md` antes de incorporarla.

## Documentación prevista

Revisar `agents_wiki/frontend/experiencia.md` tras implementar: si el nuevo patrón de registro introduce criterios de experiencia que deban mantenerse, describir allí el estado real, sin copiar componentes ni estilos que ya se consultan en el código. Revisar `agents_wiki/frontend/ADR.md` solo si surge una decisión no obvia distinta de las vigentes; no se propone texto de ADR nuevo por ahora.

## Riesgos y dudas pendientes

La redirección posterior al envío válido puede interpretarse como un alta completada aunque todavía no existe API de registro. La persona usuaria eligió expresamente no cambiarla en esta tarea; no presentar el registro real como resultado de la mejora. No quedan decisiones críticas abiertas para el diseño visual.

## Descartado

- Integrar el registro con el backend: fuera del encargo visual.
- Cambiar ahora la redirección por un aviso: la persona usuaria indicó que no hace falta por ahora.
- Rediseñar `/acceso` o implantar la nueva paleta: se toma como referencia sin ampliar el alcance.

## Fuera de alcance

Cambiar campos, reglas de validación, navegación después del envío, autenticación, alta real en servidor o el resto de páginas.
