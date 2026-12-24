import { describe, expect, it } from "vitest";
import {
  excerpt,
  formatCollectedAt,
  formatCount,
  formatDate,
  normTitle,
  sourceNotice,
  stateTiles,
  statusLabel,
  tileLevel,
} from "../src/site/format.ts";
import type { NormStatus } from "../src/collect/types.ts";

describe("dates and numbers", () => {
  it("shows a calendar day as DD/MM/YYYY", () => {
    expect(formatDate("2026-12-23")).toBe("23/12/2026");
  });

  it("shows a collection time in São Paulo time", () => {
    expect(formatCollectedAt("2026-12-24T20:46:19.732Z")).toBe("24/12/2026 às 17:46");
    expect(formatCollectedAt("2026-12-25T02:30:00Z")).toBe("24/12/2026 às 23:30");
  });

  it("groups thousands the Brazilian way", () => {
    expect(formatCount(1716)).toBe("1.716");
    expect(formatCount(7)).toBe("7");
  });

  it("names a norm with its formatted number", () => {
    expect(normTitle({ type: "Resolução CMN", number: 5361 })).toBe("Resolução CMN 5.361");
    expect(normTitle({ type: "Resolução CVM", number: 254 })).toBe("Resolução CVM 254");
  });
});

describe("statusLabel", () => {
  const all: NormStatus[] = ["revoked", "cancelled", "not_revoked", "unknown"];

  it("gives every status a label and a tone", () => {
    expect(statusLabel("not_revoked")).toEqual({ label: "Sem revogação registrada", tone: "neutral" });
    expect(statusLabel("revoked")).toEqual({ label: "Revogada", tone: "danger" });
    expect(statusLabel("cancelled")).toEqual({ label: "Cancelada", tone: "inactive" });
    expect(statusLabel("unknown")).toEqual({ label: "Situação: consulte o texto oficial", tone: "info" });
  });

  it("never calls a norm in force", () => {
    for (const status of all) expect(statusLabel(status).label.toLowerCase()).not.toContain("vigente");
  });
});

describe("excerpt", () => {
  it("keeps a short summary whole", () => {
    expect(excerpt("Dispõe sobre teste.", 240)).toEqual({ text: "Dispõe sobre teste.", truncated: false });
  });

  it("cuts a long summary at a word boundary and marks the cut", () => {
    const long = "Altera a Resolução CMN nº 4.842, de 30 de julho de 2020, que consolida critérios gerais.";
    const result = excerpt(long, 40);
    expect(result.truncated).toBe(true);
    expect(result.text).toBe("Altera a Resolução CMN nº 4.842, de 30…");
    expect(result.text.length).toBeLessThanOrEqual(41);
  });

  it("drops trailing punctuation before the ellipsis", () => {
    expect(excerpt("Um dois, três quatro cinco", 9).text).toBe("Um dois…");
  });
});

describe("sourceNotice", () => {
  const ok = {
    ok: true,
    lastAttemptAt: "2026-12-24T20:46:00Z",
    lastSuccessAt: "2026-12-24T20:46:00Z",
    error: null,
  };

  it("says nothing when the last collection worked", () => {
    expect(sourceNotice(ok)).toBeNull();
  });

  it("warns when the last collection failed and old data is shown", () => {
    expect(
      sourceNotice({ ok: false, lastAttemptAt: "2026-12-24T09:00:00Z", lastSuccessAt: "2026-12-23T09:00:00Z", error: "HTTP 500" }),
    ).toBe("A coleta de 24/12/2026 às 06:00 falhou (HTTP 500). Os dados abaixo são da coleta de 23/12/2026 às 06:00.");
  });

  it("warns when there is no data at all", () => {
    expect(
      sourceNotice({ ok: false, lastAttemptAt: "2026-12-24T09:00:00Z", lastSuccessAt: null, error: "HTTP 500" }),
    ).toBe("A coleta de 24/12/2026 às 06:00 falhou (HTTP 500). Ainda não há dados desta fonte.");
  });
});

describe("state tiles", () => {
  it("places all 27 states on distinct cells, with zero where there is no data", () => {
    const tiles = stateTiles([{ uf: "SP", count: 740 }, { uf: null, count: 2 }]);
    expect(tiles).toHaveLength(27);
    expect(new Set(tiles.map((t) => t.uf)).size).toBe(27);
    expect(new Set(tiles.map((t) => `${t.row},${t.col}`)).size).toBe(27);
    expect(tiles.find((t) => t.uf === "SP")?.count).toBe(740);
    expect(tiles.find((t) => t.uf === "AC")?.count).toBe(0);
  });

  it("puts the largest count on the strongest level and zero on none", () => {
    expect(tileLevel(0, 740)).toBe(0);
    expect(tileLevel(740, 740)).toBe(4);
    expect(tileLevel(1, 740)).toBe(1);
    const levels = [1, 5, 25, 90, 213, 740].map((n) => tileLevel(n, 740));
    expect([...levels].sort()).toEqual(levels);
  });
});
