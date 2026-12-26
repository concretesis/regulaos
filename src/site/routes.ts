import { toSaoPauloDate } from "../collect/dates.ts";
import type { SiteData } from "./data.ts";
import type { MainPage, SitemapEntry } from "./discovery.ts";
import { formatCount, formatMonth, normDescription, normPath, officialTitle } from "./format.ts";
import { GLOSSARY_UPDATED } from "./glossary.ts";
import { bodyListings, lastChange, monthListings } from "./listings.ts";
import { themeInText, themesWithNorms } from "./themes.ts";

export interface SitePage extends MainPage, SitemapEntry {
  /** Listed in llms.txt; norm and month pages are reached from these. */
  main: boolean;
}

/** Every indexable page of the site, for the sitemap and llms.txt. */
export function sitePages({ norms }: SiteData): SitePage[] {
  const collected = toSaoPauloDate(norms.generatedAt);
  const all = norms.norms;
  const themes = themesWithNorms(all);
  const months = monthListings(all);
  return [
    {
      path: "/",
      title: "Início",
      description: `Normas do BCB, do CMN e da CVM dos últimos ${norms.windowDays} dias e a contagem das instituições em funcionamento.`,
      lastmod: collected,
      main: true,
    },
    ...bodyListings(norms).map(({ body, recent }) => ({
      path: `/${body.slug}/`,
      title: `Normas ${body.of} ${body.source}`,
      description: `Normas ${body.of} ${body.name} dos últimos ${norms.windowDays} dias.`,
      lastmod: lastChange(recent, collected),
      main: true,
    })),
    {
      path: "/temas/",
      title: "Temas",
      description: "Normas agrupadas por tema a partir de palavras da ementa oficial, com a regra de cada tema.",
      lastmod: lastChange(themes.flatMap((t) => t.norms), collected),
      main: true,
    },
    ...themes.map(({ theme, norms: list }) => ({
      path: `/temas/${theme.slug}/`,
      title: theme.name,
      description: `${formatCount(list.length)} normas sobre ${themeInText(theme)}.`,
      lastmod: lastChange(list, collected),
      main: true,
    })),
    {
      path: "/glossario/",
      title: "Glossário",
      description: "O que querem dizer os termos do site, como ementa, resolução e revogada, com a fonte oficial de cada definição.",
      lastmod: GLOSSARY_UPDATED,
      main: true,
    },
    {
      path: "/arquivo/",
      title: "Arquivo por mês",
      description: "Todas as normas já coletadas, por mês. Nenhuma página de norma sai do ar.",
      lastmod: lastChange(all, collected),
      main: true,
    },
    ...months.map(({ month, norms: list }) => ({
      path: `/arquivo/${month}/`,
      title: `Normas de ${formatMonth(month)}`,
      description: `${formatCount(list.length)} normas de ${formatMonth(month)}.`,
      lastmod: lastChange(list, collected),
      main: false,
    })),
    ...all.map((norm) => ({
      path: normPath(norm),
      title: officialTitle(norm),
      description: normDescription(norm),
      lastmod: norm.updatedAt,
      main: false,
    })),
  ];
}
