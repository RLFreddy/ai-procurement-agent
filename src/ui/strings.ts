// All user-facing text, in Spanish. Keep UI copy here so it can be translated later.
export const strings = {
  appTitle: "Agente de compras",
  appSubtitle:
    "Lee las tres cotizaciones, propone la compra de menor costo y prepara una orden por proveedor. Ninguna orden sale sin aprobación humana.",
  run: {
    button: "Ejecutar análisis",
    rerun: "Volver a ejecutar",
    running: "Analizando cotizaciones…",
    done: "Análisis listo",
    lastRun: "Último análisis",
    empty: "Aún no hay análisis. Ejecuta el primero para ver la propuesta.",
  },
  errors: {
    analysisFailed: "No se pudo completar el análisis. Revisa la consola del servidor.",
    alreadyDecided: "Esta orden ya fue decidida",
    orderNotFound: "Orden no encontrada",
    invalidInput: "Datos inválidos",
  },
};
