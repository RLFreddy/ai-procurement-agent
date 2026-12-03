# Agente de compras con IA

[![CI](https://github.com/RLFreddy/ai-procurement-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/RLFreddy/ai-procurement-agent/actions/workflows/ci.yml)
[![Node.js 26](https://img.shields.io/badge/node-26-5FA04E?logo=nodedotjs&logoColor=white)](#inicio-rápido)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![by](https://img.shields.io/badge/by-RLFreddy-gray?logo=github)](https://github.com/RLFreddy)

Un agente de IA lee tres cotizaciones de proveedores, el código elige la compra válida más barata
y una persona aprueba cada orden de compra antes de que cuente.

_Read in English: [README.md](README.md)_

![Demo: cargar una cotización, ejecutar el análisis, ver por qué se rechazó una oferta, ver la propuesta y aprobar una orden](docs/demo.gif)

_Todo el flujo en 25 segundos._

Los datos de ejemplo en `data/` traen tres cotizaciones en formatos distintos (dos
CSV con columnas diferentes y un correo en texto plano), una solicitud de compra con cuatro ítems
y una lista de proveedores. La app compara las ofertas en la misma unidad y sin IGV, respeta el
stock y las cajas cerradas, propone la compra de menor costo con una explicación, redacta una orden
por proveedor y registra una aprobación o un rechazo explícito e inmutable para cada orden.

**La división que importa:** el LLM lee y juzga, el código calcula, una persona aprueba.

- El LLM convierte cada cotización en líneas estructuradas (una respuesta por línea numerada) y,
  para cada atributo del producto solicitado, dice si la oferta lo indica, lo contradice o no lo
  dice. El código convierte esas respuestas en un veredicto (`accept`, `doubtful`, `reject`), con un
  motivo.
- Cada línea debe citar su texto de origen; el código comprueba que la cita existe en el archivo y
  que el precio, el stock y el tamaño de presentación aparecen en ella.
- El código pasa los precios a céntimos sin IGV, encuentra la asignación exacta de menor costo,
  arma las órdenes y calcula el IGV una sola vez por orden.
- Nada de lo que devuelve el LLM puede aprobar una orden. Solo una persona puede, y una sola vez.

Decisiones, supuestos, uso de IA y limitaciones: [DECISIONS.es.md](DECISIONS.es.md).

## Inicio rápido

Requisito: [mise](https://mise.jdx.dev) (instala Node 26.14.0, pnpm 12.25.1 y TypeScript 7.0.2
desde `mise.toml`). **No** hace falta instalar Postgres: si nada escucha en el puerto 5433, la app
inicia un Postgres embebido con sus datos en `.pgdata/`.

```bash
mise install
pnpm install
cp .env.example .env      # luego pega una clave de OpenRouter en OPENROUTER_API_KEY
pnpm dev                  # migra la base de datos y sirve http://localhost:3000
```

Pulsa **Ejecutar análisis** para analizar los archivos de ejemplo de `data/`. La primera ejecución
llama al modelo; las siguientes con los mismos archivos reutilizan las respuestas guardadas. Luego,
en cada orden, pulsa **Aprobar** o **Rechazar** y escribe tu nombre.

¿Sin clave? `pnpm seed:demo` guarda una ejecución hecha con las respuestas grabadas del modelo en
`test/fixtures/llm/`, para ver el flujo completo sin llamar al modelo.

Si el puerto 3000 está ocupado: `pnpm dev --port 3100`.

Para empezar de cero, `pnpm db:reset` borra todos los análisis, órdenes, aprobaciones y respuestas
guardadas del modelo de la base local (funciona con la app abierta; recarga la página).
`pnpm db:studio` abre Drizzle Studio para ver las tablas.

Para analizar otros archivos, arrastra archivos `.csv` o `.txt` a la página antes de ejecutar. Un
archivo reemplaza al de ejemplo con el mismo nombre. Para agregar un proveedor, carga su cotización
como `cotizacion_proveedor_<CÓDIGO>.csv` o `.txt` (en cualquier formato) y un `proveedores.csv` que
lo incluya. Los archivos cargados se comprueban (nombre, tamaño, solo texto) y no se guardan; no
hace falta cambiar código.

## Resultado esperado

Dos órdenes, ninguna para el proveedor A:

| Orden                    |    Subtotal |  IGV 18 % |           Total |
| ------------------------ | ----------: | --------: | --------------: |
| B · Comercial Lima Norte | S/ 2,160.00 | S/ 388.80 | **S/ 2,548.80** |
| C · Distribuidora Rimac  | S/ 1,719.00 | S/ 309.42 | **S/ 2,028.42** |

### Verificar los totales a mano

Precios sin IGV (B cotiza con IGV, así que sus precios se dividen entre 1.18):

| Ítem                          | Pedido       | Ofertas válidas, por unidad sin IGV                                                               | Se compra                                                |
| ----------------------------- | ------------ | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| SOL-001 papel A4 75 g         | 200 paquetes | B 17.70 / 1.18 = **15.00** (stock 120) · C 152.00 / 10 = **15.20** (caja cerrada de 10) · A 15.50 | B 120 × 15.00 = 1,800.00 · C 8 cajas × 152.00 = 1,216.00 |
| SOL-002 plumón de pizarra     | 120 unidades | B 8.26 / 1.18 = 7.00 por paquete de 4 = **1.75**                                                  | B 30 paquetes × 7.00 = 210.00                            |
| SOL-003 archivador de palanca | 60 unidades  | C **7.20** (stock 40) · B 8.85 / 1.18 = **7.50** · A 7.80                                         | C 40 × 7.20 = 288.00 · B 20 × 7.50 = 150.00              |
| SOL-004 detergente industrial | 50 kg        | C **4.30** por kg · A 66.00 / 15 = 4.40 · B 135.70 / 1.18 / 25 = 4.60                             | C 50 × 4.30 = 215.00                                     |

- Orden B: 1,800.00 + 210.00 + 150.00 = 2,160.00; IGV 388.80; total **2,548.80**.
- Orden C: 1,216.00 + 288.00 + 215.00 = 1,719.00; IGV 309.42; total **2,028.42**.

No se compran, a propósito:

- Papel de 70 g de A (gramaje equivocado) y plumones permanentes de B (no son para pizarra):
  descartados.
- Plumones de A y de C: la cotización no dice que sean para pizarra ni borrables en seco, así que
  quedan como `doubtful` y no se compran (ver los supuestos en [DECISIONS.es.md](DECISIONS.es.md)).
- Los últimos 80 paquetes de papel costarían 1,240.00 con A frente a 1,216.00 por 8 cajas de C.

## Pruebas y verificaciones

```bash
pnpm check       # las cuatro de abajo, en orden (lo que corre la CI)
pnpm test        # 151 pruebas: dominio, agente (respuestas grabadas del LLM), base de datos, acciones
pnpm lint        # Biome
pnpm typecheck
pnpm build
pnpm eval        # opcional: corre el modelo real y comprueba los totales de arriba (requiere clave)
pnpm eval:matching   # opcional: prueba al juez de equivalencia con 68 ofertas que cambian un detalle
```

Las pruebas nunca llaman al LLM. Las de base de datos corren contra un Postgres real (embebido en
local, un contenedor de servicio en CI) en una base aparte, `procurement_test`. Demuestran que dos
aprobaciones simultáneas de la misma orden terminan con exactamente un éxito, y que las aprobaciones
no se pueden modificar ni borrar.

## Estructura del proyecto

```text
data/            archivos de entrada de ejemplo (empresas y correos ficticios)
src/domain/      código puro: lectura, dinero e IGV, optimizador, órdenes, explicaciones
src/agent/       pasos con LLM: extracción, emparejamiento, verificación de citas, flujo completo
src/db/          esquema Drizzle, consultas, preparación del Postgres local
src/app/         páginas y server actions de Next.js
src/components/  componentes de interfaz (shadcn sobre Base UI)
src/ui/          textos de la interfaz en español
drizzle/         migraciones SQL (incluido el trigger que hace inmutables las aprobaciones)
scripts/         arranque de desarrollo, migraciones, reinicio de la base, grabación de fixtures, datos de demo
test/            pruebas de Vitest y fixtures
docs/            registro de uso de IA (en inglés)
```

## Stack

Next.js 16 · React 19 · TypeScript 7 · AI SDK 7 con OpenRouter (DeepSeek V4.1 Flash) · Zod 4 ·
Drizzle ORM · PostgreSQL 18 · Tailwind CSS 4 · shadcn/ui · Vitest · Biome · GitHub Actions.

Todos los datos de este repositorio son ficticios. No se sube ninguna clave de API: la clave vive
en `.env`, que git ignora.

## Licencia

[MIT](LICENSE).

---

Hecho por [RLFreddy](https://github.com/RLFreddy)
