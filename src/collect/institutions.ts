import { z } from "zod";
import type { Fetcher } from "./types.ts";

const BASE = "https://olinda.bcb.gov.br/olinda/servico/Instituicoes_em_funcionamento/versao/v1/odata";

const UFS = new Set([
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
]);

type OlindaRow = { SEGMENTO?: string | null; CLASSE?: string | null };

/** The four Olinda sets that together list institutions in operation (head offices). */
export const OLINDA_SETS = [
  { id: "SedesBancoComMultCE", typeOf: (r: OlindaRow) => r.SEGMENTO || "Segmento não informado" },
  { id: "SedesSociedades", typeOf: (r: OlindaRow) => r.SEGMENTO || "Segmento não informado" },
  {
    id: "SedesCooperativas",
    typeOf: (r: OlindaRow) => `Cooperativa de crédito (${r.CLASSE || "classe não informada"})`,
  },
  { id: "SedesConsorcios", typeOf: () => "Administradora de consórcio" },
] as const;

export type OlindaSet = (typeof OLINDA_SETS)[number];

/**
 * Only what the counts need. Zod drops every other field, so addresses, phones,
 * e-mails and sites never leave this module; names are not read at all.
 */
const rowSchema = z.object({
  CNPJ: z.string().min(1),
  UF: z.string().nullable().optional(),
  SEGMENTO: z.string().nullable().optional(),
  CLASSE: z.string().nullable().optional(),
});

const setSchema = z.object({ value: z.array(rowSchema) });

/** Kept in memory only, to remove repeated CNPJs; never written to disk. */
export interface Institution {
  cnpj: string;
  type: string;
  /** Two-letter state code, or null when the source has no valid one. */
  uf: string | null;
}

export interface Panorama {
  total: number;
  byType: { type: string; count: number }[];
  byState: { uf: string | null; count: number }[];
}

export function setUrl(id: string): string {
  return `${BASE}/${id}?$format=json&$top=100000`;
}

export function parseSet(json: unknown, set: OlindaSet): Institution[] {
  const { value } = setSchema.parse(json);
  if (value.length === 0) throw new Error(`Conjunto ${set.id} veio vazio`);
  return value.map((row) => ({
    cnpj: row.CNPJ,
    type: set.typeOf(row),
    uf: row.UF && UFS.has(row.UF) ? row.UF : null,
  }));
}

/** Reads all sets; any failure rejects the whole collection, so counts are never partial. */
export async function collectInstitutions(fetcher: Fetcher): Promise<Institution[]> {
  const byCnpj = new Map<string, Institution>();
  for (const set of OLINDA_SETS) {
    const rows = parseSet(JSON.parse(await fetcher(setUrl(set.id))), set);
    for (const row of rows) if (!byCnpj.has(row.cnpj)) byCnpj.set(row.cnpj, row);
  }
  return [...byCnpj.values()];
}

function tally<K>(keys: K[]): Map<K, number> {
  const counts = new Map<K, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

export function countInstitutions(list: Institution[]): Panorama {
  const byType = [...tally(list.map((i) => i.type))]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type, "pt-BR"));
  const byState = [...tally(list.map((i) => i.uf))]
    .map(([uf, count]) => ({ uf, count }))
    .sort(
      (a, b) =>
        Number(a.uf === null) - Number(b.uf === null) ||
        b.count - a.count ||
        (a.uf ?? "").localeCompare(b.uf ?? ""),
    );
  return { total: list.length, byType, byState };
}

const panoramaSchema = z.object({
  total: z.number().int().nonnegative(),
  byType: z.array(z.object({ type: z.string(), count: z.number().int().positive() })),
  byState: z.array(z.object({ uf: z.string().nullable(), count: z.number().int().positive() })),
});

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
  panorama: panoramaSchema.nullable(),
});

export type InstitutionsSnapshot = z.infer<typeof snapshotSchema>;

export type PanoramaResult = { ok: true; value: Panorama } | { ok: false; error: string };

export const SOURCE_NAME = "Banco Central do Brasil (Olinda, Instituições em funcionamento)";

export function parsePreviousInstitutions(json: unknown): InstitutionsSnapshot | null {
  const result = snapshotSchema.safeParse(json);
  return result.success ? result.data : null;
}

export function buildInstitutionsSnapshot({
  now,
  result,
  previous,
}: {
  now: Date;
  result: PanoramaResult;
  previous: InstitutionsSnapshot | null;
}): InstitutionsSnapshot {
  const generatedAt = now.toISOString();
  return {
    schemaVersion: 1,
    generatedAt,
    source: {
      name: SOURCE_NAME,
      ok: result.ok,
      lastAttemptAt: generatedAt,
      lastSuccessAt: result.ok ? generatedAt : (previous?.source.lastSuccessAt ?? null),
      error: result.ok ? null : result.error,
    },
    panorama: result.ok ? result.value : (previous?.panorama ?? null),
  };
}
