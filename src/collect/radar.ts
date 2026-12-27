import { z } from "zod";
import { AMBIGUOUS_CODES, MAIN_CODES, isIndividualNature } from "./radar-cnaes.ts";
import { readCsvZip } from "./receita-read.ts";

/**
 * Radar of new companies: active head offices in the radar CNAEs, read from the Receita CNPJ
 * open data. Reads only what the pages show. Contact fields (address, phones, e-mail), trade
 * names and the names and CPFs of natural-person partners are never kept: people and foreign
 * partners are only counted.
 */

export interface RadarFiles {
  establishments: string[];
  companies: string[];
  partners: string[];
  cnaes: string;
  natures: string;
  cities: string;
}

const partnersSchema = z.object({
  companies: z.array(z.object({ name: z.string(), cnpj: z.string() })),
  people: z.number().int().nonnegative(),
  foreign: z.number().int().nonnegative(),
});

const companySchema = z.object({
  cnpj: z.string(),
  root: z.string(),
  group: z.enum(["main", "ambiguous"]),
  name: z.string(),
  cnae: z.string(),
  secondary: z.array(z.string()),
  opened: z.string().nullable(),
  statusSince: z.string().nullable(),
  uf: z.string().nullable(),
  city: z.string().nullable(),
  nature: z.string(),
  capital: z.number().nullable(),
  size: z.string(),
  partners: partnersSchema,
});

export type RadarCompany = z.infer<typeof companySchema>;

export interface RadarData {
  companies: RadarCompany[];
  cnaeNames: Record<string, string>;
  natureNames: Record<string, string>;
  cityNames: Record<string, string>;
}

// Field positions, from the Receita data dictionary (cnpj-metadados.pdf).
const E = { root: 0, order: 1, dv: 2, head: 3, status: 5, statusDate: 6, opened: 10, cnae: 11, secondary: 12, uf: 19, city: 20 };
const C = { root: 0, name: 1, nature: 2, capital: 4, size: 5 };
const P = { root: 0, kind: 1, name: 2, doc: 3 };

/** "20260310" → "2026-03-10"; empty or zero dates → null. */
function isoDate(value: string | undefined): string | null {
  return value && /^\d{8}$/.test(value) && value !== "00000000" ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}` : null;
}

/** "1.500.000,00" → 1500000; empty → null. */
function capitalOf(value: string | undefined): number | null {
  if (!value) return null;
  const number = Number(value.replaceAll(".", "").replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

function isActive(status: string | undefined): boolean {
  return status === "02" || status === "2";
}

function isFinancial(code: string): boolean {
  return /^6[456]/.test(code);
}

async function table(path: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for await (const row of readCsvZip(path)) if (row[0]) map.set(row[0], row[1] ?? "");
  return map;
}

function pick(map: Map<string, string>, codes: Iterable<string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const code of [...new Set(codes)].sort()) {
    const name = map.get(code);
    if (name !== undefined) out[code] = name;
  }
  return out;
}

export async function readRadar(files: RadarFiles): Promise<RadarData> {
  type Draft = Omit<RadarCompany, "name" | "nature" | "capital" | "size" | "partners">;
  const drafts = new Map<string, Draft>();
  for (const path of files.establishments) {
    for await (const row of readCsvZip(path)) {
      const cnae = row[E.cnae] ?? "";
      if (row[E.head] !== "1" || !isActive(row[E.status])) continue;
      const group = MAIN_CODES.has(cnae) ? "main" : AMBIGUOUS_CODES.has(cnae) ? "ambiguous" : null;
      if (!group) continue;
      const root = row[E.root] ?? "";
      drafts.set(root, {
        cnpj: `${root}${row[E.order] ?? ""}${row[E.dv] ?? ""}`,
        root,
        group,
        cnae,
        secondary: [...new Set((row[E.secondary] ?? "").split(",").filter((c) => c && isFinancial(c) && c !== cnae))].sort(),
        opened: isoDate(row[E.opened]),
        statusSince: isoDate(row[E.statusDate]),
        uf: row[E.uf] || null,
        city: row[E.city] || null,
      });
    }
  }

  const companies = new Map<string, RadarCompany>();
  for (const path of files.companies) {
    for await (const row of readCsvZip(path)) {
      const draft = drafts.get(row[C.root] ?? "");
      const nature = row[C.nature] ?? "";
      if (!draft || isIndividualNature(nature)) continue;
      companies.set(draft.root, {
        ...draft,
        name: row[C.name] ?? "",
        nature,
        capital: capitalOf(row[C.capital]),
        size: row[C.size] ?? "",
        partners: { companies: [], people: 0, foreign: 0 },
      });
    }
  }

  for (const path of files.partners) {
    for await (const row of readCsvZip(path)) {
      const found = companies.get(row[P.root] ?? "");
      if (!found) continue;
      // Kind 1 is a company: its name and CNPJ are company data. Kinds 2 (person) and 3
      // (foreign, often a person) are only counted; their name and document are not read.
      if (row[P.kind] === "1") found.partners.companies.push({ name: row[P.name] ?? "", cnpj: row[P.doc] ?? "" });
      else if (row[P.kind] === "2") found.partners.people++;
      else if (row[P.kind] === "3") found.partners.foreign++;
    }
  }

  const list = [...companies.values()].sort((a, b) => a.cnpj.localeCompare(b.cnpj));
  const [cnaes, natures, cities] = await Promise.all([table(files.cnaes), table(files.natures), table(files.cities)]);
  return {
    companies: list,
    cnaeNames: pick(cnaes, list.flatMap((c) => [c.cnae, ...c.secondary])),
    natureNames: pick(natures, list.map((c) => c.nature)),
    cityNames: pick(cities, list.flatMap((c) => (c.city ? [c.city] : []))),
  };
}

const snapshotSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string(),
  source: z.object({
    name: z.string(),
    ok: z.boolean(),
    lastAttemptAt: z.string(),
    lastSuccessAt: z.string().nullable(),
    error: z.string().nullable(),
  }),
  /** Month of the Receita base in use (YYYY-MM), and the date its files were published. */
  competence: z.string().nullable(),
  filesUpdatedAt: z.string().nullable(),
  /** First base ever read: companies already there are the baseline, not "new". */
  firstCompetence: z.string().nullable(),
  companies: z.array(companySchema.extend({ firstSeen: z.string() })),
  cnaeNames: z.record(z.string(), z.string()),
  natureNames: z.record(z.string(), z.string()),
  cityNames: z.record(z.string(), z.string()),
});

export type RadarSnapshot = z.infer<typeof snapshotSchema>;
export type RadarEntry = RadarSnapshot["companies"][number];

export const RADAR_SOURCE_NAME = "Receita Federal (dados abertos do CNPJ)";

export type RadarResult =
  | { ok: true; value: { competence: string; filesUpdatedAt: string | null; data: RadarData } }
  | { ok: false; error: string };

export function parsePreviousRadar(json: unknown): RadarSnapshot | null {
  const result = snapshotSchema.safeParse(json);
  return result.success ? result.data : null;
}

export function buildRadarSnapshot({
  now,
  result,
  previous,
}: {
  now: Date;
  result: RadarResult;
  previous: RadarSnapshot | null;
}): RadarSnapshot {
  const generatedAt = now.toISOString();
  const source = {
    name: RADAR_SOURCE_NAME,
    ok: result.ok,
    lastAttemptAt: generatedAt,
    lastSuccessAt: result.ok ? generatedAt : (previous?.source.lastSuccessAt ?? null),
    error: result.ok ? null : result.error,
  };
  if (!result.ok) {
    return {
      schemaVersion: 1,
      generatedAt,
      source,
      competence: previous?.competence ?? null,
      filesUpdatedAt: previous?.filesUpdatedAt ?? null,
      firstCompetence: previous?.firstCompetence ?? null,
      companies: previous?.companies ?? [],
      cnaeNames: previous?.cnaeNames ?? {},
      natureNames: previous?.natureNames ?? {},
      cityNames: previous?.cityNames ?? {},
    };
  }
  const { competence, filesUpdatedAt, data } = result.value;
  const seen = new Map(previous?.companies.map((c) => [c.cnpj, c.firstSeen]));
  return {
    schemaVersion: 1,
    generatedAt,
    source,
    competence,
    filesUpdatedAt,
    firstCompetence: previous?.firstCompetence ?? competence,
    companies: data.companies.map((c) => ({ ...c, firstSeen: seen.get(c.cnpj) ?? competence })),
    cnaeNames: data.cnaeNames,
    natureNames: data.natureNames,
    cityNames: data.cityNames,
  };
}
