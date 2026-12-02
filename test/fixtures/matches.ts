import type { Match, Verdict } from "@/domain/types";

const m = (lineId: string, requestItemId: string, verdict: Verdict, reason: string): Match => ({
  lineId,
  requestItemId,
  verdict,
  reason,
});

/** Equivalence verdicts for the 14 sample lines. */
export const caseMatches: Match[] = [
  m("A-0", "SOL-001", "accept", "Papel A4 75 g, paquete de 500 hojas."),
  m("A-1", "SOL-001", "reject", "Es de 70 g; se pide 75 g/m²."),
  m("A-2", "SOL-002", "doubtful", "No indica que sea para pizarra ni borrable en seco."),
  m("A-3", "SOL-003", "accept", "Archivador de palanca, lomo ancho, oficio."),
  m("A-4", "SOL-004", "accept", "Detergente industrial en polvo."),
  m("B-0", "SOL-001", "accept", "Papel bond A4 75 g/m², 500 hojas."),
  m("B-1", "SOL-002", "accept", "Plumón para pizarra acrílica, punta gruesa, surtido."),
  m("B-2", "SOL-002", "reject", "Es permanente; se pide borrable en seco."),
  m("B-3", "SOL-003", "accept", "Archivador de palanca oficio, lomo ancho."),
  m("B-4", "SOL-004", "accept", "Detergente industrial en polvo."),
  m("C-0", "SOL-001", "accept", "Papel bond A4 75 g, paquetes de 500 hojas."),
  m("C-1", "SOL-002", "doubtful", "No indica que sea para pizarra ni borrable en seco."),
  m("C-2", "SOL-003", "accept", "Archivador de palanca oficio, lomo ancho."),
  m("C-3", "SOL-004", "accept", "Detergente industrial en polvo."),
];
