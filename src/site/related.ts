import { normId } from "../collect/bcb.ts";
import type { Norm } from "../collect/types.ts";
import { themesOf } from "./themes.ts";

const REFERENCE =
  /(Resolução CMN|Resolução BCB|Resolução CVM|Instrução Normativa BCB)\s+n[ºo°]\.?\s*(\d{1,3}(?:\.\d{3})*|\d+)\b/g;

/**
 * Ids of the norms a ementa cites in the simple form "Resolução BCB nº 15".
 * Lists such as "Resoluções BCB ns. 426 e 428" are not read.
 */
export function citedIds(summary: string): string[] {
  const ids = [...summary.matchAll(REFERENCE)].map((m) =>
    normId(m[1] ?? "", Number.parseInt((m[2] ?? "").replaceAll(".", ""), 10)),
  );
  return [...new Set(ids)];
}

export interface Related<T> {
  /** Norms of the archive that this ementa cites. */
  cites: T[];
  /** Norms of the archive whose ementa cites this one. */
  citedBy: T[];
  /** Other norms of the same body that share a theme, newest first. */
  sameTheme: T[];
}

export function relatedNorms<T extends Norm>(norm: T, archive: readonly T[], limit = 5): Related<T> {
  const byId = new Map(archive.map((n) => [n.id, n]));
  const cites = citedIds(norm.summary)
    .filter((id) => id !== norm.id)
    .flatMap((id) => byId.get(id) ?? []);
  const citedBy = archive.filter((n) => n.id !== norm.id && citedIds(n.summary).includes(norm.id));
  const themes = themesOf(norm);
  const taken = new Set([norm.id, ...cites.map((n) => n.id), ...citedBy.map((n) => n.id)]);
  const sameTheme = archive
    .filter((n) => !taken.has(n.id) && n.source === norm.source && themesOf(n).some((t) => themes.includes(t)))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
  return { cites, citedBy, sameTheme };
}
