// All user-facing text, in Spanish. Keep UI copy here so it can be translated later.
import type { Verdict } from "@/domain/types";

export const strings = {
  appTitle: "Agente de compras",
  appSubtitle:
    "Lee las cotizaciones de los proveedores, propone la compra de menor costo y prepara una orden por proveedor. Ninguna orden sale sin aprobación humana.",
  footer: {
    builtBy: "🛒 Hecho por",
    author: "RLFreddy",
    authorUrl: "https://github.com/RLFreddy",
    source: "Código en GitHub",
    sourceUrl: "https://github.com/RLFreddy/ai-procurement-agent",
  },
  run: {
    button: "Ejecutar análisis",
    running: "Analizando cotizaciones…",
    progress:
      "La IA lee las cotizaciones y el código calcula la compra. Suele tardar menos de 20 segundos.",
    elapsed: (seconds: number) => `${seconds} s`,
    done: "Análisis listo",
    lastRun: "Último análisis",
    model: "Modelo",
    empty: "Aún no hay análisis. Ejecuta el primero para ver la propuesta.",
    loading: "Cargando el último análisis…",
    warningsTitle: "Avisos al leer las cotizaciones",
  },
  upload: {
    drop: "Arrastra aquí archivos .csv o .txt, o",
    choose: "elige archivos",
    hint: "Si no cargas nada, se analizan los archivos de ejemplo de data/. Un archivo cargado reemplaza al del mismo nombre o agrega un proveedor (cotizacion_proveedor_<CÓDIGO>.csv o .txt).",
    ready: "Archivos cargados para el próximo análisis",
    remove: (name: string) => `Quitar ${name}`,
    size: (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`,
  },
  summary: {
    covered: "Productos cubiertos",
    toDecide: "Órdenes por decidir",
    total: "Total de las órdenes, con IGV",
    outOf: (n: number, total: number) => `${n} de ${total}`,
  },
  inputs: {
    title: "1. Archivos leídos",
    description:
      "Los archivos que entraron al análisis: los cargados y, para el resto, los de ejemplo de data/.",
    kind: (kind: "request" | "suppliers" | "quote", supplierName?: string) => {
      if (kind === "request") return "Solicitud de compra";
      if (kind === "suppliers") return "Lista de proveedores";
      return `Cotización de ${supplierName ?? "proveedor"}`;
    },
    lines: (n: number) => (n === 1 ? "1 línea" : `${n} líneas`),
    uploaded: "Cargado",
    sample: "De ejemplo",
    show: "Ver contenido",
  },
  offers: {
    title: "2. Ofertas normalizadas",
    description:
      "Cada línea leída de las cotizaciones, llevada a la unidad pedida y sin IGV. Solo se compran las equivalentes.",
    supplier: "Proveedor",
    product: "Producto ofrecido",
    written: "Precio escrito",
    perUnit: "Precio por unidad sin IGV",
    stock: "Stock",
    verdict: "Equivalencia",
    stockUnknown: "No indicado",
    packs: (n: number, packSize: number) => (packSize === 1 ? `${n}` : `${n} × ${packSize}`),
    withIgv: "inc. IGV",
    withoutIgv: "sin IGV",
    perPack: (packSize: number) => (packSize === 1 ? "" : ` por ${packSize}`),
    details: "Ver razón y cita",
    reason: "Razón",
    source: "Texto de la cotización",
    unmatched: "Líneas sin producto solicitado",
    noOffers: "Ninguna oferta leída para este producto.",
  },
  verdicts: {
    accept: "Equivale",
    reject: "No cumple",
    doubtful: "Dudoso",
  } satisfies Record<Verdict, string>,
  proposal: {
    title: "3. Propuesta de compra",
    description: "Compra de menor costo que cubre lo pedido, calculada por código, no por la IA.",
    uncovered: (n: number, unit: string) => `No cubierto: faltan ${n} ${unit}`,
    covered: "Cubierto",
    itemTotal: "Costo sin IGV",
  },
  orders: {
    title: (count: number) => `4. Órdenes de compra (${count})`,
    description:
      "Una orden por proveedor. El IGV (18 %) se calcula una vez sobre el subtotal de cada orden.",
    none: "No hay órdenes: ninguna oferta válida cubre lo pedido.",
    order: (supplierId: string) => `Orden ${supplierId}`,
    contact: "Contacto",
    payment: "Forma de pago",
    delivery: (hours: number) => `Entrega en ${hours} horas`,
    item: "Ítem",
    description_: "Descripción",
    quantity: "Cantidad",
    packPrice: "Precio unit. sin IGV",
    lineTotal: "Importe",
    subtotal: "Subtotal",
    igv: "IGV 18 %",
    total: "Total",
    status: { draft: "Borrador", approved: "Aprobada", rejected: "Rechazada" },
    decidedBy: (name: string, when: string) => `por ${name}, ${when}`,
    approve: "Aprobar",
    reject: "Rechazar",
    print: "Imprimir",
  },
  decide: {
    approveTitle: (supplierId: string) => `Aprobar la orden ${supplierId}`,
    rejectTitle: (supplierId: string) => `Rechazar la orden ${supplierId}`,
    help: "La decisión queda registrada con tu nombre y no se puede cambiar.",
    name: "Tu nombre",
    note: "Nota (opcional)",
    confirmApprove: "Confirmar aprobación",
    confirmReject: "Confirmar rechazo",
    cancel: "Cancelar",
    approved: "Orden aprobada",
    rejected: "Orden rechazada",
  },
  print: {
    title: "Orden de compra",
    button: "Imprimir",
    back: "Volver",
    buyer: "Comprador",
    notApproved: "Borrador: esta orden aún no está aprobada.",
  },
  errors: {
    analysisFailed: "No se pudo completar el análisis. Revisa la consola del servidor.",
    alreadyDecided: "Esta orden ya fue decidida",
    orderNotFound: "Orden no encontrada",
    invalidInput: "Datos inválidos",
  },
};

export const UNIT_LABELS = {
  paquete: "paquetes",
  unidad: "unidades",
  kg: "kg",
} as const;

export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Lima",
  }).format(date);
}
