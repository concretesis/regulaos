import type { InstitutionsSnapshot } from "../../src/collect/institutions.ts";
import type { RadarEntry, RadarSnapshot } from "../../src/collect/radar.ts";

/** Fictitious radar data for the tests. */

export function entry(overrides: Partial<RadarEntry>): RadarEntry {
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

export function radar(companies: RadarEntry[], overrides: Partial<RadarSnapshot> = {}): RadarSnapshot {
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

export function institutions(list: { cnpj: string; type: string; uf: string | null; firstSeen: string }[]): InstitutionsSnapshot {
  return {
    schemaVersion: 2,
    generatedAt: "2026-12-28T10:00:00.000Z",
    source: { name: "Banco Central do Brasil (Olinda, Instituições em funcionamento)", ok: true, lastAttemptAt: "2026-12-28T10:00:00.000Z", lastSuccessAt: "2026-12-28T10:00:00.000Z", error: null },
    panorama: null,
    firstListedAt: "2026-12-26",
    institutions: list,
  };
}
