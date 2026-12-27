import type { RadarEntry } from "../collect/radar.ts";

/**
 * Signal of a radar company for prospecting: "forte" or "fraco". A weak signal only orders the
 * list (strong first) and never removes a company, changes a count or appears on a company page.
 * It is not a judgment about the company: the reasons are facts read from the Receita base.
 * The digits-in-name reason is a review hint only and is never shown next to a company.
 */

export type WeakReason = "capital-zero" | "abroad" | "foreign-nature" | "consortium" | "digits-in-name";

type Classified = Pick<RadarEntry, "name" | "nature" | "capital" | "uf">;

/** Branch of a foreign company in Brazil; company, foundation or association domiciled abroad. */
const FOREIGN_NATURES = new Set(["2178", "2216", "3212"]);
/** Public consortium, consortium of companies, simple consortium. */
const CONSORTIUM_NATURES = new Set(["1210", "2151", "2291"]);

const CONSORTIUM_NAME = [/^CONSORCIO\b/, /\bSPE\b/, /\bCONSORCIO\b.*\bOBRAS?\b/];
/** A lone 0 next to a letter, or a lone 1 between letters: "CREDIT0", "AYM0RE", "FICT1CIA". */
const DIGITS_FOR_LETTERS = /(?<=[A-Z])0(?![0-9])|(?<![0-9])0(?=[A-Z])|(?<=[A-Z])1(?=[A-Z])/;

function plain(name: string): string {
  return name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase();
}

export function weakReasons(company: Classified): WeakReason[] {
  const name = plain(company.name);
  const reasons: WeakReason[] = [];
  if (company.capital === 0) reasons.push("capital-zero");
  if (company.uf === "EX") reasons.push("abroad");
  if (FOREIGN_NATURES.has(company.nature)) reasons.push("foreign-nature");
  if (CONSORTIUM_NATURES.has(company.nature) || CONSORTIUM_NAME.some((re) => re.test(name))) reasons.push("consortium");
  if (DIGITS_FOR_LETTERS.test(name)) reasons.push("digits-in-name");
  return reasons;
}

export function isStrongSignal(company: Classified): boolean {
  return weakReasons(company).length === 0;
}

/** Strong and weak companies, each in the original order. */
export function splitBySignal<T extends Classified>(companies: readonly T[]): { strong: T[]; weak: T[] } {
  const strong: T[] = [];
  const weak: T[] = [];
  for (const c of companies) (isStrongSignal(c) ? strong : weak).push(c);
  return { strong, weak };
}

/** The criteria as the radar page explains them, in plain words. */
export const WEAK_SIGNAL_CRITERIA: readonly string[] = [
  "capital social igual a zero;",
  "sede no exterior (UF “EX” na Receita) ou natureza jurídica de empresa estrangeira, como filial no Brasil de sociedade estrangeira;",
  "consórcio de sociedades ou consórcio simples pela natureza jurídica, ou nome de consórcio de obra ou SPE (o nome começa com “Consórcio”, tem a sigla SPE ou junta “Consórcio” e “Obra”);",
  "nome com números no lugar de letras, como 0 no lugar de O, que pede conferência do nome no cadastro da Receita.",
];
