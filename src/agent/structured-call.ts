import "server-only";
import { createHash } from "node:crypto";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText, type LanguageModel, NoObjectGeneratedError, Output } from "ai";
import type { z } from "zod";
import { PROMPT_VERSION } from "./prompts";

export type StructuredRequest<T> = {
  name: string;
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
};

/** One LLM call that returns data matching a schema. Injected so tests never call a model. */
export type StructuredCall = <T>(request: StructuredRequest<T>) => Promise<T>;

export type LlmCache = {
  get(key: string): Promise<unknown | null>;
  put(key: string, value: unknown): Promise<void>;
};

export function createStructuredCall(options: {
  apiKey: string;
  model: string;
  cache?: LlmCache;
  /** Tests pass a mock model; otherwise OpenRouter is used. */
  languageModel?: LanguageModel;
}): StructuredCall {
  const model =
    options.languageModel ??
    createOpenRouter({ apiKey: options.apiKey, compatibility: "strict" })(options.model, {
      // Only route to providers that honor the JSON schema (strict by default in this provider).
      provider: { require_parameters: true },
    });

  return async <T>({ name, system, prompt, schema }: StructuredRequest<T>): Promise<T> => {
    const key = createHash("sha256")
      .update([options.model, PROMPT_VERSION, name, system, prompt].join("\u0000"))
      .digest("hex");

    const cached = await options.cache?.get(key);
    if (cached != null) {
      const parsed = schema.safeParse(cached);
      if (parsed.success) return parsed.data;
    }

    const generate = async () => {
      const { output } = await generateText({
        model,
        system,
        prompt,
        temperature: 0,
        output: Output.object({ name, schema }),
      });
      return output as T;
    };

    let output: T;
    try {
      output = await generate();
    } catch (error) {
      if (!NoObjectGeneratedError.isInstance(error)) throw error;
      output = await generate(); // one retry on invalid output
    }

    await options.cache?.put(key, output);
    return output;
  };
}
