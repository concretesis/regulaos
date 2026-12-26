import { describe, expect, it } from "vitest";
import type { ArchivedNorm } from "../src/collect/snapshot.ts";
import { normTimeline } from "../src/site/timeline.ts";

function norm(overrides: Partial<ArchivedNorm>): ArchivedNorm {
  return {
    id: "resolucao-bcb-15",
    source: "BCB",
    type: "Resolução BCB",
    number: 15,
    date: "2026-10-01",
    summary: "Consolida critérios contábeis.",
    status: "not_revoked",
    url: "https://example.test/15",
    updatedAt: "2026-12-24",
    checkedAt: "2026-12-24T20:46:00.000Z",
    ...overrides,
  };
}

describe("normTimeline", () => {
  const base = norm({});
  const amends = norm({ id: "resolucao-bcb-640", number: 640, date: "2026-12-23", summary: "Altera a Resolução BCB nº 15." });
  const cites = norm({ id: "resolucao-bcb-700", number: 700, date: "2026-11-10", summary: "Dispõe sobre o tema da Resolução BCB nº 15." });
  const other = norm({ id: "resolucao-bcb-701", number: 701, date: "2026-11-11", summary: "Outro assunto." });

  it("lists only steps the data has, oldest first, ending at the status check", () => {
    const steps = normTimeline(base, [base, amends, cites, other]);
    expect(steps.map((s) => [s.kind, s.date])).toEqual([
      ["date", "2026-10-01"],
      ["cited", "2026-11-10"],
      ["amended", "2026-12-23"],
      ["checked", "2026-12-24"],
    ]);
    expect(steps[2]?.norm?.id).toBe("resolucao-bcb-640");
  });

  it("never invents an in-force date or a deadline", () => {
    const steps = normTimeline(base, [base]);
    expect(steps.map((s) => s.kind)).toEqual(["date", "checked"]);
  });
});
