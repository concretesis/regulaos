import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BCB_TYPES, collectBcb, parseSearch, searchUrl } from "../src/collect/bcb.ts";
import type { Fetcher } from "../src/collect/types.ts";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`fixtures/${name}`, import.meta.url), "utf8"));

describe("parseSearch", () => {
  it("maps BCB search rows to norms", () => {
    const { total, norms } = parseSearch(fixture("bcb-search-cmn.json"));
    expect(total).toBeGreaterThan(0);
    expect(norms).toHaveLength(3);
    expect(norms[0]).toEqual({
      id: "resolucao-cmn-5361",
      source: "CMN",
      type: "Resolução CMN",
      number: 5361,
      date: "2026-12-23",
      summary: expect.stringMatching(/^Altera a Resolução CMN nº 4\.842, de 30 de julho de 2020/),
      status: "not_revoked",
      url: "https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=Resolu%C3%A7%C3%A3o%20CMN&numero=5361",
    });
  });

  it("never reports a revoked norm as not revoked", () => {
    const { norms } = parseSearch(fixture("bcb-search-revoked.json"));
    expect(norms.map((n) => [n.id, n.status])).toEqual([
      ["resolucao-bcb-588", "revoked"],
      ["resolucao-bcb-430", "revoked"],
    ]);
  });

  it("marks cancelled norms, even when the revoked flag is off", () => {
    const { norms } = parseSearch(
      searchResponse([row({ CanceladoOWSBOOL: "1", RevogadoOWSBOOL: "0" })]),
    );
    expect(norms[0]?.status).toBe("cancelled");
  });

  it("keeps an empty summary when the source has none", () => {
    const { norms } = parseSearch(searchResponse([row({ AssuntoNormativoOWSMTXT: null })]));
    expect(norms[0]?.summary).toBe("");
  });

  it("rejects responses in an unexpected shape", () => {
    expect(() => parseSearch({ Rows: "nope" })).toThrow();
    expect(() => parseSearch(searchResponse([row({ NumeroOWSNMBR: "abc" })]))).toThrow();
  });
});

describe("searchUrl", () => {
  it("filters by type and sorts by date, newest first", () => {
    const url = new URL(searchUrl("Resolução CMN", 50, 25));
    expect(url.origin + url.pathname).toBe(
      "https://www.bcb.gov.br/api/search/app/normativos/buscanormativos",
    );
    expect(url.searchParams.get("refinementfilters")).toBe(
      'TipodoNormativoOWSCHCS:equals("Resolução CMN")',
    );
    expect(url.searchParams.get("sortlist")).toBe("Data1OWSDATE:descending");
    expect(url.searchParams.get("startrow")).toBe("50");
    expect(url.searchParams.get("rowlimit")).toBe("25");
  });
});

describe("collectBcb", () => {
  it("only asks for the chosen types, never for communications", () => {
    expect(BCB_TYPES.map((t) => t.type)).toEqual([
      "Resolução CMN",
      "Resolução BCB",
      "Instrução Normativa BCB",
    ]);
  });

  it("pages until it passes the start of the window and keeps only norms inside it", async () => {
    const pages: Record<string, unknown> = {
      "Resolução CMN|0": searchResponse(
        [
          row({ NumeroOWSNMBR: "10.0", data: "2026-12-20T15:00:00Z" }),
          row({ NumeroOWSNMBR: "9.0", data: "2026-11-01T15:00:00Z" }),
        ],
        5,
      ),
      "Resolução CMN|2": searchResponse(
        [
          row({ NumeroOWSNMBR: "8.0", data: "2026-10-01T15:00:00Z" }),
          row({ NumeroOWSNMBR: "7.0", data: "2026-08-01T15:00:00Z" }),
        ],
        5,
      ),
    };
    const requested: string[] = [];
    const fetcher: Fetcher = async (url) => {
      const u = new URL(url);
      const type = /equals\("(.+)"\)/.exec(u.searchParams.get("refinementfilters") ?? "")?.[1];
      const key = `${type}|${u.searchParams.get("startrow")}`;
      requested.push(key);
      return JSON.stringify(pages[key] ?? searchResponse([], 0));
    };

    const norms = await collectBcb(fetcher, "2026-09-25", { pageSize: 2 });

    expect(norms.map((n) => n.number)).toEqual([10, 9, 8]);
    expect(requested).toEqual([
      "Resolução CMN|0",
      "Resolução CMN|2",
      "Resolução BCB|0",
      "Instrução Normativa BCB|0",
    ]);
  });

  it("fails loudly when a request fails", async () => {
    const fetcher: Fetcher = async () => {
      throw new Error("HTTP 500");
    };
    await expect(collectBcb(fetcher, "2026-09-25")).rejects.toThrow("HTTP 500");
  });
});

function row(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    title: "Resolução CMN N° 1",
    TipodoNormativoOWSCHCS: "Resolução CMN",
    NumeroOWSNMBR: "1.0000000000",
    AssuntoNormativoOWSMTXT: "<div>Dispõe sobre teste.</div>",
    RevogadoOWSBOOL: "0",
    CanceladoOWSBOOL: "0",
    data: "2026-12-01T15:00:00Z",
    ...overrides,
  };
}

function searchResponse(rows: Record<string, unknown>[], total = rows.length): unknown {
  return { TotalRows: total, RowCount: rows.length, Rows: rows };
}
