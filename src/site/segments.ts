import type { Norm } from "../collect/types.ts";
import { normalizeText } from "./themes.ts";

/**
 * Market segments a norm's ementa names, by keyword rules like the themes.
 * "The ementa cites the segment" — never "the norm applies to you": that would be legal advice.
 */
export interface Segment {
  slug: string;
  name: string;
  /** Plain-language rule, shown next to the filter. */
  rule: string;
  pattern: RegExp;
}

export const SEGMENTS: readonly Segment[] = [
  {
    slug: "instituicao-de-pagamento",
    name: "Instituições de pagamento",
    rule: 'a ementa cita "instituição de pagamento"',
    pattern: /\binstituic(?:ao|oes) de pagamento\b/,
  },
  {
    slug: "consorcio",
    name: "Administradoras de consórcio",
    rule: 'a ementa cita "consórcio"',
    pattern: /\bconsorcio/,
  },
  {
    slug: "cooperativa-de-credito",
    name: "Cooperativas de crédito",
    rule: 'a ementa cita "cooperativa de crédito"',
    pattern: /\bcooperativas? de credito\b/,
  },
  {
    slug: "scd",
    name: "Sociedades de crédito direto",
    rule: 'a ementa cita "sociedade de crédito direto"',
    pattern: /\bsociedades? de credito direto\b/,
  },
  {
    slug: "prestadora-de-ativos-virtuais",
    name: "Prestadoras de serviços de ativos virtuais",
    rule: 'a ementa cita "prestadora de serviços de ativos virtuais"',
    pattern: /\bprestadoras? de servicos de ativos virtuais\b|\bpsavs?\b/,
  },
  {
    slug: "corretora-e-distribuidora",
    name: "Corretoras e distribuidoras",
    rule: 'a ementa cita "corretora" ou "distribuidora de títulos"',
    pattern: /\bcorretoras?\b|\bdistribuidoras? de titulos\b/,
  },
];

/** A segment becomes a filter only with at least this many norms in the window. */
export const MIN_SEGMENT_NORMS = 3;

export function segmentsOf(norm: Pick<Norm, "summary">): Segment[] {
  const text = normalizeText(norm.summary);
  return SEGMENTS.filter((s) => s.pattern.test(text));
}

/** Segments with enough norms to be a filter, most cited first, with those norms. */
export function activeSegments<T extends Pick<Norm, "summary">>(norms: readonly T[]): { segment: Segment; norms: T[] }[] {
  return SEGMENTS.map((segment) => ({ segment, norms: norms.filter((n) => segment.pattern.test(normalizeText(n.summary))) }))
    .filter((entry) => entry.norms.length >= MIN_SEGMENT_NORMS)
    .sort((a, b) => b.norms.length - a.norms.length);
}
