import { toSaoPauloDate } from "../collect/dates.ts";
import type { InstitutionsSnapshot, ListedInstitution } from "../collect/institutions.ts";
import { MAIN_LIST_MONTHS, RADAR_SEGMENTS, segmentOf, type RadarSegment } from "../collect/radar-cnaes.ts";
import type { RadarEntry, RadarSnapshot } from "../collect/radar.ts";
import { formatDate } from "./format.ts";

/**
 * What the radar pages show, computed at build time from the Receita base (monthly) and the
 * BCB list (daily). A company with no BCB match is "sem autorização encontrada na coleta de
 * [data]": never "não autorizada", never "precisa de autorização".
 */

export interface RadarView {
  radar: RadarSnapshot;
  /** Publication day of the Receita base in use. */
  baseDay: string;
  /** Oldest opening day of the main list: 24 months before the base. */
  cutoff: string;
  /** Day of the BCB list used for matching; null when there is no list yet. */
  bcbDay: string | null;
  bcbByRoot: Map<string, ListedInstitution>;
  firstListedAt: string | null;
  mainList: RadarEntry[];
  newInBcb: { institution: ListedInstitution; company: RadarEntry | null }[];
  pages: RadarEntry[];
  bySegment: { segment: RadarSegment; companies: RadarEntry[] }[];
}

export type BcbStatus =
  | { kind: "listed"; type: string; firstSeen: string; baseline: boolean }
  | { kind: "not-found"; label: string }
  | { kind: "unknown" };

function monthsBefore(day: string, months: number): string {
  const [year = "0", month = "1", date = "1"] = day.split("-");
  const total = Number(year) * 12 + Number(month) - 1 - months;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}-${date}`;
}

const newestFirst = (a: RadarEntry, b: RadarEntry) =>
  (b.opened ?? "").localeCompare(a.opened ?? "") || a.name.localeCompare(b.name, "pt-BR");

export function notFoundLabel(day: string): string {
  return `sem autorização encontrada na coleta de ${formatDate(day)}`;
}

export function radarView({ radar, institutions }: { radar: RadarSnapshot | null; institutions: InstitutionsSnapshot }): RadarView | null {
  if (!radar?.competence) return null;
  const baseDay = radar.filesUpdatedAt ?? `${radar.competence}-01`;
  const cutoff = monthsBefore(baseDay, MAIN_LIST_MONTHS);
  const list = institutions.institutions;
  const listDay = institutions.source.lastSuccessAt;
  const bcbDay = list && listDay ? toSaoPauloDate(listDay) : null;
  const bcbByRoot = new Map(list?.map((i) => [i.cnpj, i]));
  const byRoot = new Map(radar.companies.map((c) => [c.root, c]));
  const main = radar.companies.filter((c) => c.group === "main");
  const firstListedAt = institutions.firstListedAt;

  const newInBcb = (list ?? [])
    .filter((i) => firstListedAt !== null && i.firstSeen > firstListedAt)
    .sort((a, b) => b.firstSeen.localeCompare(a.firstSeen) || a.cnpj.localeCompare(b.cnpj))
    .map((institution) => ({ institution, company: byRoot.get(institution.cnpj) ?? null }));
  const ambiguousEvents = newInBcb.flatMap((n) => (n.company?.group === "ambiguous" ? [n.company] : []));

  return {
    radar,
    baseDay,
    cutoff,
    bcbDay,
    bcbByRoot,
    firstListedAt,
    mainList: bcbDay ? main.filter((c) => (c.opened ?? "") >= cutoff && !bcbByRoot.has(c.root)).sort(newestFirst) : [],
    newInBcb,
    pages: [...main, ...ambiguousEvents],
    bySegment: RADAR_SEGMENTS.map((segment) => ({
      segment,
      companies: main.filter((c) => segmentOf(c.cnae)?.slug === segment.slug).sort(newestFirst),
    })),
  };
}

/**
 * Main list by opening month, from the cutoff month to the base month (or a later opening month,
 * if the base has one), with empty months kept so the bars line up with the calendar.
 */
export function openingsByMonth(view: RadarView): { month: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const c of view.mainList) {
    const month = (c.opened ?? "").slice(0, 7);
    if (month) counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  const end = [view.baseDay.slice(0, 7), ...counts.keys()].sort().at(-1) ?? view.baseDay.slice(0, 7);
  const months: { month: string; count: number }[] = [];
  for (let month = view.cutoff.slice(0, 7); month <= end; month = nextMonth(month)) {
    months.push({ month, count: counts.get(month) ?? 0 });
  }
  return months;
}

function nextMonth(month: string): string {
  const [year = 0, m = 1] = month.split("-").map(Number);
  return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;
}

export function bcbStatus(view: RadarView, company: RadarEntry): BcbStatus {
  if (!view.bcbDay) return { kind: "unknown" };
  const listed = view.bcbByRoot.get(company.root);
  if (!listed) return { kind: "not-found", label: notFoundLabel(view.bcbDay) };
  return { kind: "listed", type: listed.type, firstSeen: listed.firstSeen, baseline: listed.firstSeen === view.firstListedAt };
}

/** A company is "nova nesta coleta" only when it shows up after the first base ever read. */
export function isNewInBase(radar: RadarSnapshot, company: RadarEntry): boolean {
  return radar.competence !== radar.firstCompetence && company.firstSeen === radar.competence;
}

export function formatCnpj(cnpj: string): string {
  if (cnpj.length !== 14) return cnpj;
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`;
}

export function companyPath(company: Pick<RadarEntry, "cnpj">): string {
  return `/radar/empresas/${company.cnpj}/`;
}

export function companyTitle(company: Pick<RadarEntry, "name">): string {
  return `${company.name} — CNPJ, CNAE e autorização no BCB | RegulaOS`;
}

/** "2026-12" → "dezembro de 2026", for the competence of the Receita base. */
export function formatCompetence(competence: string): string {
  const [year, month] = competence.split("-");
  const name = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(Number(year), Number(month) - 1, 15)));
  return `${name} de ${year}`;
}

export function formatCapital(value: number | null): string {
  return value === null ? "não informado" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

const SIZES: Record<string, string> = {
  "01": "microempresa",
  "03": "empresa de pequeno porte",
  "05": "demais",
};

/** Porte as the Receita codes it; "00" and blanks are "não informado". */
export function formatSize(code: string): string {
  return SIZES[code] ?? "não informado";
}

/** City names come in capitals from the Receita: "SAO PAULO" → "São Paulo" is not attempted. */
export function cityLabel(radar: RadarSnapshot, company: RadarEntry): string {
  const city = company.city ? radar.cityNames[company.city] : undefined;
  return [city, company.uf].filter(Boolean).join(" / ") || "não informado";
}
