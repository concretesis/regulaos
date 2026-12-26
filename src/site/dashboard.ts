import { subtractDays } from "../collect/dates.ts";
import type { Norm } from "../collect/types.ts";
import { activeSegments, segmentsOf, type Segment } from "./segments.ts";
import { themesWithNorms, type Theme } from "./themes.ts";

// Numbers for the home dashboard. Every one is counted from the collected data;
// criteria are recorded in docs/visual.md.

export interface Week {
  start: string;
  end: string;
  count: number;
  /** The week with most norms; on a tie, the latest. Never set when all weeks are empty. */
  peak: boolean;
}

/** 7-day weeks counted back from `until`, the first one clipped at `since`, oldest first. */
export function weeklyCounts(norms: readonly Pick<Norm, "date">[], since: string, until: string): Week[] {
  const weeks: Week[] = [];
  for (let end = until; end >= since; end = subtractDays(end, 7)) {
    const sixBefore = subtractDays(end, 6);
    const start = sixBefore < since ? since : sixBefore;
    weeks.unshift({ start, end, count: norms.filter((n) => n.date >= start && n.date <= end).length, peak: false });
  }
  const max = Math.max(0, ...weeks.map((w) => w.count));
  if (max > 0) {
    const peak = weeks.findLast((w) => w.count === max);
    if (peak) peak.peak = true;
  }
  return weeks;
}

/** Themes with a page and their archive count — the same number the theme page shows. */
export function themeBars<T extends Pick<Norm, "summary">>(archive: readonly T[]): { theme: Theme; count: number }[] {
  return themesWithNorms(archive)
    .map(({ theme, norms }) => ({ theme, count: norms.length }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Norm of the week: among norms dated in the 7 days up to `today`, the one whose ementa cites most
 * segments; newest on a tie. Null when none cites a segment — no forced pick.
 */
export function featuredNorm<T extends Norm>(norms: readonly T[], today: string): { norm: T; segments: Segment[] } | null {
  const since = subtractDays(today, 6);
  const candidates = norms
    .filter((n) => n.date >= since && n.date <= today)
    .map((norm) => ({ norm, segments: segmentsOf(norm) }))
    .filter((c) => c.segments.length > 0)
    .sort(
      (a, b) =>
        b.segments.length - a.segments.length || b.norm.date.localeCompare(a.norm.date) || b.norm.number - a.norm.number,
    );
  return candidates[0] ?? null;
}

export interface Headline {
  recent: number;
  /** The segment cited by most recent norms, if it is a filter; null when no segment reaches the minimum. */
  topSegment: { slug: string; name: string; count: number } | null;
}

export function headline(recent: readonly Norm[]): Headline {
  const top = activeSegments(recent)[0];
  return {
    recent: recent.length,
    topSegment: top ? { slug: top.segment.slug, name: top.segment.name, count: top.norms.length } : null,
  };
}
