import { describe, expect, it } from "vitest";
import { glossaryFor } from "@/agent/glossary";
import { requestAttributes } from "@/agent/match-products";
import { splitSegments } from "@/agent/segments";
import { request } from "./llm-fixtures";

describe("splitSegments", () => {
  it("numbers every non-empty line by its line number in the file", () => {
    const segments = splitSegments("codigo;precio\r\n\r\nPA-1;10\n  PA-2;12  \n");
    expect(segments).toEqual([
      { id: "L1", text: "codigo;precio" },
      { id: "L3", text: "PA-1;10" },
      { id: "L4", text: "PA-2;12" },
    ]);
  });
});

describe("requestAttributes", () => {
  it("checks the kind of product first, then each part of the spec", () => {
    const markers = request.find((i) => i.id === "SOL-002");
    expect(markers && requestAttributes(markers)).toEqual([
      { id: "SOL-002.0", label: "Plumón para pizarra acrílica" },
      { id: "SOL-002.1", label: "Punta gruesa" },
      { id: "SOL-002.2", label: "borrable en seco" },
      { id: "SOL-002.3", label: "colores surtidos" },
    ]);
  });
});

describe("glossaryFor", () => {
  it("returns only the entries whose terms appear in the texts, ignoring case and accents", () => {
    const notes = glossaryFor(["PLUMON pizarra"]);
    expect(notes.some((n) => n.includes("synonyms"))).toBe(true);
    expect(notes.some((n) => n.includes("dry-erase"))).toBe(true);
    expect(glossaryFor(["Detergente industrial"])).toEqual([]);
  });

  it("says what contradicts a whiteboard marker, not only what matches it", () => {
    // Research 2026-12-01: in Peru "acrílico" alone also names paint markers; "permanente" and
    // "pintura" are the words that rule a whiteboard marker out.
    expect(glossaryFor(["Plumón permanente"]).join(" ")).toMatch(/permanent.*not dry-erase/i);
    expect(glossaryFor(["Detergente limpieza doméstica"]).join(" ")).toMatch(/household/);
    expect(glossaryFor(["Marcador de pintura acrílica"]).join(" ")).toMatch(/paint marker/i);
    expect(glossaryFor(["Plumón indeleble"]).join(" ")).toMatch(/indeleble.*not dry-erase/i);
  });

  it("says a ream is a pack of 500 sheets", () => {
    expect(glossaryFor(["Resma de papel"]).join(" ")).toMatch(/pack of 500 sheets/);
  });
});
