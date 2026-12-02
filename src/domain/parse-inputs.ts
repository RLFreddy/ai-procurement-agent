import Papa from "papaparse";
import { z } from "zod";
import { type RequestItem, type Supplier, SupplierIdSchema, UnitSchema } from "./types";

function readRows(csv: string): Record<string, string>[] {
  const result = Papa.parse<Record<string, string>>(csv.trim(), {
    header: true,
    skipEmptyLines: true,
    transform: (value) => value.trim(),
  });
  if (result.errors.length > 0) {
    throw new Error(`CSV inválido: ${result.errors[0].message}`);
  }
  return result.data;
}

const RequestRowSchema = z.object({
  codigo: z.string().min(1),
  producto: z.string().min(1),
  especificacion: z.string(),
  cantidad: z.coerce.number().int().positive(),
  unidad: UnitSchema,
});

export function parseRequest(csv: string): RequestItem[] {
  return readRows(csv).map((row, index) => {
    const parsed = RequestRowSchema.safeParse(row);
    if (!parsed.success) {
      const name = row.codigo || `fila ${index + 2}`;
      throw new Error(`Solicitud de compra, ${name}: ${z.prettifyError(parsed.error)}`);
    }
    const r = parsed.data;
    return {
      id: r.codigo,
      product: r.producto,
      spec: r.especificacion,
      quantity: r.cantidad,
      unit: r.unidad,
    };
  });
}

const SupplierRowSchema = z.object({
  id: SupplierIdSchema,
  razon_social: z.string().min(1),
  contacto: z.string(),
  correo: z.email(),
  plazo_entrega: z.string().regex(/^\d+\s*horas?$/i, "debe ser como '24 horas'"),
  forma_pago: z.string(),
});

export function parseSuppliers(csv: string): Supplier[] {
  const seen = new Set<string>();
  return readRows(csv).map((row, index) => {
    if (seen.has(row.id)) throw new Error(`Proveedores, ${row.id}: código repetido.`);
    seen.add(row.id);
    const parsed = SupplierRowSchema.safeParse(row);
    if (!parsed.success) {
      const name = row.id || `fila ${index + 2}`;
      throw new Error(`Proveedores, ${name}: ${z.prettifyError(parsed.error)}`);
    }
    const r = parsed.data;
    return {
      id: r.id,
      name: r.razon_social,
      contact: r.contacto,
      email: r.correo,
      deliveryHours: Number.parseInt(r.plazo_entrega, 10),
      paymentTerms: r.forma_pago,
    };
  });
}
