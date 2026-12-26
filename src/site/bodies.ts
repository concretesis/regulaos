import type { NormSource } from "../collect/types.ts";

export interface Body {
  source: NormSource;
  slug: string;
  name: string;
}

/** The issuing bodies, in the order the site lists them. */
export const BODIES: readonly Body[] = [
  { source: "BCB", slug: "bcb", name: "Banco Central do Brasil" },
  { source: "CMN", slug: "cmn", name: "Conselho Monetário Nacional" },
  { source: "CVM", slug: "cvm", name: "Comissão de Valores Mobiliários" },
];

export function bodyOf(source: NormSource): Body {
  const body = BODIES.find((b) => b.source === source);
  if (!body) throw new Error(`Órgão desconhecido: ${source}`);
  return body;
}
