import { z } from "zod";
import { toSaoPauloDate } from "./dates.ts";
import { htmlToText } from "./text.ts";
import type { Fetcher, Norm, NormSource, NormStatus } from "./types.ts";

/** Types shown on the portal. Communications (Comunicado) stay out: some carry personal data. */
export const BCB_TYPES: readonly { type: string; source: NormSource }[] = [
  { type: "Resolução CMN", source: "CMN" },
  { type: "Resolução BCB", source: "BCB" },
  { type: "Instrução Normativa BCB", source: "BCB" },
];

const SEARCH_URL = "https://www.bcb.gov.br/api/search/app/normativos/buscanormativos";
const OFFICIAL_URL = "https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo";

const flag = z.enum(["0", "1"]);

const searchSchema = z.object({
  TotalRows: z.number().int().nonnegative(),
  Rows: z.array(
    z.object({
      TipodoNormativoOWSCHCS: z.string().min(1),
      NumeroOWSNMBR: z.string().regex(/^\d+(\.0+)?$/),
      AssuntoNormativoOWSMTXT: z.string().nullish(),
      RevogadoOWSBOOL: flag,
      CanceladoOWSBOOL: flag,
      data: z.string().min(1),
    }),
  ),
});

export function searchUrl(type: string, startRow: number, rowLimit: number): string {
  const params = new URLSearchParams({
    querytext: "ContentType:normativo AND contentSource:normativos",
    sortlist: "Data1OWSDATE:descending",
    rowlimit: String(rowLimit),
    startrow: String(startRow),
    refinementfilters: `TipodoNormativoOWSCHCS:equals("${type}")`,
  });
  return `${SEARCH_URL}?${params.toString().replaceAll("+", "%20")}`;
}

export function officialUrl(type: string, number: number): string {
  return `${OFFICIAL_URL}?tipo=${encodeURIComponent(type)}&numero=${number}`;
}

export function normId(type: string, number: number): string {
  const slug = type
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  return `${slug}-${number}`;
}

export function parseSearch(json: unknown): { total: number; norms: Norm[] } {
  const data = searchSchema.parse(json);
  const norms = data.Rows.map((row): Norm => {
    const type = row.TipodoNormativoOWSCHCS;
    const number = Number.parseInt(row.NumeroOWSNMBR, 10);
    const status: NormStatus =
      row.CanceladoOWSBOOL === "1"
        ? "cancelled"
        : row.RevogadoOWSBOOL === "1"
          ? "revoked"
          : "not_revoked";
    return {
      id: normId(type, number),
      source: BCB_TYPES.find((t) => t.type === type)?.source ?? "BCB",
      type,
      number,
      date: toSaoPauloDate(row.data),
      summary: htmlToText(row.AssuntoNormativoOWSMTXT ?? ""),
      status,
      url: officialUrl(type, number),
    };
  });
  return { total: data.TotalRows, norms };
}

/** Collects BCB and CMN norms dated on or after `since` (YYYY-MM-DD). */
export async function collectBcb(
  fetcher: Fetcher,
  since: string,
  { pageSize = 100 }: { pageSize?: number } = {},
): Promise<Norm[]> {
  const found = new Map<string, Norm>();
  for (const { type } of BCB_TYPES) {
    for (let start = 0; ; start += pageSize) {
      const { total, norms } = parseSearch(JSON.parse(await fetcher(searchUrl(type, start, pageSize))));
      for (const norm of norms) if (norm.date >= since) found.set(norm.id, norm);
      const last = norms.at(-1);
      if (!last || last.date < since || start + norms.length >= total) break;
    }
  }
  return [...found.values()];
}
