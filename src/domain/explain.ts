import { formatPen } from "./money";
import type { ItemPlan } from "./optimize";
import { type Offer, unitPriceCents } from "./pricing";
import type { Match, Unit, Verdict } from "./types";

const UNIT_NAMES: Record<Unit, { one: string; many: string }> = {
  paquete: { one: "paquete", many: "paquetes" },
  unidad: { one: "unidad", many: "unidades" },
  kg: { one: "kg", many: "kg" },
};

const VERDICT_NAMES: Record<Verdict, string> = {
  accept: "equivalente",
  reject: "no cumple",
  doubtful: "dudoso",
};

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** Plain-Spanish explanation of one item's purchase, built only from computed numbers. */
export function explainItem(plan: ItemPlan, notChosen: { offer: Offer; match: Match }[]): string {
  const unit = UNIT_NAMES[plan.item.unit];
  const parts: string[] = [`Se necesitan ${plan.item.quantity} ${unit.many}.`];

  for (const a of plan.allocations) {
    const { packSize, stockPacks } = a.offer.line;
    const amount =
      packSize === 1
        ? `${a.units} ${unit.many}`
        : `${a.packs} × ${packSize} = ${a.units} ${unit.many}`;
    const stock =
      stockPacks === null
        ? " (stock no indicado)"
        : a.packs === stockPacks
          ? " (todo su stock disponible)"
          : "";
    parts.push(
      `${a.offer.supplierId}: ${amount} a ${formatPen(unitPriceCents(a.offer))} por ${unit.one} sin IGV${stock}.`,
    );
  }

  const boughtUnits = plan.allocations.reduce((sum, a) => sum + a.units, 0);
  if (boughtUnits > plan.item.quantity) {
    parts.push(
      `Se compran ${boughtUnits - plan.item.quantity} ${unit.many} de más por presentación cerrada.`,
    );
  }
  if (plan.shortfall > 0) {
    parts.push(
      `No cubierto: faltan ${plan.shortfall} ${unit.many}; ninguna oferta válida alcanza.`,
    );
  }

  for (const { offer, match } of notChosen) {
    const who = `${offer.supplierId}${offer.line.supplierSku ? ` ${offer.line.supplierSku}` : ""}`;
    if (match.verdict === "accept") {
      parts.push(`${who} a ${formatPen(unitPriceCents(offer))} por ${unit.one}: más caro.`);
    } else {
      parts.push(
        `${who} no se compra (${VERDICT_NAMES[match.verdict]}): ${sentence(match.reason)}`,
      );
    }
  }
  return parts.join(" ");
}
