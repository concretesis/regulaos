import type { NormStatus } from "../collect/types.ts";

/**
 * Plain-language definitions of the words the site uses. Each one says
 * where it comes from; none says whether a norm is in force.
 */
export interface Term {
  /** Anchor on /glossario/. */
  slug: string;
  term: string;
  definition: string;
  source: { label: string; url: string };
  /** Slug of the theme this term explains, if any. */
  theme?: string;
  /** Status this term explains, if any. */
  status?: NormStatus;
}

export interface TermGroup {
  heading: string;
  terms: readonly Term[];
}

const DECREE_10139 = {
  label: "Decreto nº 10.139/2019, art. 2º (tipos de ato normativo)",
  url: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2019/decreto/d10139.htm",
};
const BCB_NORMS = {
  label: "Busca de normas do Banco Central",
  url: "https://www.bcb.gov.br/estabilidadefinanceira/buscanormas",
};

export const GLOSSARY: readonly TermGroup[] = [
  {
    heading: "Órgãos",
    terms: [
      {
        slug: "bcb",
        term: "BCB",
        definition:
          "Banco Central do Brasil. Autarquia federal criada pela Lei nº 4.595/1964, com autonomia definida pela Lei Complementar nº 179/2021. Edita normas para as instituições que autoriza e supervisiona. As normas do BCB e as do CMN ficam na mesma busca, no site do Banco Central.",
        source: { label: "Banco Central, página institucional", url: "https://www.bcb.gov.br/acessoinformacao/institucional" },
      },
      {
        slug: "cmn",
        term: "CMN",
        definition:
          "Conselho Monetário Nacional. É o órgão superior do Sistema Financeiro Nacional e formula a política da moeda e do crédito. Reúne-se uma vez por mês, e o que aprova é publicado como Resolução CMN.",
        source: { label: "Banco Central, Secretaria do CMN", url: "https://www.bcb.gov.br/acessoinformacao/cmn" },
      },
      {
        slug: "cvm",
        term: "CVM",
        definition:
          "Comissão de Valores Mobiliários. Autarquia criada pela Lei nº 6.385/1976 para fiscalizar, regular e desenvolver o mercado de valores mobiliários no Brasil.",
        source: { label: "CVM, Sobre a CVM", url: "https://www.gov.br/cvm/pt-br/acesso-a-informacao-cvm/institucional/sobre-a-cvm" },
      },
    ],
  },
  {
    heading: "Tipos de norma",
    terms: [
      {
        slug: "resolucao-cmn",
        term: "Resolução CMN",
        definition:
          "Norma com uma decisão do Conselho Monetário Nacional. Sai no Diário Oficial da União e na busca de normas do Banco Central.",
        source: { label: "Banco Central, Secretaria do CMN", url: "https://www.bcb.gov.br/acessoinformacao/cmn" },
      },
      {
        slug: "resolucao-bcb",
        term: "Resolução BCB",
        definition:
          "Norma aprovada pela Diretoria Colegiada do Banco Central. Resolução é o nome dado aos atos normativos decididos por um colegiado.",
        source: DECREE_10139,
      },
      {
        slug: "instrucao-normativa-bcb",
        term: "Instrução Normativa BCB",
        definition:
          "Norma do Banco Central que detalha ou complementa outra, sem criar regra nova. Costuma tratar de manuais, leiautes de documentos e procedimentos, e é assinada por uma autoridade do Banco Central, como o chefe de um departamento.",
        source: DECREE_10139,
      },
      {
        slug: "resolucao-cvm",
        term: "Resolução CVM",
        definition:
          "Norma editada pela Comissão de Valores Mobiliários. As resoluções da CVM ficam numeradas em sequência na página de legislação da comissão.",
        source: { label: "CVM, resoluções", url: "https://conteudo.cvm.gov.br/legislacao/resolucoes.html" },
      },
    ],
  },
  {
    heading: "Na página de cada norma",
    terms: [
      {
        slug: "ementa",
        term: "Ementa",
        definition:
          "O resumo oficial que abre a norma e diz, em uma frase, do que ela trata. O RegulaOS mostra a ementa como está, sem reescrever. Ela não substitui o texto: detalhes, exceções e prazos ficam nos artigos.",
        source: { label: "Lei Complementar nº 95/1998, art. 5º", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp95.htm" },
      },
      {
        slug: "revogada",
        term: "Revogada",
        status: "revoked",
        definition:
          "A fonte marca a norma inteira como revogada: outra norma a tirou de vigor. O RegulaOS só mostra esta etiqueta quando a fonte informa.",
        source: BCB_NORMS,
      },
      {
        slug: "cancelada",
        term: "Cancelada",
        status: "cancelled",
        definition:
          "A fonte marca o ato como cancelado. O RegulaOS repete a marca; o motivo, quando existe, está no texto oficial.",
        source: BCB_NORMS,
      },
      {
        slug: "sem-revogacao-registrada",
        term: "Sem revogação registrada",
        status: "not_revoked",
        definition:
          "A fonte não registra revogação desta norma. Isso não quer dizer que ela valha por inteiro nem que já esteja valendo: partes podem ter sido alteradas por outra norma, e a data de início pode ser posterior à publicação. Confira o texto oficial.",
        source: BCB_NORMS,
      },
      {
        slug: "situacao-consulte-o-texto-oficial",
        term: "Situação: consulte o texto oficial",
        status: "unknown",
        definition:
          "A fonte não informa a situação desta norma de um jeito que o RegulaOS consiga ler. A resposta está no texto oficial.",
        source: { label: "CVM, resoluções", url: "https://conteudo.cvm.gov.br/legislacao/resolucoes.html" },
      },
    ],
  },
  {
    heading: "Temas",
    terms: [
      {
        slug: "pix",
        term: "Pix",
        theme: "pix",
        definition:
          "O meio de pagamento e de transferência instantânea do Brasil. As regras do Pix estão no regulamento aprovado pela Resolução BCB nº 1, de 2020, e nas normas que o alteram.",
        source: { label: "Banco Central, Pix", url: "https://www.bcb.gov.br/estabilidadefinanceira/pix" },
      },
      {
        slug: "ativo-virtual",
        term: "Ativo virtual",
        theme: "ativos-virtuais",
        definition:
          "Representação digital de valor que pode ser negociada ou transferida por meios eletrônicos e usada para pagar ou investir. A lei deixa de fora o real, as moedas estrangeiras e a moeda eletrônica, entre outros.",
        source: { label: "Lei nº 14.478/2022, art. 3º", url: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/lei/l14478.htm" },
      },
      {
        slug: "instituicao-de-pagamento",
        term: "Instituição de pagamento",
        theme: "instituicoes-de-pagamento",
        definition:
          "Empresa que oferece serviços de compra, venda e movimentação de dinheiro dentro de um arranjo de pagamento, sem poder dar empréstimos ou financiamentos aos clientes.",
        source: { label: "Banco Central, instituições de pagamento", url: "https://www.bcb.gov.br/estabilidadefinanceira/instituicaopagamento" },
      },
      {
        slug: "arranjo-de-pagamento",
        term: "Arranjo de pagamento",
        definition:
          "O conjunto de regras de um serviço de pagamento oferecido ao público, como uma bandeira de cartão. O Pix também é um arranjo.",
        source: { label: "Banco Central, arranjos de pagamento", url: "https://www.bcb.gov.br/estabilidadefinanceira/arranjospagamento" },
      },
      {
        slug: "consorcio",
        term: "Consórcio",
        theme: "consorcios",
        definition:
          "Grupo de pessoas ou empresas, com prazo e número de cotas definidos, organizado por uma administradora de consórcio para que todos comprem bens ou serviços por autofinanciamento.",
        source: { label: "Lei nº 11.795/2008, art. 2º", url: "https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2008/lei/l11795.htm" },
      },
      {
        slug: "cambio",
        term: "Câmbio",
        theme: "cambio",
        definition:
          "Operações com moeda estrangeira, como trocar reais por dólares. No mercado de câmbio, a taxa é combinada entre as instituições autorizadas e seus clientes, dentro das diretrizes do CMN e das regras do Banco Central.",
        source: { label: "Lei nº 14.286/2021, arts. 1º e 2º", url: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14286.htm" },
      },
      {
        slug: "credito-rural",
        term: "Crédito rural",
        theme: "credito-rural",
        definition:
          "Financiamento para a produção rural. Os produtores usam esse crédito para custear a safra, investir na propriedade, comercializar e industrializar a produção.",
        source: { label: "Banco Central, crédito rural", url: "https://www.bcb.gov.br/estabilidadefinanceira/creditorural" },
      },
    ],
  },
  {
    heading: "Instituições",
    terms: [
      {
        slug: "instituicao-em-funcionamento",
        term: "Instituição em funcionamento",
        definition:
          "Instituição que aparece na relação de instituições em funcionamento no país, publicada pelo Banco Central. O RegulaOS mostra só a contagem por tipo e por estado, sem nomes.",
        source: {
          label: "Banco Central, relação de instituições em funcionamento",
          url: "https://www.bcb.gov.br/estabilidadefinanceira/relacao_instituicoes_funcionamento",
        },
      },
    ],
  },
];

const ALL_TERMS = GLOSSARY.flatMap((g) => g.terms);

/** Date the definitions were last checked against their sources (sitemap lastmod). */
export const GLOSSARY_UPDATED = "2026-12-26";

export function glossaryPath(term: Term): string {
  return `/glossario/#${term.slug}`;
}

export function statusTerm(status: NormStatus): Term {
  const term = ALL_TERMS.find((t) => t.status === status);
  if (!term) throw new Error(`Situação sem verbete no glossário: ${status}`);
  return term;
}

export function termForTheme(themeSlug: string): Term | undefined {
  return ALL_TERMS.find((t) => t.theme === themeSlug);
}

export function termBySlug(slug: string): Term {
  const term = ALL_TERMS.find((t) => t.slug === slug);
  if (!term) throw new Error(`Verbete inexistente: ${slug}`);
  return term;
}
