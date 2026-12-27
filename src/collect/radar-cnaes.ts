/**
 * CNAEs (subclasses, as the Receita writes them) that the radar follows. Reviewed and approved
 * on 26/12/2026; the measurement behind the list is in docs/fontes.md. Names are the official
 * ones from the Receita CNAE table.
 *
 * - MAIN: activities that, by their official description, belong to institutions that operate
 *   with BCB authorization. Companies here make the main list and get a page.
 * - AMBIGUOUS: generic CNAEs where payment institutions and SCDs sit among thousands of other
 *   companies. They stay out of the main list; the event worth showing is a company appearing
 *   in the BCB list, never its absence.
 *
 * This is a reading of the CNAE description, not a legal opinion.
 */

export interface RadarSegment {
  slug: string;
  name: string;
}

export const RADAR_SEGMENTS = [
  { slug: "bancos", name: "Bancos e caixas econômicas" },
  { slug: "cooperativas-de-credito", name: "Cooperativas de crédito" },
  { slug: "agencias-de-fomento", name: "Agências de fomento" },
  { slug: "credito-imobiliario", name: "Crédito imobiliário" },
  { slug: "financeiras", name: "Financeiras" },
  { slug: "microcredito", name: "Crédito ao microempreendedor" },
  { slug: "arrendamento-mercantil", name: "Arrendamento mercantil" },
  { slug: "consorcios", name: "Administradoras de consórcio" },
  { slug: "corretoras-e-distribuidoras", name: "Corretoras e distribuidoras" },
] as const satisfies readonly RadarSegment[];

export type RadarSegmentSlug = (typeof RADAR_SEGMENTS)[number]["slug"];

export interface RadarCnae {
  /** Seven digits, as in the Receita files. */
  code: string;
  name: string;
  segment: RadarSegmentSlug;
}

export const MAIN_CNAES: readonly RadarCnae[] = [
  { code: "6421200", name: "Bancos comerciais", segment: "bancos" },
  { code: "6422100", name: "Bancos múltiplos, com carteira comercial", segment: "bancos" },
  { code: "6423900", name: "Caixas econômicas", segment: "bancos" },
  { code: "6424701", name: "Bancos cooperativos", segment: "bancos" },
  { code: "6424702", name: "Cooperativas centrais de crédito", segment: "cooperativas-de-credito" },
  { code: "6424703", name: "Cooperativas de crédito mútuo", segment: "cooperativas-de-credito" },
  { code: "6424704", name: "Cooperativas de crédito rural", segment: "cooperativas-de-credito" },
  { code: "6431000", name: "Bancos múltiplos, sem carteira comercial", segment: "bancos" },
  { code: "6432800", name: "Bancos de investimento", segment: "bancos" },
  { code: "6433600", name: "Bancos de desenvolvimento", segment: "bancos" },
  { code: "6434400", name: "Agências de fomento", segment: "agencias-de-fomento" },
  { code: "6435201", name: "Sociedades de crédito imobiliário", segment: "credito-imobiliario" },
  { code: "6435202", name: "Associações de poupança e empréstimo", segment: "credito-imobiliario" },
  { code: "6435203", name: "Companhias hipotecárias", segment: "credito-imobiliario" },
  { code: "6436100", name: "Sociedades de crédito, financiamento e investimento - financeiras", segment: "financeiras" },
  { code: "6437900", name: "Sociedades de crédito ao microempreendedor", segment: "microcredito" },
  { code: "6438701", name: "Bancos de câmbio", segment: "bancos" },
  { code: "6440900", name: "Arrendamento mercantil", segment: "arrendamento-mercantil" },
  { code: "6493000", name: "Administração de consórcios para aquisição de bens e direitos", segment: "consorcios" },
  { code: "6612601", name: "Corretoras de títulos e valores mobiliários", segment: "corretoras-e-distribuidoras" },
  { code: "6612602", name: "Distribuidoras de títulos e valores mobiliários", segment: "corretoras-e-distribuidoras" },
  { code: "6612603", name: "Corretoras de câmbio", segment: "corretoras-e-distribuidoras" },
];

export const AMBIGUOUS_CNAES: readonly { code: string; name: string }[] = [
  { code: "6619399", name: "Outras atividades auxiliares dos serviços financeiros não especificadas anteriormente" },
  { code: "6499999", name: "Outras atividades de serviços financeiros não especificadas anteriormente" },
];

/** Opening window of the main list, counted back from the Receita base date. */
export const MAIN_LIST_MONTHS = 24;

/**
 * Legal natures left out of the radar: individual entrepreneurs (MEI included), single-person
 * EIRELI and natural persons (group 4). In these, the company name is usually a person's name.
 */
export function isIndividualNature(code: string): boolean {
  return code.startsWith("4") || code === "2135" || code === "2305" || code === "2313";
}

export const MAIN_CODES = new Set(MAIN_CNAES.map((c) => c.code));
export const AMBIGUOUS_CODES = new Set(AMBIGUOUS_CNAES.map((c) => c.code));

export function cnaeLabel(code: string): string {
  return code.length === 7 ? `${code.slice(0, 4)}-${code[4]}/${code.slice(5)}` : code;
}

export function segmentOf(code: string): RadarSegment | null {
  const slug = MAIN_CNAES.find((c) => c.code === code)?.segment;
  return RADAR_SEGMENTS.find((s) => s.slug === slug) ?? null;
}
