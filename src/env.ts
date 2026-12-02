import "server-only";
import { z } from "zod";

const optionalSecret = z
  .string()
  .optional()
  .transform((value) => (value?.trim() ? value.trim() : undefined));

const EnvSchema = z.object({
  OPENROUTER_API_KEY: optionalSecret,
  AI_MODEL: z.string().trim().min(1).default("deepseek/deepseek-v4.1-flash-1017"),
  DATABASE_URL: z.url().default("postgres://postgres:postgres@localhost:5433/procurement"),
  SMTP_URL: optionalSecret,
});

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(raw: Record<string, string | undefined>): Env {
  return EnvSchema.parse(raw);
}

export const env: Env = parseEnv(process.env);
