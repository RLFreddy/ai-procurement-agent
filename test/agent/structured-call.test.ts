import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createStructuredCall } from "@/agent/structured-call";

function mockModel(texts: string[]) {
  let calls = 0;
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      const text = texts[Math.min(calls, texts.length - 1)];
      calls++;
      return {
        content: [{ type: "text", text }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
          outputTokens: { total: 1, text: 1, reasoning: undefined },
        },
        warnings: [],
      };
    },
  });
  return { model, calls: () => calls };
}

function memoryCache() {
  const store = new Map<string, unknown>();
  return {
    store,
    get: async (key: string) => store.get(key) ?? null,
    put: async (key: string, value: unknown) => {
      store.set(key, value);
    },
  };
}

const request = {
  name: "greeting",
  system: "Return a greeting.",
  prompt: "Say hi",
  schema: z.object({ text: z.string() }),
};

describe("createStructuredCall", () => {
  it("returns the validated object", async () => {
    const { model } = mockModel(['{"text":"hola"}']);
    const call = createStructuredCall({ apiKey: "k", model: "m", languageModel: model });
    expect(await call(request)).toEqual({ text: "hola" });
  });

  it("reports the tokens of each model call, to measure cost", async () => {
    const { model } = mockModel(['{"text":"hola"}']);
    const usage: { name: string; inputTokens?: number; outputTokens?: number }[] = [];
    const call = createStructuredCall({
      apiKey: "k",
      model: "m",
      languageModel: model,
      onUsage: (name, u) =>
        usage.push({ name, inputTokens: u.inputTokens, outputTokens: u.outputTokens }),
    });
    await call(request);
    expect(usage).toEqual([{ name: "greeting", inputTokens: 1, outputTokens: 1 }]);
  });

  it("serves a repeated request from the cache", async () => {
    const { model, calls } = mockModel(['{"text":"hola"}']);
    const cache = memoryCache();
    const call = createStructuredCall({ apiKey: "k", model: "m", languageModel: model, cache });
    await call(request);
    expect(await call(request)).toEqual({ text: "hola" });
    expect(calls()).toBe(1);
    expect(cache.store.size).toBe(1);
  });

  it("retries once when the model returns invalid output", async () => {
    const { model, calls } = mockModel(["not json", '{"text":"hola"}']);
    const call = createStructuredCall({ apiKey: "k", model: "m", languageModel: model });
    expect(await call(request)).toEqual({ text: "hola" });
    expect(calls()).toBe(2);
  });

  it("gives up after the retry", async () => {
    const { model, calls } = mockModel(["not json"]);
    const call = createStructuredCall({ apiKey: "k", model: "m", languageModel: model });
    await expect(call(request)).rejects.toThrow();
    expect(calls()).toBe(2);
  });
});
