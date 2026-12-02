import { describe, expect, it } from "vitest";
import {
  InputFileError,
  loadAnalysisDeps,
  MissingApiKeyError,
  runAnalysis,
} from "@/agent/run-analysis";
import { fixtureCall, readData, readFixture } from "./llm-fixtures";

const recorded = {
  "extract-A": readFixture("extract-A"),
  "extract-B": readFixture("extract-B"),
  "extract-C": readFixture("extract-C"),
  match: readFixture("match"),
};
const SAMPLE_FILES = [
  "cotizacion_proveedor_A.csv",
  "cotizacion_proveedor_B.csv",
  "cotizacion_proveedor_C.txt",
  "proveedores.csv",
  "solicitud_compra.csv",
];
const deps = (answers: Record<string, unknown> = recorded, extra: Record<string, string> = {}) => ({
  call: fixtureCall(answers),
  listData: async () => [
    ...SAMPLE_FILES,
    ...Object.keys(extra).filter((f) => !SAMPLE_FILES.includes(f)),
  ],
  readData: async (file: string) => extra[file] ?? readData(file),
});

const SUPPLIER_D =
  "D,Limpieza Andina S.A.C.,Ana Torres,ventas@limpieza-andina.example.com,24 horas,Contado\n";

describe("runAnalysis", () => {
  it("produces the golden orders from the sample files", async () => {
    const result = await runAnalysis(deps());
    expect(result.orders.map((o) => [o.supplier.id, o.totalCents])).toEqual([
      ["B", 254880],
      ["C", 202842],
    ]);
    expect(result.warnings).toEqual([]);
    expect(result.lines).toHaveLength(14);
    expect(result.inputHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("drops an injected price that is not in the file, even after retries", async () => {
    type Answer = { entries: { segmentId: string; offer: Record<string, unknown> | null }[] };
    const extractC = readFixture("extract-C") as Answer;
    const matchFixture = readFixture("match") as { matches: { lineId: string }[] };
    const injected = {
      entries: extractC.entries.map((e) =>
        e.segmentId === "L12" ? { ...e, offer: { ...e.offer, price: 1 } } : e,
      ),
    };
    const result = await runAnalysis(
      deps({
        ...recorded,
        "extract-C": injected,
        "extract-C-retry1": injected,
        "extract-C-retry2": injected,
        match: { matches: matchFixture.matches.filter((m) => m.lineId !== "C-3") },
      }),
    );

    expect(result.warnings).toHaveLength(1);
    const detergent = result.plans.find((p) => p.item.id === "SOL-004");
    expect(detergent?.allocations.map((a) => [a.offer.supplierId, a.packs, a.costCents])).toEqual([
      ["B", 2, 23000],
    ]);
  });
});

describe("runAnalysis with other suppliers", () => {
  it("reads the quote of a new supplier listed in proveedores.csv, without code changes", async () => {
    type Matches = { matches: unknown[] };
    const result = await runAnalysis(
      deps(
        {
          ...recorded,
          "extract-D": {
            entries: [
              {
                segmentId: "L1",
                offer: {
                  description: "Detergente industrial en polvo, por kilo",
                  supplierSku: null,
                  requestItemId: "SOL-004",
                  baseUnit: "kg",
                  packSize: 1,
                  price: 4,
                  includesIgv: false,
                  stockPacks: 100,
                  minOrderPacks: 1,
                },
              },
            ],
          },
          match: {
            matches: [
              ...(recorded.match as Matches).matches,
              {
                lineId: "D-0",
                requestItemId: "SOL-004",
                checks: [
                  {
                    attributeId: "SOL-004.0",
                    evidence: "Detergente industrial",
                    reason: "Lo indica.",
                    status: "match",
                  },
                  {
                    attributeId: "SOL-004.1",
                    evidence: "en polvo",
                    reason: "Lo indica.",
                    status: "match",
                  },
                ],
              },
            ],
          },
        },
        {
          "proveedores.csv": readData("proveedores.csv") + SUPPLIER_D,
          "cotizacion_proveedor_D.txt":
            "Detergente industrial en polvo: S/ 4.00 el kilo, tenemos 100 kilos.",
        },
      ),
    );

    expect(result.warnings).toEqual([]);
    // 50 kg × S/ 4.00 = S/ 200.00, plus 18 % IGV.
    expect(result.orders.map((o) => [o.supplier.id, o.totalCents])).toContainEqual(["D", 23600]);
    expect(result.orders.map((o) => o.supplier.id)).toEqual(["B", "C", "D"]);
  });

  it("warns when a listed supplier has no quote file and still plans with the others", async () => {
    const result = await runAnalysis(
      deps(recorded, { "proveedores.csv": readData("proveedores.csv") + SUPPLIER_D }),
    );
    expect(result.warnings).toEqual(["Proveedor D: no se encontró su archivo de cotización."]);
    expect(result.orders.map((o) => o.supplier.id)).toEqual(["B", "C"]);
  });

  it("warns about a quote file whose supplier is not listed, and does not read it", async () => {
    const result = await runAnalysis(deps(recorded, { "cotizacion_proveedor_Z.txt": "x" }));
    expect(result.warnings).toEqual([
      "cotizacion_proveedor_Z.txt: el proveedor Z no está en proveedores.csv; no se leyó.",
    ]);
    expect(result.orders.map((o) => o.supplier.id)).toEqual(["B", "C"]);
  });

  it("explains which input file is wrong instead of failing without a reason", async () => {
    const broken = runAnalysis(
      deps(recorded, { "proveedores.csv": "id,razon_social\nA,Solo dos columnas\n" }),
    );
    await expect(broken).rejects.toBeInstanceOf(InputFileError);
    await expect(broken).rejects.toThrow("Proveedores: faltan las columnas contacto");
  });

  it("records the files it read, to show them next to the result", async () => {
    const result = await runAnalysis(deps());
    expect(result.inputs.map((f) => [f.kind, f.name, f.supplierId])).toEqual([
      ["request", "solicitud_compra.csv", null],
      ["suppliers", "proveedores.csv", null],
      ["quote", "cotizacion_proveedor_A.csv", "A"],
      ["quote", "cotizacion_proveedor_B.csv", "B"],
      ["quote", "cotizacion_proveedor_C.txt", "C"],
    ]);
    expect(result.inputs[4].text).toContain("Solo vendemos por caja cerrada");
  });
});

describe("loadAnalysisDeps", () => {
  it("asks for the API key in Spanish when it is missing", () => {
    expect(() => loadAnalysisDeps({ OPENROUTER_API_KEY: undefined, AI_MODEL: "m" })).toThrow(
      MissingApiKeyError,
    );
    expect(() => loadAnalysisDeps({ OPENROUTER_API_KEY: undefined, AI_MODEL: "m" })).toThrow(
      "Falta OPENROUTER_API_KEY en .env",
    );
  });

  it("builds deps when the key is present", () => {
    const loaded = loadAnalysisDeps({ OPENROUTER_API_KEY: "k", AI_MODEL: "m" });
    expect(typeof loaded.call).toBe("function");
  });

  it("reads an uploaded file instead of the sample with the same name, and lists new ones", async () => {
    const uploads = new Map([
      ["proveedores.csv", "uploaded suppliers"],
      ["cotizacion_proveedor_D.txt", "uploaded quote"],
    ]);
    const loaded = loadAnalysisDeps({ OPENROUTER_API_KEY: "k", AI_MODEL: "m" }, undefined, uploads);
    expect(await loaded.readData("proveedores.csv")).toBe("uploaded suppliers");
    expect(await loaded.readData("cotizacion_proveedor_D.txt")).toBe("uploaded quote");
    expect(await loaded.readData("solicitud_compra.csv")).toContain("SOL-001");
    const files = await loaded.listData();
    expect(files).toContain("cotizacion_proveedor_D.txt");
    expect(files.filter((f) => f === "proveedores.csv")).toHaveLength(1);
  });
});
