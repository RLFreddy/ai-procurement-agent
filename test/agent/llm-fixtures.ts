import { readFileSync } from "node:fs";
import type { StructuredCall } from "@/agent/structured-call";
import { parseRequest } from "@/domain/parse-inputs";
import type { RequestItem } from "@/domain/types";

export const readData = (file: string) =>
  readFileSync(new URL(`../../data/${file}`, import.meta.url), "utf8");

export const readFixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../fixtures/llm/${name}.json`, import.meta.url), "utf8"));

export const request: RequestItem[] = parseRequest(readData("solicitud_compra.csv"));

/** A StructuredCall that answers from recorded model outputs, keyed by request name. */
export function fixtureCall(answers: Record<string, unknown>): StructuredCall {
  return async ({ name, schema }) => {
    if (!(name in answers)) throw new Error(`No fixture for ${name}`);
    return schema.parse(answers[name]);
  };
}
