import { toSaoPauloDate } from "../collect/dates.ts";
import type { ArchivedNorm } from "../collect/snapshot.ts";
import { relatedNorms } from "./related.ts";
import { normalizeText } from "./themes.ts";

/**
 * Steps of a norm's timeline, only from collected data: the norm's date, later norms whose
 * ementa amends or cites it, and the day its status was last checked. No in-force dates or
 * deadlines: the collection does not read them, and they are never estimated.
 */
export interface TimelineStep {
  kind: "date" | "amended" | "cited" | "checked";
  date: string;
  norm?: ArchivedNorm;
}

export function normTimeline(norm: ArchivedNorm, archive: readonly ArchivedNorm[]): TimelineStep[] {
  const later = relatedNorms(norm, archive, 0).citedBy.map(
    (n): TimelineStep => ({ kind: /^altera\b/.test(normalizeText(n.summary)) ? "amended" : "cited", date: n.date, norm: n }),
  );
  const steps: TimelineStep[] = [{ kind: "date", date: norm.date }, ...later];
  steps.sort((a, b) => a.date.localeCompare(b.date));
  steps.push({ kind: "checked", date: toSaoPauloDate(norm.checkedAt) });
  return steps;
}
