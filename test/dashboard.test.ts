import { describe, expect, it } from "vitest";
import type { Norm } from "../src/collect/types.ts";
import { featuredNorm, headline, themeBars, weeklyCounts } from "../src/site/dashboard.ts";
import { activeSegments, MIN_SEGMENT_NORMS, segmentsOf } from "../src/site/segments.ts";

function norm(overrides: Partial<Norm>): Norm {
  return {
    id: "resolucao-bcb-1",
    source: "BCB",
    type: "Resolução BCB",
    number: 1,
    date: "2026-12-20",
    summary: "Dispõe sobre o tema.",
    status: "not_revoked",
    url: "https://example.test/1",
    ...overrides,
  };
}

const n = (number: number, date: string, summary = "Dispõe sobre o tema.") =>
  norm({ id: `resolucao-bcb-${number}`, number, date, summary });

describe("segmentsOf", () => {
  it("reads only the ementa, without accents or case", () => {
    const keys = (s: string) => segmentsOf(norm({ summary: s })).map((x) => x.slug);
    expect(keys("Altera regras para INSTITUIÇÕES DE PAGAMENTO.")).toEqual(["instituicao-de-pagamento"]);
    expect(keys("Dispõe sobre as administradoras de consórcio.")).toEqual(["consorcio"]);
    expect(keys("Regras para cooperativas de crédito e sociedades de crédito direto.")).toEqual([
      "cooperativa-de-credito",
      "scd",
    ]);
    expect(keys("Sociedades prestadoras de serviços de ativos virtuais.")).toEqual(["prestadora-de-ativos-virtuais"]);
    expect(keys("Altera o Banco Central do Brasil.")).toEqual([]);
  });

  it("turns a segment into a filter only with enough recent norms", () => {
    const ip = "Instituições de pagamento.";
    const recent = [n(1, "2026-12-01", ip), n(2, "2026-12-02", ip), n(3, "2026-12-03", "Cooperativas de crédito.")];
    expect(activeSegments(recent).map((s) => s.segment.slug)).toEqual([]);
    const more = [...recent, n(4, "2026-12-04", ip)];
    expect(MIN_SEGMENT_NORMS).toBe(3);
    expect(activeSegments(more).map((s) => [s.segment.slug, s.norms.length])).toEqual([["instituicao-de-pagamento", 3]]);
  });
});

describe("weeklyCounts", () => {
  it("counts 7-day weeks back from the collection day and marks the latest peak", () => {
    const norms = [n(1, "2026-12-24"), n(2, "2026-12-18"), n(3, "2026-12-17"), n(4, "2026-12-16"), n(5, "2026-12-10")];
    const weeks = weeklyCounts(norms, "2026-11-27", "2026-12-24");
    expect(weeks.map((w) => [w.start, w.end, w.count])).toEqual([
      ["2026-11-27", "2026-12-03", 0],
      ["2026-12-04", "2026-12-10", 1],
      ["2026-12-11", "2026-12-17", 2],
      ["2026-12-18", "2026-12-24", 2],
    ]);
    expect(weeks.filter((w) => w.peak).map((w) => w.start)).toEqual(["2026-12-18"]);
    expect(weeks.reduce((sum, w) => sum + w.count, 0)).toBe(norms.length);
  });

  it("clips the first week at the window start and has no peak when empty", () => {
    const weeks = weeklyCounts([], "2026-12-20", "2026-12-24");
    expect(weeks).toEqual([{ start: "2026-12-20", end: "2026-12-24", count: 0, peak: false }]);
  });
});

describe("themeBars", () => {
  it("counts each theme with a page, with the same number the theme page shows", () => {
    const archive = [n(1, "2026-12-01", "Pix."), n(2, "2026-12-02", "Pix."), n(3, "2026-05-02", "Pix."), n(4, "2026-12-03", "Câmbio.")];
    expect(themeBars(archive).map((b) => [b.theme.slug, b.count])).toEqual([["pix", 3]]);
  });
});

describe("featuredNorm", () => {
  const ip = "Instituições de pagamento";
  it("picks the norm of the last 7 days that cites most segments, newest on a tie", () => {
    const norms = [
      n(1, "2026-12-23", `${ip}.`),
      n(2, "2026-12-20", `${ip} e cooperativas de crédito.`),
      n(3, "2026-12-22", `Cooperativas de crédito e ${ip.toLowerCase()}.`),
      n(4, "2026-12-10", `${ip}, cooperativas de crédito e administradoras de consórcio.`),
    ];
    const featured = featuredNorm(norms, "2026-12-24");
    expect(featured?.norm.number).toBe(3);
    expect(featured?.segments.map((s) => s.slug)).toEqual(["instituicao-de-pagamento", "cooperativa-de-credito"]);
  });

  it("does not force a pick when no recent norm cites a segment", () => {
    expect(featuredNorm([n(1, "2026-12-23"), n(2, "2026-12-01", `${ip}.`)], "2026-12-24")).toBeNull();
  });
});

describe("headline", () => {
  it("reports the recent count and the most cited segment, and nothing it cannot count", () => {
    const ip = "Instituições de pagamento.";
    const recent = [n(1, "2026-12-01", ip), n(2, "2026-12-02", ip), n(3, "2026-12-03", ip), n(4, "2026-12-04")];
    const h = headline(recent);
    expect(h.recent).toBe(4);
    expect(h.topSegment).toEqual({ slug: "instituicao-de-pagamento", name: "Instituições de pagamento", count: 3 });
    expect(headline([n(1, "2026-12-01")]).topSegment).toBeNull();
  });
});

describe("home numbers match the detail pages", () => {
  it("uses the same counts as body pages, theme pages and the filter", async () => {
    const { buildSnapshot, recentNorms } = await import("../src/collect/snapshot.ts");
    const { bodyListings } = await import("../src/site/listings.ts");
    const { themesWithNorms } = await import("../src/site/themes.ts");
    const ip = "Instituições de pagamento e Pix.";
    const archive = [
      n(1, "2026-12-20", ip),
      n(2, "2026-12-19", ip),
      n(3, "2026-12-18", ip),
      norm({ id: "resolucao-cmn-9", source: "CMN", type: "Resolução CMN", number: 9, date: "2026-12-17" }),
      n(5, "2026-05-01", "Pix."),
    ];
    const snapshot = buildSnapshot({
      now: new Date("2026-12-24T12:00:00Z"),
      windowDays: 90,
      previous: null,
      results: { bcb: { ok: true, norms: archive }, cvm: { ok: true, norms: [] } },
    });
    const recent = recentNorms(snapshot);
    const h = headline(recent);
    expect(h.recent).toBe(bodyListings(snapshot).reduce((sum, b) => sum + b.recent.length, 0));
    expect(h.topSegment?.count).toBe(activeSegments(recent)[0]?.norms.length);
    const pages = new Map(themesWithNorms(snapshot.norms).map((t) => [t.theme.slug, t.norms.length]));
    for (const bar of themeBars(snapshot.norms)) expect(bar.count).toBe(pages.get(bar.theme.slug));
    expect(themeBars(snapshot.norms).find((b) => b.theme.slug === "pix")?.count).toBe(4);
  });
});
