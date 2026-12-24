import { z } from "zod";
import { subtractDays, toSaoPauloDate } from "./dates.ts";
import { HttpError, type Norm, type NormSource } from "./types.ts";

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

const snapshotSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string(),
  windowDays: z.number().int().positive(),
  since: z.string(),
  sources: z.array(sourceStatusSchema),
  norms: z.array(normSchema),
});

export type SourceStatus = z.infer<typeof sourceStatusSchema>;
export type NormsSnapshot = z.infer<typeof snapshotSchema>;

export function parsePreviousSnapshot(json: unknown): NormsSnapshot | null {
  const result = snapshotSchema.safeParse(json);
  return result.success ? result.data : null;
}

/** Runs one collector and turns a failure into a short, safe message. */
export async function attempt(collect: () => Promise<Norm[]>): Promise<SourceResult> {
  try {
    return { ok: true, norms: await collect() };
  } catch (error) {
    if (error instanceof HttpError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: "Resposta em formato inesperado" };
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: message.slice(0, 200) };
  }
}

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
  const since = subtractDays(toSaoPauloDate(now), windowDays);
  const sources: SourceStatus[] = [];
  const norms: Norm[] = [];

  for (const source of SOURCES) {
    const result = results[source.id];
    const belongs = (n: Norm) => (source.normSources as readonly NormSource[]).includes(n.source);
    // A source that worked replaces its old data entirely, so statuses are re-read every day.
    const kept = (result.ok ? result.norms : (previous?.norms ?? [])).filter(
      (n) => belongs(n) && n.date >= since,
    );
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
      count: kept.length,
    });
  }

  norms.sort(
    (a, b) =>
      b.date.localeCompare(a.date) || a.source.localeCompare(b.source) || b.number - a.number,
  );
  return { schemaVersion: 1, generatedAt, windowDays, since, sources, norms };
}
