import { describe, expect, it } from "vitest";
import { parseEnv } from "@/env";

describe("parseEnv", () => {
  it("uses defaults when nothing is set", () => {
    const env = parseEnv({});
    expect(env.AI_MODEL).toBe("deepseek/deepseek-v4.1-flash-1017");
    expect(env.DATABASE_URL).toBe("postgres://postgres:postgres@localhost:5433/procurement");
    expect(env.OPENROUTER_API_KEY).toBeUndefined();
  });

  it("treats a blank API key as missing", () => {
    expect(parseEnv({ OPENROUTER_API_KEY: "  " }).OPENROUTER_API_KEY).toBeUndefined();
  });

  it("ignores settings the app does not use", () => {
    expect(parseEnv({ SMTP_URL: "smtp://localhost:1025" })).not.toHaveProperty("SMTP_URL");
  });

  it("rejects a DATABASE_URL that is not a URL", () => {
    expect(() => parseEnv({ DATABASE_URL: "not a url" })).toThrow();
  });
});
