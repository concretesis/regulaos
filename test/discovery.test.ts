import { describe, expect, it } from "vitest";
import { buildSnapshot } from "../src/collect/snapshot.ts";
import type { Norm } from "../src/collect/types.ts";
import { AI_CRAWLERS, renderLlms, renderRobots, renderSitemap } from "../src/site/discovery.ts";

const NOW = new Date("2026-12-24T12:00:00Z");

function norm(overrides: Partial<Norm>): Norm {
  return {
    id: "resolucao-cmn-5361",
    source: "CMN",
    type: "Resolução CMN",
    number: 5361,
    date: "2026-12-23",
    summary: "Dispõe sobre teste.",
    status: "not_revoked",
    url: "https://example.test/1",
    ...overrides,
  };
}

const snapshot = buildSnapshot({
  now: NOW,
  windowDays: 90,
  previous: null,
  results: {
    bcb: {
      ok: true,
      norms: [
        norm({}),
        norm({ id: "resolucao-bcb-640", source: "BCB", type: "Resolução BCB", number: 640, date: "2026-10-01" }),
      ],
    },
    cvm: {
      ok: true,
      norms: [norm({ id: "resolucao-cvm-254", source: "CVM", type: "Resolução CVM", number: 254, status: "unknown" })],
    },
  },
});

describe("renderRobots", () => {
  const robots = renderRobots();

  it("allows every crawler and names the AI crawlers explicitly", () => {
    expect(robots).toMatch(/^User-agent: \*\nAllow: \/$/m);
    for (const bot of AI_CRAWLERS) expect(robots).toContain(`User-agent: ${bot}\nAllow: /`);
    expect(AI_CRAWLERS).toEqual(["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "CCBot"]);
  });

  it("points to the sitemap with an absolute URL", () => {
    expect(robots).toContain("Sitemap: https://regulaos.concretesis.dev/sitemap.xml");
    expect(robots).not.toMatch(/Disallow/);
  });
});

describe("renderSitemap", () => {
  const xml = renderSitemap([
    { path: "/", lastmod: "2026-12-24" },
    { path: "/normas/resolucao-bcb-640/", lastmod: "2026-10-01" },
    { path: "/temas/a&b/", lastmod: "2026-12-01" },
  ]);

  it("is a sitemap urlset with one absolute loc and lastmod per page", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.match(/<url>/g)).toHaveLength(3);
    expect(xml).toContain(
      "<url><loc>https://regulaos.concretesis.dev/normas/resolucao-bcb-640/</loc><lastmod>2026-10-01</lastmod></url>",
    );
    expect(xml.trimEnd().endsWith("</urlset>")).toBe(true);
  });

  it("escapes XML special characters", () => {
    expect(xml).toContain("/temas/a&amp;b/");
    expect(xml).not.toMatch(/&(?!amp;)/);
  });

  it("rejects a lastmod that is not a calendar day", () => {
    expect(() => renderSitemap([{ path: "/", lastmod: "24/12/2026" }])).toThrow(/lastmod/);
  });
});

describe("renderLlms", () => {
  const text = renderLlms({
    norms: snapshot,
    pages: [{ path: "/", title: "Início", description: "Normas dos últimos 90 dias." }],
  });

  it("states what the site is, with counts and dates from the collection", () => {
    expect(text.startsWith("# RegulaOS\n")).toBe(true);
    expect(text).toContain("3 normas");
    expect(text).toContain("de 01/10/2026 a 23/12/2026");
    expect(text).toContain("BCB: 1, CMN: 1, CVM: 1");
    expect(text).toContain("24/12/2026 às 09:00");
  });

  it("lists the main pages with absolute links", () => {
    expect(text).toContain("- [Início](https://regulaos.concretesis.dev/): Normas dos últimos 90 dias.");
  });

  it("says how to cite and that it gives no legal advice", () => {
    expect(text).toMatch(/## Como citar/);
    expect(text).toMatch(/não substitui o texto oficial/i);
    expect(text).toMatch(/parecer jurídico ou contábil/);
    expect(text).not.toMatch(/vigente/i);
  });
});
