import { z } from "zod";

export const UnitSchema = z.enum(["paquete", "unidad", "kg"]);
export type Unit = z.infer<typeof UnitSchema>;

export const SupplierIdSchema = z.enum(["A", "B", "C"]);
export type SupplierId = z.infer<typeof SupplierIdSchema>;

export type RequestItem = {
  id: string;
  product: string;
  spec: string;
  quantity: number;
  unit: Unit;
};

export type Supplier = {
  id: SupplierId;
  name: string;
  contact: string;
  email: string;
  deliveryHours: number;
  paymentTerms: string;
};

/** One offer line read from a supplier quote. `lineId` and `supplierId` are set by code. */
export const QuoteLineSchema = z.object({
  lineId: z.string(),
  supplierId: SupplierIdSchema,
  supplierSku: z.string().nullable(),
  requestItemId: z.string().nullable(),
  description: z.string(),
  packSize: z.number().positive(),
  baseUnit: UnitSchema,
  price: z.number().positive(),
  includesIgv: z.boolean(),
  stockPacks: z.number().int().nonnegative().nullable(),
  minOrderPacks: z.number().int().positive(),
  sourceText: z.string().min(1),
});
export type QuoteLine = z.infer<typeof QuoteLineSchema>;

export const VerdictSchema = z.enum(["accept", "reject", "doubtful"]);
export type Verdict = z.infer<typeof VerdictSchema>;

export const MatchSchema = z.object({
  lineId: z.string(),
  requestItemId: z.string(),
  verdict: VerdictSchema,
  reason: z.string(),
});
export type Match = z.infer<typeof MatchSchema>;
