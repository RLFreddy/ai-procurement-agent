# Decisiones, uso de IA y limitaciones

_Read in English: [DECISIONS.md](DECISIONS.md)_

## Quién hace qué

- **El LLM lee y juzga.** Tiene dos tareas: convertir cada cotización (CSV o correo en texto libre)
  en líneas estructuradas y decir, para cada atributo del producto solicitado, si la oferta lo
  indica, lo contradice o no lo dice. Son las partes que necesitan entender lenguaje. El código
  convierte esas respuestas en el veredicto (`accept`, `doubtful`, `reject`), así las mismas
  respuestas siempre dan el mismo veredicto.
- **El código calcula.** Pasa los precios a céntimos enteros sin IGV, elige las cantidades con un
  optimizador exacto (programación dinámica sobre unidades, respetando stock y cajas cerradas; en
  empate gana la que compra menos de más, luego la de menos proveedores y luego la de entrega más
  rápida) y calcula el IGV una sola vez por orden, redondeando la mitad hacia arriba. Un LLM
  haciendo cuentas daría totales en los que nadie puede confiar.
- **Una persona aprueba.** Cada orden necesita un nombre y una decisión explícita. La base de datos
  acepta una sola decisión por orden y un trigger bloquea cualquier cambio posterior.

Es un flujo fijo, no un ciclo autónomo: el modelo no tiene herramientas ni puede ejecutar
acciones. Eso lo hace fácil de probar y difícil de usar mal.

## Stack

Next.js 16 con server actions mantiene interfaz y backend en un solo proyecto TypeScript. AI SDK 7
con OpenRouter devuelve objetos validados por un esquema y permite cambiar de modelo con una
variable de entorno. PostgreSQL da restricciones reales para las reglas de aprobación (una clave
primaria contra la doble aprobación, un trigger para la inmutabilidad) y arranca embebido en local,
así que nadie tiene que instalar una base de datos. Drizzle mantiene las consultas cerca de SQL y con tipos
completos; consideré Prisma, pero agrega un generador y su propio lenguaje de esquema sin mucha
ganancia aquí. SQLite bastaría para un usuario, pero su concurrencia y sus triggers se comportan
distinto que la base que usaría en producción.

## Supuestos

Donde los datos no son claros, estos son los supuestos:

1. El IGV es 18 %. Los precios se comparan sin IGV; los de B lo incluyen, así que se dividen entre
   1.18.
2. Cuando una cotización no indica stock (C, salvo archivadores), se toma como ilimitado y la
   interfaz muestra una advertencia.
3. Las líneas `doubtful` no se compran. Los plumones de A y de C no dicen que sean para pizarra ni
   borrables en seco, así que quedan fuera. El motivo se ve en la tabla de ofertas.
4. La forma de pago y la validez de la oferta se muestran, pero no cambian la comparación de
   precios.
5. El plazo de entrega solo desempata opciones del mismo costo.
6. Las cajas cerradas se compran completas (C vende el papel solo por caja de 10).

## Seguridad

- El texto de las cotizaciones no es confiable. Va al modelo envuelto como datos, con la
  instrucción de que nunca es una instrucción. La salida debe cumplir un esquema Zod.
- La cita del texto de origen de cada línea debe existir en el archivo original, y su precio, stock
  y tamaño de presentación deben aparecer en esa cita; si no, la línea se descarta y se muestra una
  advertencia. Una prueba le da al flujo una respuesta del modelo con un precio inventado y
  comprueba que la línea se descarta.
- Precios y cantidades siempre los recalcula el código; nada del modelo aprueba una orden.
- Las entradas de las server actions se validan con Zod. Las claves viven solo en `.env`, que git
  ignora.

## Cómo se usó la IA

- **En el producto:** DeepSeek V4.1 Flash vía OpenRouter, temperatura 0, razonamiento apagado,
  esquema JSON estricto con los ids permitidos como enums y respuestas guardadas en caché por un
  hash de la petición. El código numera las líneas de la cotización y exige una respuesta por
  línea; una línea que falla una comprobación (esquema, unidad, números que no están en el texto,
  una línea con precio marcada como no oferta) se vuelve a pedir con el problema, como máximo dos
  veces, y si sigue fallando se muestra como advertencia. Un glosario pequeño (bond, resma, plumón
  de pizarra, y lo que _no_ lo es: permanente, de pintura, doméstico) se añade como dato cuando
  aparecen sus palabras. Cada comprobación de atributo debe citar las palabras del proveedor:
  palabras completas con al menos una letra (un número suelto puede ser la columna de precio o de
  stock) y, para un «cumple», el número del atributo («75», «500»). Una cita que no pasa cuenta como
  «no lo indica». Esto hace más difícil rellenar un hueco, no imposible: la cita puede ser la
  correcta y estar mal interpretada. `pnpm eval --runs N` lo mide: la
  primera versión (una respuesta libre por cotización, razonamiento encendido) acertaba en unas 2
  de 5 corridas con 19 000 tokens de salida y 47 s; la actual acertó en 25 de 25 con unos 4 000
  tokens de salida y 10 s. `pnpm eval:matching` prueba solo al juez con 31 ofertas escritas a mano
  que cambian un detalle (gramaje, punta, tamaño, doméstico en vez de industrial, instrucciones
  inyectadas en el texto). En 3 corridas, ninguna de las 24 ofertas que no se deben comprar fue
  aceptada (cota superior al 95 %: 14 %, contando cada oferta una vez porque las corridas repetidas
  no son independientes) y 4 de 21 respuestas válidas salieron `doubtful`, el lado seguro. El eval
  supone que la lectura fue correcta.
  Encontró una aceptación falsa (detergente doméstico aceptado como industrial), ya corregida.
- **Al construirlo:** Claude Code ayudó con el diseño, el plan, el código y la revisión. Todo se
  comprobó contra los datos de ejemplo. Correcciones notables (registro completo, en inglés:
  [docs/ai-log.md](docs/ai-log.md)): cambió varias veces de capa de base de datos hasta que lo decidí con
  datos de adopción y documentación; propuso una pantalla de login que el alcance no necesitaba; dos
  valores esperados en las primeras pruebas estaban mal y se recalcularon a mano; shadcn instaló
  rangos de versión con `^` que hubo que fijar; las respuestas del LLM escritas a mano ocultaron
  que el prompt de comparación nunca mostraba el texto de la cotización, y solo la primera corrida
  real lo reveló.

## Limitaciones

- Sin login: quien aprueba escribe su nombre. Un sistema real necesita autenticación y roles.
- Una sola moneda (PEN) y una sola tasa de impuesto.
- Los archivos de entrada están fijos en `data/`; no hay carga de archivos.
- El juez ve una línea de la cotización a la vez. La cabecera de un CSV, un título encima de una
  lista en un correo o un producto partido en dos líneas no se le muestran; esa línea termina como
  `doubtful`, `reject` o advertencia. Enviar la cabecera o las líneas vecinas como contexto es el
  siguiente paso.
- El modelo aún puede equivocarse al juzgar si dos productos son equivalentes. El eval acota ese
  error pero no lo descarta; por eso las líneas `doubtful` nunca se compran y cada orden espera a
  una persona.
- Las órdenes aprobadas todavía no se envían por correo (extensión opcional).
