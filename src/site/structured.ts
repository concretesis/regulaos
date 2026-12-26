import type { ArchivedNorm, NormsSnapshot } from "../collect/snapshot.ts";
import { bodyOf } from "./bodies.ts";
import type { TermGroup } from "./glossary.ts";
import { normPath, officialTitle } from "./format.ts";
import { absoluteUrl, SITE_NAME, SITE_URL } from "./site.ts";

// schema.org objects for JSON-LD. Only facts the collected data supports: no license,
// no legal force, no claim of being an official source.

const STUDIO = {
  "@type": "Organization",
  name: "Concretesis",
  url: "https://concretesis.dev",
} as const;

export function organizationLd() {
  return { "@context": "https://schema.org", ...STUDIO };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    inLanguage: "pt-BR",
    publisher: STUDIO,
  };
}

export function datasetLd(norms: NormsSnapshot) {
  const dates = norms.norms.map((n) => n.date).sort();
  const first = dates.at(0);
  const last = dates.at(-1);
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Normas do BCB, do CMN e da CVM coletadas pelo RegulaOS",
    description:
      "Resoluções do CMN, Resoluções e Instruções Normativas do BCB e Resoluções da CVM, com número, data, ementa oficial, situação informada pela fonte e link para o texto oficial.",
    url: `${SITE_URL}/`,
    inLanguage: "pt-BR",
    isAccessibleForFree: true,
    creator: STUDIO,
    dateModified: norms.generatedAt,
    ...(first && last ? { temporalCoverage: `${first}/${last}` } : {}),
    isBasedOn: ["https://www.bcb.gov.br", "https://conteudo.cvm.gov.br/legislacao/resolucoes.html"],
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "application/json",
      contentUrl: absoluteUrl("/data/normas.json"),
    },
  };
}

/** schema.org Legislation for a norm page. Legal force is left out: the data does not establish it. */
export function normLd(norm: ArchivedNorm) {
  const body = bodyOf(norm.source);
  return {
    "@context": "https://schema.org",
    "@type": "Legislation",
    name: officialTitle(norm),
    legislationIdentifier: officialTitle(norm),
    legislationType: norm.type,
    legislationDate: norm.date,
    legislationJurisdiction: "BR",
    legislationPassedBy: { "@type": "GovernmentOrganization", name: body.name },
    inLanguage: "pt-BR",
    ...(norm.summary ? { abstract: norm.summary } : {}),
    url: absoluteUrl(normPath(norm)),
    isBasedOn: norm.url,
    dateModified: norm.updatedAt,
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function glossaryLd(groups: readonly TermGroup[]) {
  const url = absoluteUrl("/glossario/");
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": url,
    name: `Glossário do ${SITE_NAME}`,
    url,
    hasDefinedTerm: groups.flatMap((g) =>
      g.terms.map((t) => ({
        "@type": "DefinedTerm",
        "@id": `${url}#${t.slug}`,
        name: t.term,
        description: t.definition,
        url: `${url}#${t.slug}`,
        inDefinedTermSet: url,
        subjectOf: t.source.url,
      })),
    ),
  };
}
