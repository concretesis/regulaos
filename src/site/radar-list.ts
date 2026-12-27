import { cnaeLabel, segmentOf } from "../collect/radar-cnaes.ts";
import type { RadarEntry } from "../collect/radar.ts";
import { formatDate } from "./format.ts";
import { formatCnpj, formatSize, notFoundLabel, type RadarView } from "./radar.ts";
import { isStrongSignal } from "./signal.ts";

/**
 * The list sent by e-mail to whoever asks for it (docs/lista-do-radar.md): the main list of the
 * radar as a CSV for Excel in Portuguese (semicolons, decimal comma, BOM). Same fields as the
 * company pages, and nothing more: no address, phone, e-mail or natural-person partner.
 */

export const RADAR_LIST_COLUMNS = [
  "Razão social",
  "CNPJ",
  "CNAE principal",
  "Atividade",
  "Segmento",
  "Aberta em",
  "Município",
  "UF",
  "Capital social (R$)",
  "Porte",
  "Natureza jurídica",
  "Sócios pessoa jurídica",
  "Sócios pessoa física (número)",
  "Sinal",
  "Situação no BCB",
  "Base da Receita",
  "Coleta do BCB",
] as const;

export interface RadarListOptions {
  /** "AAAA-MM", or "all" for the whole 24-month window. Default: the base month. */
  month?: string;
  /** Segment slugs (radar-cnaes.ts). Default: all. */
  segments?: readonly string[];
  /** States, "SP", "RJ", "EX"... Default: all. */
  ufs?: readonly string[];
}

export function selectRadarList(view: RadarView, options: RadarListOptions = {}): RadarEntry[] {
  const month = options.month ?? view.currentMonth;
  const segments = options.segments?.length ? new Set(options.segments) : null;
  const ufs = options.ufs?.length ? new Set(options.ufs.map((u) => u.toUpperCase())) : null;
  return view.mainList.filter(
    (c) =>
      (month === "all" || c.opened?.startsWith(month)) &&
      (!segments || segments.has(segmentOf(c.cnae)?.slug ?? "")) &&
      (!ufs || ufs.has(c.uf ?? "")),
  );
}

function cell(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export function radarListCsv(view: RadarView, options: RadarListOptions = {}): string {
  const { radar } = view;
  const bcbLabel = view.bcbDay ? notFoundLabel(view.bcbDay) : "";
  const lines = selectRadarList(view, options).map((c) =>
    [
      c.name,
      formatCnpj(c.cnpj),
      cnaeLabel(c.cnae),
      radar.cnaeNames[c.cnae] ?? "",
      segmentOf(c.cnae)?.name ?? "",
      c.opened ? formatDate(c.opened) : "",
      c.city ? (radar.cityNames[c.city] ?? "") : "",
      c.uf ?? "",
      c.capital === null ? "" : c.capital.toFixed(2).replace(".", ","),
      formatSize(c.size),
      radar.natureNames[c.nature] ?? c.nature,
      c.partners.companies.map((p) => `${p.name} (${formatCnpj(p.cnpj)})`).join(", "),
      String(c.partners.people),
      isStrongSignal(c) ? "forte" : "fraco",
      bcbLabel,
      formatDate(view.baseDay),
      view.bcbDay ? formatDate(view.bcbDay) : "",
    ]
      .map(cell)
      .join(";"),
  );
  return `\uFEFF${[RADAR_LIST_COLUMNS.join(";"), ...lines].join("\r\n")}\r\n`;
}
