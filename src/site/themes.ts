import type { Norm } from "../collect/types.ts";

/**
 * Themes come only from words in the official ementa, with the rules below.
 * The text is compared in lower case and without accents. No AI, no manual tagging.
 */
export interface Theme {
  slug: string;
  name: string;
  /** Keep the capital letter inside a sentence ("sobre Pix"). */
  properNoun?: boolean;
  /** Plain-language description of the rule, shown on the theme page. */
  rule: string;
  pattern: RegExp;
}

export const THEMES: readonly Theme[] = [
  { slug: "pix", name: "Pix", properNoun: true, rule: 'a ementa cita "Pix"', pattern: /\bpix\b/ },
  {
    slug: "ativos-virtuais",
    name: "Ativos virtuais",
    rule: 'a ementa cita "ativo virtual", "ativos virtuais" ou "criptoativo"',
    pattern: /\bativos? virtua(?:l|is)\b|criptoativ/,
  },
  {
    slug: "instituicoes-de-pagamento",
    name: "Instituições e arranjos de pagamento",
    rule: 'a ementa cita "instituição de pagamento" ou "arranjo de pagamento"',
    pattern: /\binstituic(?:ao|oes) de pagamento\b|\barranjos? de pagamento\b/,
  },
  { slug: "consorcios", name: "Consórcios", rule: 'a ementa cita "consórcio"', pattern: /\bconsorcio/ },
  {
    slug: "cambio",
    name: "Câmbio",
    rule: 'a ementa cita "câmbio", "cambial" ou "moeda estrangeira"',
    pattern: /\bcambio\b|\bcambia(?:l|is)\b|\bmoedas? estrangeiras?\b/,
  },
  { slug: "credito-rural", name: "Crédito rural", rule: 'a ementa cita "crédito rural"', pattern: /\bcredito rural\b/ },
];

/** A theme page is only generated with at least this many norms. */
export const MIN_THEME_NORMS = 3;

export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function themesOf(norm: Pick<Norm, "summary">): Theme[] {
  const text = normalizeText(norm.summary);
  return THEMES.filter((theme) => theme.pattern.test(text));
}

/** Themes with enough norms for a page of their own, with those norms. */
export function themesWithNorms<T extends Pick<Norm, "summary">>(norms: readonly T[]): { theme: Theme; norms: T[] }[] {
  return THEMES.map((theme) => ({ theme, norms: norms.filter((n) => themesOf(n).includes(theme)) })).filter(
    (entry) => entry.norms.length >= MIN_THEME_NORMS,
  );
}

/** The theme name as it reads in the middle of a sentence. */
export function themeInText(theme: Theme): string {
  return theme.properNoun ? theme.name : theme.name.toLowerCase();
}
