import { z } from "zod";
import { subtractDays, toSaoPauloDate } from "./dates.ts";
import { failureMessage, type Norm, type NormSource } from "./types.ts";

export const SOURCES = [
  { id: "bcb", name: "Banco Central do Brasil (normas do BCB e do CMN)", normSources: ["BCB", "CMN"] },
  { id: "cvm", name: "Comissão de Valores Mobiliários", normSources: ["CVM"] },
] as const satisfies readonly { id: string; name: string; normSources: readonly NormSource[] }[];

export type SourceId = (typeof SOURCES)[number]["id"];

export type SourceResult = { ok: true; norms: Norm[] } | { ok: false; error: string };

const normSchema = z.object({
  id: z.string(),
  source: z.enum(["BCB", "CMN", "CVM"]),
  type: z.string(),
  number: z.number().int(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  summary: z.string(),
  status: z.enum(["revoked", "cancelled", "not_revoked", "unknown"]),
  url: z.string().url(),
});

const sourceStatusSchema = z.object({
  id: z.enum(["bcb", "cvm"]),
  name: z.string(),
  ok: z.boolean(),
  lastAttemptAt: z.string(),
  lastSuccessAt: z.string().nullable(),
  error: z.string().nullable(),
  count: z.number().int().nonnegative(),
});

const archivedNormSchema = normSchema.extend({
  /** São Paulo day of the last change to any published field. */
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Time of the last successful source read that returned this norm. */
  checkedAt: z.string(),
});

const snapshotFields = {
  generatedAt: z.string(),
  windowDays: z.number().int().positive(),
  since: z.string(),
  sources: z.array(sourceStatusSchema),
};

const snapshotSchema = z.object({
  schemaVersion: z.literal(2),
  ...snapshotFields,
  norms: z.array(archivedNormSchema),
});

// Version 1 kept only the window and had no change or check dates.
const snapshotV1Schema = z.object({
  schemaVersion: z.literal(1),
  ...snapshotFields,
  norms: z.array(normSchema),
});

export type ArchivedNorm = z.infer<typeof archivedNormSchema>;
export type SourceStatus = z.infer<typeof sourceStatusSchema>;
export type NormsSnapshot = z.infer<typeof snapshotSchema>;

export function parsePreviousSnapshot(json: unknown): NormsSnapshot | null {
  const current = snapshotSchema.safeParse(json);
  if (current.success) return current.data;
  const v1 = snapshotV1Schema.safeParse(json);
  if (!v1.success) return null;
  const { norms, ...rest } = v1.data;
  const updatedAt = toSaoPauloDate(rest.generatedAt);
  return {
    ...rest,
    schemaVersion: 2,
    norms: norms.map((norm) => {
      const owner = SOURCES.find((s) => (s.normSources as readonly NormSource[]).includes(norm.source));
      const lastSuccess = rest.sources.find((s) => s.id === owner?.id)?.lastSuccessAt;
      return { ...norm, updatedAt, checkedAt: lastSuccess ?? rest.generatedAt };
    }),
  };
}

/** Norms of the home page window. The snapshot itself keeps every norm ever collected. */
export function recentNorms(snapshot: NormsSnapshot): ArchivedNorm[] {
  return snapshot.norms.filter((n) => n.date >= snapshot.since);
}

/**
 * First day a collector must cover: the start of the window or the oldest archived
 * norm of that source, whichever is earlier, so archived statuses are read again daily.
 */
export function archiveSince(previous: NormsSnapshot | null, sourceId: SourceId, windowSince: string): string {
  const source = SOURCES.find((s) => s.id === sourceId);
  const dates = (previous?.norms ?? [])
    .filter((n) => (source?.normSources as readonly NormSource[] | undefined)?.includes(n.source))
    .map((n) => n.date);
  return [windowSince, ...dates].sort()[0] ?? windowSince;
}

/** Runs one collector and turns a failure into a short, safe message. */
export async function attempt(collect: () => Promise<Norm[]>): Promise<SourceResult> {
  try {
    return { ok: true, norms: await collect() };
  } catch (error) {
    return { ok: false, error: failureMessage(error) };
  }
}

const PUBLISHED_FIELDS = ["source", "type", "number", "date", "summary", "status", "url"] as const;

export function buildSnapshot({
  now,
  windowDays,
  results,
  previous,
}: {
  now: Date;
  windowDays: number;
  results: Record<SourceId, SourceResult>;
  previous: NormsSnapshot | null;
}): NormsSnapshot {
  const generatedAt = now.toISOString();
  const today = toSaoPauloDate(now);
  const since = subtractDays(today, windowDays);
  const sources: SourceStatus[] = [];
  const norms: ArchivedNorm[] = [];

  for (const source of SOURCES) {
    const result = results[source.id];
    const belongs = (n: Norm) => (source.normSources as readonly NormSource[]).includes(n.source);
    const archived = new Map((previous?.norms ?? []).filter(belongs).map((n) => [n.id, n]));

    if (result.ok) {
      // Today's data wins for every norm the source returned, so statuses are re-read every day.
      // Archived norms the source did not return stay, with the date they were last checked.
      for (const fresh of result.norms.filter(belongs)) {
        const old = archived.get(fresh.id);
        const changed = !old || PUBLISHED_FIELDS.some((field) => old[field] !== fresh[field]);
        archived.set(fresh.id, { ...fresh, updatedAt: changed ? today : old.updatedAt, checkedAt: generatedAt });
      }
    }
    const kept = [...archived.values()];
    norms.push(...kept);
    sources.push({
      id: source.id,
      name: source.name,
      ok: result.ok,
      lastAttemptAt: generatedAt,
      lastSuccessAt: result.ok
        ? generatedAt
        : (previous?.sources.find((s) => s.id === source.id)?.lastSuccessAt ?? null),
      error: result.ok ? null : result.error,
      count: kept.filter((n) => n.date >= since).length,
    });
  }

  norms.sort(
    (a, b) =>
      b.date.localeCompare(a.date) || a.source.localeCompare(b.source) || b.number - a.number,
  );
  return { schemaVersion: 2, generatedAt, windowDays, since, sources, norms };
}
