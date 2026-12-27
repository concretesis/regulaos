import { toSaoPauloDate } from "../collect/dates.ts";
import type { RadarSnapshot } from "../collect/radar.ts";
import type { NormsSnapshot } from "../collect/snapshot.ts";
import { formatCollectedAt, formatCount, formatDate } from "./format.ts";
import { formatCompetence } from "./radar.ts";
import { SCHEDULE_SHORT } from "./schedule.ts";
import { absoluteUrl } from "./site.ts";

/** AI crawlers named in robots.txt, so a blanket rule elsewhere cannot be read as a refusal. */
export const AI_CRAWLERS = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot"] as const;

export interface SitemapEntry {
  path: string;
  /** Calendar day (YYYY-MM-DD) of the last real change to the page's content. */
  lastmod: string;
}

export interface MainPage {
  path: string;
  title: string;
  description: string;
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function renderRobots(): string {
  const groups = ["*", ...AI_CRAWLERS].map((agent) => `User-agent: ${agent}\nAllow: /`);
  return `${groups.join("\n\n")}\n\nSitemap: ${absoluteUrl("/sitemap.xml")}\n`;
}

export function renderSitemap(entries: SitemapEntry[]): string {
  const urls = entries.map(({ path, lastmod }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) throw new Error(`sitemap: lastmod inválido em ${path}: ${lastmod}`);
    return `<url><loc>${escapeXml(absoluteUrl(path))}</loc><lastmod>${lastmod}</lastmod></url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

/** llms.txt in Portuguese. Every number and date comes from the collected snapshot. */
export function renderLlms({
  norms,
  pages,
  radar = null,
}: {
  norms: NormsSnapshot;
  pages: MainPage[];
  radar?: RadarSnapshot | null;
}): string {
  const dates = norms.norms.map((n) => n.date).sort();
  const first = dates.at(0);
  const last = dates.at(-1);
  const bySource = (["BCB", "CMN", "CVM"] as const)
    .map((source) => `${source}: ${formatCount(norms.norms.filter((n) => n.source === source).length)}`)
    .join(", ");
  const period = first && last ? ` de ${formatDate(first)} a ${formatDate(last)}` : "";
  const radarLine = radar?.competence
    ? `\n- Radar de empresas: empresas ativas com CNAE de instituição que funciona com autorização do BCB, da base pública do CNPJ da Receita Federal (base de ${formatCompetence(radar.competence)}, mensal), cruzadas pelo CNPJ com a lista de instituições em funcionamento do BCB (diária). Sem empresário individual ou MEI. Sócios pessoa física aparecem só como número. "Sem autorização encontrada na coleta de [data]" quer dizer que o CNPJ não estava na lista do BCB naquele dia, nada além disso. O site mostra pelo nome só as últimas empresas abertas no mês anterior ao da base; do mês da base, só números. A lista completa é pedida por e-mail.`
    : "";

  return `# RegulaOS

> Normas recentes do Banco Central do Brasil (BCB), do Conselho Monetário Nacional (CMN) e da Comissão de Valores Mobiliários (CVM), e a contagem das instituições em funcionamento no país. Cada norma traz a ementa oficial, a situação informada pela fonte, o link para o texto oficial e a data da coleta. Portal independente da Concretesis, sem vínculo com o BCB, o CMN ou a CVM.

## Dados

- Tipos de norma: Resolução CMN, Resolução BCB, Instrução Normativa BCB e Resolução CVM. Comunicados do BCB ficam fora.
- Normas no arquivo: ${formatCount(norms.norms.length)} normas${period} (${bySource}).
- Resumo: a ementa oficial, sem reescrita e sem resumo por IA.
- Situação: só o que a fonte informa ("Revogada", "Cancelada", "Sem revogação registrada"). Quando a fonte não informa, a página diz para consultar o texto oficial.
- Coleta: agendada ${SCHEDULE_SHORT}; o início pode atrasar, e há coletas feitas à mão em outros horários. Última coleta: ${formatCollectedAt(norms.generatedAt)} (Brasília).
- Instituições em funcionamento: contagem por tipo e por estado, com dados abertos do BCB. Sem lista de nomes.
- Fontes: API de normativos do BCB, páginas de resoluções da CVM e API Olinda do BCB.${radarLine}

## Páginas principais

${pages.map((p) => `- [${p.title}](${absoluteUrl(p.path)}): ${p.description}`).join("\n")}
- [Dados das normas em JSON](${absoluteUrl("/data/normas.json")}): o arquivo usado para gerar o site.

## Como citar

Cite a página da norma no RegulaOS junto com o link para o texto oficial e a data da coleta. Exemplo: "Resolução BCB nº 640, segundo o RegulaOS (coleta de ${formatDate(toSaoPauloDate(norms.generatedAt))}), texto oficial no site do BCB".

## Aviso

O RegulaOS não substitui o texto oficial nem dá parecer jurídico ou contábil. A situação de cada norma é a informada pela fonte na data da coleta; confira sempre o texto oficial antes de usar.
`;
}
