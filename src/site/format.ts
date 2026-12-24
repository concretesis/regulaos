import type { Norm, NormStatus } from "../collect/types.ts";

const TIME_ZONE = "America/Sao_Paulo";
const numberFormat = new Intl.NumberFormat("pt-BR");

/** YYYY-MM-DD (already a São Paulo calendar day) to DD/MM/YYYY. */
export function formatDate(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}

/** ISO timestamp to "DD/MM/YYYY às HH:MM" in São Paulo time. */
export function formatCollectedAt(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} às ${parts.hour}:${parts.minute}`;
}

export function formatCount(n: number): string {
  return numberFormat.format(n);
}

export function normTitle(norm: Pick<Norm, "type" | "number">): string {
  return `${norm.type} ${formatCount(norm.number)}`;
}

export type Tone = "neutral" | "danger" | "inactive" | "info";

/** Only the source can say a norm is in force; none of these labels claims it. */
export function statusLabel(status: NormStatus): { label: string; tone: Tone } {
  switch (status) {
    case "not_revoked":
      return { label: "Sem revogação registrada", tone: "neutral" };
    case "revoked":
      return { label: "Revogada", tone: "danger" };
    case "cancelled":
      return { label: "Cancelada", tone: "inactive" };
    case "unknown":
      return { label: "Situação: consulte o texto oficial", tone: "info" };
  }
}

/** Shortens text to at most `max` characters plus an ellipsis, cutting between words. */
export function excerpt(text: string, max: number): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false };
  const cut = text.slice(0, max + 1).lastIndexOf(" ");
  const head = text.slice(0, cut > 0 ? cut : max).replace(/[\s,;:.–-]+$/u, "");
  return { text: `${head}…`, truncated: true };
}

export interface CollectionStatus {
  ok: boolean;
  lastAttemptAt: string;
  lastSuccessAt: string | null;
  error: string | null;
}

/** A warning to show next to a source whose last collection failed; null when it worked. */
export function sourceNotice(status: CollectionStatus): string | null {
  if (status.ok) return null;
  const failed = `A coleta de ${formatCollectedAt(status.lastAttemptAt)} falhou${status.error ? ` (${status.error})` : ""}.`;
  return status.lastSuccessAt
    ? `${failed} Os dados abaixo são da coleta de ${formatCollectedAt(status.lastSuccessAt)}.`
    : `${failed} Ainda não há dados desta fonte.`;
}

/** Rough geographic grid of Brazil: one cell per state, [row, column]. */
const STATE_GRID: Record<string, [number, number]> = {
  RR: [0, 1], AP: [0, 3],
  AM: [1, 1], PA: [1, 2], MA: [1, 3], CE: [1, 4], RN: [1, 5],
  AC: [2, 0], RO: [2, 1], TO: [2, 2], PI: [2, 3], PE: [2, 4], PB: [2, 5],
  MT: [3, 1], GO: [3, 2], BA: [3, 3], SE: [3, 4], AL: [3, 5],
  MS: [4, 1], DF: [4, 2], MG: [4, 3], ES: [4, 4],
  PR: [5, 1], SP: [5, 2], RJ: [5, 3],
  SC: [6, 1],
  RS: [7, 1],
};

export interface StateTile {
  uf: string;
  count: number;
  row: number;
  col: number;
}

export function stateTiles(byState: { uf: string | null; count: number }[]): StateTile[] {
  const counts = new Map(byState.map((s) => [s.uf, s.count]));
  return Object.entries(STATE_GRID).map(([uf, [row, col]]) => ({ uf, count: counts.get(uf) ?? 0, row, col }));
}

/** 0 for no institutions, then 1–4 on a log scale up to the largest state. */
export function tileLevel(count: number, max: number): number {
  if (count <= 0) return 0;
  if (max <= 1) return 4;
  return Math.min(4, 1 + Math.floor((3 * Math.log(count)) / Math.log(max)));
}
