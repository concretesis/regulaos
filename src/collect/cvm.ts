import { normId } from "./bcb.ts";
import { parseCvmDate } from "./dates.ts";
import { htmlToText } from "./text.ts";
import { HttpError, type Fetcher, type Norm } from "./types.ts";

const BASE = "https://conteudo.cvm.gov.br/legislacao";
export const LIST_URL = `${BASE}/resolucoes.html`;
const TYPE = "Resolução CVM";

export function pageUrl(number: number): string {
  return `${BASE}/resolucoes/resol${String(number).padStart(3, "0")}.html`;
}

/** Newest resolution number in the "Mais Recentes" block of the list page. */
export function parseLatestNumber(html: string): number {
  const start = html.lastIndexOf("contentMaisRecentes");
  const block = start >= 0 ? html.slice(start, html.indexOf("</ul>", start)) : "";
  if (!block.includes("Mais Recentes")) throw new Error("CVM list page: 'Mais Recentes' block not found");
  const numbers = [...block.matchAll(/resolucoes\/resol(\d+)\.html/g)].map((m) => Number(m[1]));
  if (numbers.length === 0) throw new Error("CVM list page: no resolutions in 'Mais Recentes'");
  return Math.max(...numbers);
}

export function parseResolutionPage(html: string, number: number): Norm {
  const title = /<h2>\s*Resolução CVM (\d+)(\s*\(Revogad[ao]\))?\s*<\/h2>/i.exec(html);
  if (!title || Number(title[1]) !== number) {
    throw new Error(`CVM page ${number}: title not found or for another number`);
  }

  const section = html.slice(html.indexOf("contentArticle"));
  const dateMatch = /<b>\s*([^<]+?)\s*<\/b>\s*<\/p>/.exec(section);
  if (html.indexOf("contentArticle") < 0 || !dateMatch) {
    throw new Error(`CVM page ${number}: date not found`);
  }

  const rest = section.slice(dateMatch.index + dateMatch[0].length);
  const ends = ["(Publicada", "(Retificada", "<hr", "contentVejaMais", "</section>"]
    .map((marker) => rest.indexOf(marker))
    .filter((index) => index >= 0);
  const summary = htmlToText(rest.slice(0, Math.min(rest.length, ...ends)));

  return {
    id: normId(TYPE, number),
    source: "CVM",
    type: TYPE,
    number,
    date: parseCvmDate(dateMatch[1] ?? ""),
    summary,
    // The CVM only marks revoked norms; its pages never state that a norm is in force.
    status: title[2] ? "revoked" : "unknown",
    url: pageUrl(number),
  };
}

/**
 * Collects CVM resolutions dated on or after `since`, walking numbers down from
 * the newest. Numbers are not strictly in date order, so it stops only after
 * several consecutive resolutions older than the window. `maxPages` is only a
 * safety cap; the archive adds about a hundred resolutions a year.
 */
export async function collectCvm(
  fetcher: Fetcher,
  since: string,
  { stopAfterOlder = 3, maxPages = 600 }: { stopAfterOlder?: number; maxPages?: number } = {},
): Promise<Norm[]> {
  const latest = parseLatestNumber(await fetcher(LIST_URL));
  const norms: Norm[] = [];
  let olderInARow = 0;

  for (let number = latest, pages = 0; number >= 1 && pages < maxPages; number--, pages++) {
    let html: string;
    try {
      html = await fetcher(pageUrl(number));
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) continue;
      throw error;
    }
    const norm = parseResolutionPage(html, number);
    if (norm.date >= since) {
      norms.push(norm);
      olderInARow = 0;
    } else if (++olderInARow >= stopAfterOlder) {
      break;
    }
  }
  return norms;
}
