# Decisiones, uso de IA y limitaciones

_Read in English: [DECISIONS.md](DECISIONS.md)_

## Decisiones

- **El LLM lee y juzga; el código calcula; una persona aprueba.** El modelo convierte cada
  cotización en líneas estructuradas y, para cada atributo del producto solicitado, dice si la
  oferta lo indica, lo contradice o no lo dice. El código convierte esas comprobaciones en un
  veredicto (`accept`, `doubtful`, `reject`), pasa los precios a céntimos enteros sin IGV, busca
  las cantidades de costo mínimo exacto (respetando stock y cajas cerradas) y calcula el IGV una
  vez por orden. Solo una persona puede aprobar una orden, y una sola vez.
- **Un agente acotado dentro de un flujo fijo.** El agente lee y juzga; no tiene herramientas ni
  puede actuar, así que es fácil de probar y difícil de mal usar.
- **Las respuestas del modelo se comprueban, no se creen.** Cada línea debe citar el texto del
  proveedor, y su precio, stock y presentación deben aparecer en él. Cada comprobación de atributo
  debe citar las palabras del proveedor. El texto de las cotizaciones se pasa como dato, nunca como
  instrucción.
- **Stack:** Next.js 16 y TypeScript en un solo proyecto; AI SDK con OpenRouter (DeepSeek V4.1
  Flash); PostgreSQL con Drizzle, donde una clave primaria y un trigger hacen que cada aprobación
  sea única e inmutable. Postgres arranca embebido en local, así que no hay nada que instalar.

## Supuestos

1. El IGV es 18 %. Los precios de B lo incluyen y se dividen entre 1.18.
2. Una cotización sin stock se toma como stock ilimitado; la interfaz muestra una advertencia.
3. Las ofertas `doubtful` no se compran: los plumones de A y de C no dicen que sean para pizarra.
4. El plazo de entrega solo desempata costos iguales; la forma de pago se muestra, no se compara.
5. Las cajas cerradas se compran completas.

## Uso de IA

- **En el producto:** el modelo lee las cotizaciones y juzga la equivalencia, con temperatura 0 y
  un esquema JSON estricto; una línea que falla una comprobación se vuelve a pedir, como máximo dos
  veces. `pnpm eval` corre el modelo real con los archivos de ejemplo: 25 de 25 corridas dieron
  las órdenes esperadas. `pnpm eval:matching` prueba al juez con 68 ofertas que cambian un detalle:
  ninguna oferta que no se debe comprar fue aceptada.
- **Al construirlo:** Claude Code para el diseño, el código y la revisión. Comprobé cada resultado
  contra los datos y lo corregí cuando estaba mal ([registro, en inglés](docs/ai-log.md)).
  Correcciones principales: el primer agente daba respuestas distintas entre corridas (unas 2 de 5
  correctas) y se rediseñó; aceptaba detergente doméstico como industrial; su comprobación de
  evidencia se podía engañar con un número de stock; dos valores esperados de las pruebas estaban
  mal y se recalcularon a mano.

## Limitaciones

- Sin login: quien aprueba escribe su nombre, y cualquiera que abra la página puede ejecutar un
  análisis.
- La carga acepta solo archivos `.csv` y `.txt` con nombres conocidos (no PDF, Excel ni imágenes)
  y no los guarda: al recargar la página se vuelve a los archivos de ejemplo.
- El juez ve una línea de la cotización a la vez, sin la cabecera del CSV ni las líneas vecinas.
- El modelo aún puede equivocarse al juzgar la equivalencia. Por eso las ofertas dudosas no se
  compran y cada orden espera a una persona.
- Las órdenes aprobadas no se envían por correo (extensión opcional).
