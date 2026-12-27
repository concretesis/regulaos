import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  buildInstitutionsSnapshot,
  collectInstitutions,
  countInstitutions,
  OLINDA_SETS,
  parsePreviousInstitutions,
  parseSet,
  setUrl,
  type Institution,
  type InstitutionsSnapshot,
} from "../src/collect/institutions.ts";
import { HttpError } from "../src/collect/types.ts";

const NOW = new Date("2026-12-24T12:00:00Z");

function fixture(setId: string): unknown {
  return JSON.parse(readFileSync(new URL(`fixtures/olinda-${setId}.json`, import.meta.url), "utf8"));
}

function set(id: string) {
  const found = OLINDA_SETS.find((s) => s.id === id);
  if (!found) throw new Error(`unknown set ${id}`);
  return found;
}

function fixtureFetcher(overrides: Record<string, unknown> = {}) {
  const calls: string[] = [];
  const fetcher = async (url: string) => {
    calls.push(url);
    const s = OLINDA_SETS.find((x) => setUrl(x.id) === url);
    if (!s) throw new Error(`unexpected url ${url}`);
    const body = overrides[s.id] ?? fixture(s.id);
    if (body instanceof Error) throw body;
    return JSON.stringify(body);
  };
  return { fetcher, calls };
}

describe("setUrl", () => {
  it("asks Olinda for the whole set as JSON", () => {
    expect(setUrl("SedesConsorcios")).toBe(
      "https://olinda.bcb.gov.br/olinda/servico/Instituicoes_em_funcionamento/versao/v1/odata/SedesConsorcios?$format=json&$top=100000",
    );
  });
});

describe("parseSet", () => {
  it("reads banks with their official segment", () => {
    const rows = parseSet(fixture("SedesBancoComMultCE"), set("SedesBancoComMultCE"));
    expect(rows.map((r) => [r.type, r.uf])).toEqual([
      ["Banco Múltiplo", "SP"],
      ["Banco Comercial", "SP"],
      ["Caixa Econômica Federal", "DF"],
    ]);
    expect(rows[0]?.cnpj).toMatch(/^\d{8}$/);
  });

  it("labels credit unions by class, including a missing class", () => {
    const rows = parseSet(fixture("SedesCooperativas"), set("SedesCooperativas"));
    expect(rows.map((r) => r.type)).toEqual([
      "Cooperativa de crédito (Singular)",
      "Cooperativa de crédito (Central)",
      "Cooperativa de crédito (classe não informada)",
      "Cooperativa de crédito (Confederação)",
      "Cooperativa de crédito (Confederação)",
    ]);
  });

  it("gives consortium administrators a fixed type", () => {
    const rows = parseSet(fixture("SedesConsorcios"), set("SedesConsorcios"));
    expect(rows.map((r) => r.type)).toEqual(["Administradora de consórcio", "Administradora de consórcio"]);
  });

  it("keeps only CNPJ, type and state", () => {
    const rows = parseSet(fixture("SedesSociedades"), set("SedesSociedades"));
    for (const row of rows) expect(Object.keys(row).sort()).toEqual(["cnpj", "type", "uf"]);
  });

  it("marks an unknown or missing state as not informed", () => {
    const body = {
      value: [
        { CNPJ: "00000001", SEGMENTO: "Banco Múltiplo", UF: "XX" },
        { CNPJ: "00000002", SEGMENTO: "Banco Múltiplo", UF: null },
        { CNPJ: "00000003", SEGMENTO: null, UF: "SP" },
      ],
    };
    expect(parseSet(body, set("SedesBancoComMultCE"))).toEqual([
      { cnpj: "00000001", type: "Banco Múltiplo", uf: null },
      { cnpj: "00000002", type: "Banco Múltiplo", uf: null },
      { cnpj: "00000003", type: "Segmento não informado", uf: "SP" },
    ]);
  });

  it("rejects an empty set instead of publishing a smaller count", () => {
    expect(() => parseSet({ value: [] }, set("SedesConsorcios"))).toThrow(/SedesConsorcios.*vazio/);
  });

  it("rejects a response in another format", () => {
    expect(() => parseSet({ error: "x" }, set("SedesConsorcios"))).toThrow(z.ZodError);
  });
});

describe("collectInstitutions", () => {
  it("reads every set and counts a repeated CNPJ once", async () => {
    const { fetcher, calls } = fixtureFetcher();
    const list = await collectInstitutions(fetcher);
    expect(calls).toEqual(OLINDA_SETS.map((s) => setUrl(s.id)));
    expect(list).toHaveLength(12); // 13 rows, one confederation listed twice
    expect(new Set(list.map((i) => i.cnpj)).size).toBe(12);
  });

  it("fails as a whole when one set fails, so counts are never partial", async () => {
    const { fetcher } = fixtureFetcher({ SedesCooperativas: new HttpError(500) });
    await expect(collectInstitutions(fetcher)).rejects.toThrow("HTTP 500");
  });
});

describe("countInstitutions", () => {
  it("counts by type and by state, largest first", async () => {
    const { fetcher } = fixtureFetcher();
    const panorama = countInstitutions(await collectInstitutions(fetcher));
    expect(panorama.total).toBe(12);
    expect(panorama.byType[0]).toEqual({ type: "Administradora de consórcio", count: 2 });
    expect(panorama.byType.find((t) => t.type === "Cooperativa de crédito (Confederação)")?.count).toBe(1);
    expect(panorama.byType.reduce((sum, t) => sum + t.count, 0)).toBe(12);
    expect(panorama.byState).toEqual([
      { uf: "SP", count: 4 },
      { uf: "RS", count: 2 },
      { uf: "SC", count: 2 },
      { uf: "DF", count: 1 },
      { uf: "MG", count: 1 },
      { uf: "PR", count: 1 },
      { uf: "RN", count: 1 },
    ]);
  });

  it("keeps not-informed states as their own line, listed last", () => {
    const list: Institution[] = [
      { cnpj: "1", type: "A", uf: null },
      { cnpj: "2", type: "A", uf: null },
      { cnpj: "3", type: "A", uf: "AC" },
    ];
    expect(countInstitutions(list).byState).toEqual([
      { uf: "AC", count: 1 },
      { uf: null, count: 2 },
    ]);
  });
});

describe("buildInstitutionsSnapshot", () => {
  const list: Institution[] = [{ cnpj: "11111111", type: "Banco Múltiplo", uf: "SP" }];
  const panorama = { total: 1, byType: [{ type: "Banco Múltiplo", count: 1 }], byState: [{ uf: "SP", count: 1 }] };

  function previous(): InstitutionsSnapshot {
    return buildInstitutionsSnapshot({
      now: new Date("2026-12-23T12:00:00Z"),
      result: { ok: true, value: list },
      previous: null,
    });
  }

  it("records a successful collection", () => {
    const snapshot = buildInstitutionsSnapshot({ now: NOW, result: { ok: true, value: list }, previous: null });
    expect(snapshot.source).toMatchObject({
      ok: true,
      lastAttemptAt: NOW.toISOString(),
      lastSuccessAt: NOW.toISOString(),
      error: null,
    });
    expect(snapshot.panorama).toEqual(panorama);
  });

  it("keeps the last good counts and their date when the source fails", () => {
    const snapshot = buildInstitutionsSnapshot({
      now: NOW,
      result: { ok: false, error: "HTTP 500" },
      previous: previous(),
    });
    expect(snapshot.source).toMatchObject({
      ok: false,
      lastAttemptAt: NOW.toISOString(),
      lastSuccessAt: "2026-12-23T12:00:00.000Z",
      error: "HTTP 500",
    });
    expect(snapshot.panorama).toEqual(panorama);
  });

  it("publishes no counts when the source fails and there is nothing to keep", () => {
    const snapshot = buildInstitutionsSnapshot({ now: NOW, result: { ok: false, error: "HTTP 500" }, previous: null });
    expect(snapshot.panorama).toBeNull();
    expect(snapshot.source.lastSuccessAt).toBeNull();
  });

  it("keeps CNPJ, type and state, never contact data or names", async () => {
    const withContacts = {
      value: [
        {
          CNPJ: "99999999",
          NOME_INSTITUICAO: "ADMINISTRADORA FICTICIA DE TESTE",
          ENDERECO: "RUA FICTICIA, 1",
          COMPLEMENTO: "SALA 0",
          BAIRRO: "BAIRRO FICTICIO",
          CEP: "00000000",
          MUNICIPIO: "CIDADE FICTICIA",
          UF: "SP",
          DDD: "00",
          TELEFONE: "00000000",
          E_MAIL: "contato@exemplo.invalid",
          SITIO_NA_INTERNET: "www.exemplo.invalid",
          MUNICIPIO_IBGE: "0000000",
        },
      ],
    };
    const { fetcher } = fixtureFetcher({ SedesConsorcios: withContacts });
    const snapshot = buildInstitutionsSnapshot({
      now: NOW,
      result: { ok: true, value: await collectInstitutions(fetcher) },
      previous: null,
    });
    const published = JSON.stringify(snapshot);
    expect(snapshot.institutions?.find((i) => i.cnpj === "99999999")).toMatchObject({ type: "Administradora de consórcio", uf: "SP" });
    for (const forbidden of [
      "FICTICIA",
      "FICTICIO",
      "exemplo.invalid",
      "00000000",
      "E_MAIL",
      "TELEFONE",
      "ENDERECO",
      "NOME_INSTITUICAO",
      "MUNICIPIO",
    ]) {
      expect(published).not.toContain(forbidden);
    }
  });
  it("dates the first list as the baseline and newcomers with the day they appear", () => {
    const first = previous();
    expect(first.firstListedAt).toBe("2026-12-23");
    expect(first.institutions).toEqual([{ cnpj: "11111111", type: "Banco Múltiplo", uf: "SP", firstSeen: "2026-12-23" }]);
    const next = buildInstitutionsSnapshot({
      now: NOW,
      result: { ok: true, value: [...list, { cnpj: "22222222", type: "Instituição de Pagamento", uf: null }] },
      previous: first,
    });
    expect(next.firstListedAt).toBe("2026-12-23");
    expect(next.institutions?.map((i) => [i.cnpj, i.firstSeen])).toEqual([
      ["11111111", "2026-12-23"],
      ["22222222", "2026-12-24"],
    ]);
  });

  it("keeps the last good list when the source fails", () => {
    const snapshot = buildInstitutionsSnapshot({ now: NOW, result: { ok: false, error: "HTTP 500" }, previous: previous() });
    expect(snapshot.institutions).toHaveLength(1);
    expect(snapshot.firstListedAt).toBe("2026-12-23");
  });

  it("reads the old format (version 1, counts only) and starts the list from there", () => {
    const old = { schemaVersion: 1, generatedAt: "2026-12-23T12:00:00.000Z", source: { name: "x", ok: true, lastAttemptAt: "a", lastSuccessAt: "a", error: null }, panorama };
    const parsed = parsePreviousInstitutions(old);
    expect(parsed).toMatchObject({ schemaVersion: 2, firstListedAt: null, institutions: null, panorama });
    const next = buildInstitutionsSnapshot({ now: NOW, result: { ok: true, value: list }, previous: parsed });
    expect(next.firstListedAt).toBe("2026-12-24");
  });
});

describe("parsePreviousInstitutions", () => {
  it("accepts a file written by the collector", () => {
    const snapshot = buildInstitutionsSnapshot({
      now: NOW,
      result: { ok: true, value: [] },
      previous: null,
    });
    expect(parsePreviousInstitutions(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
  });

  it("ignores a file in an unknown format", () => {
    expect(parsePreviousInstitutions({ schemaVersion: 2 })).toBeNull();
  });

});
