import { toSaoPauloDate } from "../collect/dates.ts";
import type { SiteData } from "./data.ts";
import type { MainPage, SitemapEntry } from "./discovery.ts";
import { formatCount, formatMonth, normDescription, normPath, officialTitle } from "./format.ts";
import { GLOSSARY_UPDATED } from "./glossary.ts";
import { bodyListings, lastChange, monthListings } from "./listings.ts";
import { companyPath, formatCompetence as monthLabel, radarView } from "./radar.ts";
import { themeInText, themesWithNorms } from "./themes.ts";

export interface SitePage extends MainPage, SitemapEntry {
  /** Listed in llms.txt; norm and month pages are reached from these. */
  main: boolean;
}

/** Every indexable page of the site, for the sitemap and llms.txt. */
export function sitePages({ norms, institutions, radar }: SiteData): SitePage[] {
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
    ...radarPages({ norms, institutions, radar }),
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

/** Radar pages, once a Receita base exists. Company pages change when the base or the BCB list does. */
function radarPages({ institutions, radar }: SiteData): SitePage[] {
  const view = radarView({ radar, institutions });
  if (!view) return [];
  const later = (...days: (string | null | undefined)[]) => days.filter((d): d is string => !!d).sort().at(-1)!;
  const bcbDay = view.bcbDay ?? view.baseDay;
  const companyDay = (root: string) => later(view.baseDay, view.bcbByRoot.get(root)?.firstSeen);
  return [
    {
      path: "/radar/",
      title: "Radar de empresas financeiras novas",
      description: `As últimas empresas abertas em ${monthLabel(view.listMonth)} com CNAE de instituição autorizada pelo BCB e sem autorização encontrada na lista do BCB, e os números de ${monthLabel(view.currentMonth)}.`,
      lastmod: later(view.baseDay, bcbDay),
      main: true,
    },
    {
      path: "/radar/novas-no-bcb/",
      title: "CNPJs que entraram na lista do BCB",
      description: "CNPJs que passaram a constar na lista de instituições em funcionamento do Banco Central, com o dia da coleta.",
      lastmod: later(view.baseDay, view.newInBcb[0]?.institution.firstSeen, view.firstListedAt),
      main: true,
    },
    {
      path: "/radar/arquivo/",
      title: "Arquivo do radar",
      description: "Quantas empresas ativas há em cada segmento do radar e a lista de CNAEs usada no cruzamento com o BCB.",
      lastmod: view.baseDay,
      main: true,
    },
    ...view.bySegment
      .filter((s) => s.companies.length > 0)
      .map(({ segment, companies }) => ({
        path: `/radar/segmentos/${segment.slug}/`,
        title: `Radar: ${segment.name}`,
        description: `Quantas empresas ativas há com CNAE de ${segment.name.toLowerCase()} (${formatCount(companies.length)}) e quantas estão na lista do BCB.`,
        lastmod: later(view.baseDay, bcbDay),
        main: true,
      })),
    ...view.pages.map((company) => ({
      path: companyPath(company),
      title: company.name,
      description: `CNPJ, CNAE, abertura e situação na lista do BCB de ${company.name}.`,
      lastmod: companyDay(company.root),
      main: false,
    })),
  ];
}
