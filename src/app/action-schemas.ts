import { z } from "zod";

export const DecideOrderSchema = z.object({
  orderId: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  decidedBy: z.string().trim().min(2, "Escribe tu nombre (mínimo 2 letras).").max(80),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((note) => note || undefined),
});

export type DecideOrderInput = z.input<typeof DecideOrderSchema>;
