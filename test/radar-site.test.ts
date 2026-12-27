import { describe, expect, it } from "vitest";
import type { InstitutionsSnapshot } from "../src/collect/institutions.ts";
import type { RadarEntry, RadarSnapshot } from "../src/collect/radar.ts";
import {
  bcbStatus,
  companyPath,
  companyTitle,
  formatCnpj,
  isNewInBase,
  notFoundLabel,
  openingsByMonth,
  radarView,
} from "../src/site/radar.ts";

function entry(overrides: Partial<RadarEntry>): RadarEntry {
  return {
    cnpj: "11111111000191",
    root: "11111111",
    group: "main",
    name: "CONSORCIOS FICTICIOS LTDA",
    cnae: "6493000",
    secondary: [],
    opened: "2026-03-10",
    statusSince: "2026-03-10",
    uf: "SP",
    city: "7107",
    nature: "2062",
    capital: 1_500_000,
    size: "05",
    partners: { companies: [], people: 2, foreign: 0 },
    firstSeen: "2026-12",
    ...overrides,
  };
}

function radar(companies: RadarEntry[], overrides: Partial<RadarSnapshot> = {}): RadarSnapshot {
  return {
    schemaVersion: 1,
    generatedAt: "2026-12-27T10:00:00.000Z",
    source: { name: "Receita Federal (dados abertos do CNPJ)", ok: true, lastAttemptAt: "2026-12-27T10:00:00.000Z", lastSuccessAt: "2026-12-27T10:00:00.000Z", error: null },
    competence: "2026-12",
    filesUpdatedAt: "2026-12-13",
    firstCompetence: "2026-12",
    companies,
    cnaeNames: { "6493000": "Administração de consórcios para aquisição de bens e direitos" },
    natureNames: { "2062": "Sociedade Empresária Limitada" },
    cityNames: { "7107": "SAO PAULO" },
    ...overrides,
  };
}

function institutions(list: { cnpj: string; type: string; uf: string | null; firstSeen: string }[]): InstitutionsSnapshot {
  return {
    schemaVersion: 2,
    generatedAt: "2026-12-28T10:00:00.000Z",
    source: { name: "Banco Central do Brasil (Olinda, Instituições em funcionamento)", ok: true, lastAttemptAt: "2026-12-28T10:00:00.000Z", lastSuccessAt: "2026-12-28T10:00:00.000Z", error: null },
    panorama: null,
    firstListedAt: "2026-12-26",
    institutions: list,
  };
}

const recent = entry({});
const old = entry({ cnpj: "22222222000172", root: "22222222", opened: "2020-01-15", name: "ANTIGA FICTICIA SA" });
const authorized = entry({ cnpj: "33333333000153", root: "33333333", opened: "2025-06-01", name: "AUTORIZADA FICTICIA SA" });
const ambiguous = entry({ cnpj: "44444444000134", root: "44444444", group: "ambiguous", cnae: "6619399", name: "PAGAMENTOS FICTICIOS SA" });
const ambiguousQuiet = entry({ cnpj: "55555555000115", root: "55555555", group: "ambiguous", cnae: "6499999", name: "OUTRA FICTICIA SA" });
const edge = entry({ cnpj: "66666666000196", root: "66666666", opened: "2024-12-13", name: "LIMITE FICTICIO LTDA" });

const view = radarView({
  radar: radar([recent, old, authorized, ambiguous, ambiguousQuiet, edge]),
  institutions: institutions([
    { cnpj: "33333333", type: "Administradora de consórcio", uf: "SP", firstSeen: "2026-12-26" },
    { cnpj: "44444444", type: "Instituição de Pagamento", uf: "SP", firstSeen: "2027-01-05" },
    { cnpj: "99999999", type: "Sociedade de Crédito Direto", uf: "RJ", firstSeen: "2027-01-06" },
  ]),
})!;

describe("radarView", () => {
  it("puts in the main list only companies opened in the last 24 months with no authorization found", () => {
    expect(view.cutoff).toBe("2024-12-13");
    expect(view.mainList.map((c) => c.root)).toEqual(["11111111", "66666666"]);
  });

  it("uses exactly the approved label, with the day of the BCB collection", () => {
    expect(notFoundLabel("2026-12-28")).toBe("sem autorização encontrada na coleta de 28/12/2026");
    expect(bcbStatus(view, recent)).toEqual({ kind: "not-found", label: "sem autorização encontrada na coleta de 28/12/2026" });
    expect(bcbStatus(view, authorized)).toEqual({ kind: "listed", type: "Administradora de consórcio", firstSeen: "2026-12-26", baseline: true });
  });

  it("lists institutions that entered the BCB list after it started being kept, newest first", () => {
    expect(view.newInBcb.map((n) => [n.institution.cnpj, n.company?.root ?? null])).toEqual([
      ["99999999", null],
      ["44444444", "44444444"],
    ]);
  });

  it("gives a page only to companies in the public list and to those that entered the BCB list", () => {
    expect(view.pages.map((c) => c.root).sort()).toEqual(["44444444"]);
  });

  it("groups main companies by segment", () => {
    expect(view.bySegment.find((s) => s.segment.slug === "consorcios")?.companies).toHaveLength(4);
  });

  it("has no view without a base, and no BCB status without the BCB list", () => {
    expect(radarView({ radar: null, institutions: institutions([]) })).toBeNull();
    const blind = radarView({ radar: radar([recent]), institutions: { ...institutions([]), institutions: null } })!;
    expect(blind.mainList).toEqual([]);
    expect(bcbStatus(blind, recent)).toEqual({ kind: "unknown" });
  });
});

describe("public list and current month", () => {
  const november = Array.from({ length: 35 }, (_, i) =>
    entry({
      cnpj: `7${String(i).padStart(7, "0")}000100`,
      root: `7${String(i).padStart(7, "0")}`,
      opened: `2026-11-${String((i % 28) + 1).padStart(2, "0")}`,
      name: `NOVEMBRO ${String(i).padStart(2, "0")} FICTICIA LTDA`,
    }),
  );
  const december = [
    entry({ cnpj: "81111111000100", root: "81111111", opened: "2026-12-02", uf: "RJ", name: "DEZEMBRO A FICTICIA LTDA" }),
    entry({ cnpj: "82222222000100", root: "82222222", opened: "2026-12-10", uf: "SP", cnae: "6421200", name: "DEZEMBRO B FICTICIA SA" }),
    entry({ cnpj: "83333333000100", root: "83333333", opened: "2026-12-11", uf: "SP", name: "DEZEMBRO C FICTICIA LTDA" }),
  ];
  const listedNovember = entry({ cnpj: "84444444000100", root: "84444444", opened: "2026-11-30", name: "NOVEMBRO AUTORIZADA SA" });
  const months = radarView({
    radar: radar([...november, ...december, listedNovember, recent]),
    institutions: institutions([{ cnpj: "84444444", type: "Administradora de consórcio", uf: "SP", firstSeen: "2026-12-26" }]),
  })!;

  it("shows the 30 latest openings of the month before the base, with no authorization found", () => {
    expect(months.listMonth).toBe("2026-11");
    expect(months.publicList).toHaveLength(30);
    expect(months.publicList.every((c) => c.opened?.startsWith("2026-11"))).toBe(true);
    expect(months.publicList.some((c) => c.root === "84444444")).toBe(false);
    expect(months.publicList[0]?.opened).toBe("2026-11-28");
    expect(months.listMonthTotal).toBe(35);
  });

  it("gives only numbers for the base month: total, by segment and by state", () => {
    expect(months.currentMonth).toBe("2026-12");
    expect(months.current.total).toBe(3);
    expect(months.current.byUf).toEqual([
      { uf: "SP", count: 2 },
      { uf: "RJ", count: 1 },
    ]);
    expect(months.current.bySegment.map((s) => [s.segment.slug, s.count])).toEqual([
      ["consorcios", 2],
      ["bancos", 1],
    ]);
  });

  it("gives a page to the public list only, never to base-month companies", () => {
    const roots = new Set(months.pages.map((c) => c.root));
    expect(roots.size).toBe(30);
    expect(december.some((c) => roots.has(c.root))).toBe(false);
  });
});

describe("openingsByMonth", () => {
  it("counts the main list by opening month, from the cutoff month to the base month, with empty months", () => {
    const months = openingsByMonth(view);
    expect(months).toHaveLength(25);
    expect(months[0]).toEqual({ month: "2024-12", count: 1 });
    expect(months.at(-1)).toEqual({ month: "2026-12", count: 0 });
    expect(months.find((m) => m.month === "2026-03")?.count).toBe(1);
    expect(months.reduce((sum, m) => sum + m.count, 0)).toBe(view.mainList.length);
  });
});

describe("isNewInBase", () => {
  it("calls a company new only when it shows up after the first base", () => {
    expect(isNewInBase(radar([]), recent)).toBe(false);
    const later = radar([], { competence: "2027-01", firstCompetence: "2026-12" });
    expect(isNewInBase(later, entry({ firstSeen: "2027-01" }))).toBe(true);
    expect(isNewInBase(later, entry({ firstSeen: "2026-12" }))).toBe(false);
  });
});

describe("company formatting", () => {
  it("formats CNPJs, numeric or alphanumeric, and builds path and title", () => {
    expect(formatCnpj("11111111000191")).toBe("11.111.111/0001-91");
    expect(formatCnpj("12ABC345000188")).toBe("12.ABC.345/0001-88");
    expect(companyPath(recent)).toBe("/radar/empresas/11111111000191/");
    expect(companyTitle(recent)).toBe("CONSORCIOS FICTICIOS LTDA — CNPJ, CNAE e autorização no BCB | RegulaOS");
  });
});
