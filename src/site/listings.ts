import { recentNorms, type ArchivedNorm, type NormsSnapshot, type SourceStatus } from "../collect/snapshot.ts";
import type { NormSource } from "../collect/types.ts";
import { BODIES, type Body } from "./bodies.ts";

/** Collection status that covers norms of the given bodies (BCB and CMN come from the BCB API). */
export function statusesFor(snapshot: NormsSnapshot, sources: readonly NormSource[]): SourceStatus[] {
  const ids = new Set(sources.map((s) => (s === "CVM" ? "cvm" : "bcb")));
  return snapshot.sources.filter((s) => ids.has(s.id));
}

export interface BodyListing {
  body: Body;
  /** Norms of the home page window. */
  recent: ArchivedNorm[];
  /** Every archived norm of the body. */
  total: number;
}

export function bodyListings(snapshot: NormsSnapshot): BodyListing[] {
  const recent = recentNorms(snapshot);
  return BODIES.map((body) => ({
    body,
    recent: recent.filter((n) => n.source === body.source),
    total: snapshot.norms.filter((n) => n.source === body.source).length,
  }));
}

export interface MonthListing {
  /** YYYY-MM */
  month: string;
  norms: ArchivedNorm[];
}

/** Archived norms grouped by the month of the norm's date, newest month first. */
export function monthListings(norms: readonly ArchivedNorm[]): MonthListing[] {
  const byMonth = new Map<string, ArchivedNorm[]>();
  for (const norm of norms) {
    const month = norm.date.slice(0, 7);
    byMonth.set(month, [...(byMonth.get(month) ?? []), norm]);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, list]) => ({ month, norms: list.sort((a, b) => b.date.localeCompare(a.date)) }));
}

/** Latest updatedAt of a list, for the sitemap; falls back to the collection day. */
export function lastChange(norms: readonly ArchivedNorm[], fallback: string): string {
  return norms.map((n) => n.updatedAt).sort().at(-1) ?? fallback;
}
