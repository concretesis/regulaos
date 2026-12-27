import { describe, expect, it } from "vitest";
import { buildInstitutionsSnapshot } from "../src/collect/institutions.ts";
import { buildRadarSnapshot, type RadarCompany } from "../src/collect/radar.ts";
import { buildSnapshot } from "../src/collect/snapshot.ts";
import type { Norm } from "../src/collect/types.ts";
import { renderSitemap } from "../src/site/discovery.ts";
import { bodyListings, monthListings, statusesFor } from "../src/site/listings.ts";
import { sitePages } from "../src/site/routes.ts";

const NOW = new Date("2026-12-24T12:00:00Z");

function norm(overrides: Partial<Norm>): Norm {
  return {
    id: "resolucao-bcb-640",
    source: "BCB",
    type: "Resolução BCB",
    number: 640,
    date: "2026-12-23",
    summary: "Dispõe sobre o Pix.",
    status: "not_revoked",
    url: "https://example.test/640",
    ...overrides,
  };
}

const archive = [
  norm({}),
  norm({ id: "resolucao-bcb-639", number: 639, date: "2026-12-10" }),
  norm({ id: "resolucao-bcb-500", number: 500, date: "2026-05-02", summary: "Regras do Pix." }),
  norm({ id: "resolucao-cmn-5361", source: "CMN", type: "Resolução CMN", number: 5361, summary: "Crédito rural." }),
  norm({ id: "resolucao-cvm-254", source: "CVM", type: "Resolução CVM", number: 254, status: "unknown", summary: "" }),
];

const norms = buildSnapshot({
  now: NOW,
  windowDays: 90,
  previous: null,
  results: {
    bcb: { ok: true, norms: archive.filter((n) => n.source !== "CVM") },
    cvm: { ok: false, error: "HTTP 500" },
  },
});
const withCvm = buildSnapshot({
  now: NOW,
  windowDays: 90,
  previous: buildSnapshot({
    now: new Date("2026-12-23T12:00:00Z"),
    windowDays: 90,
    previous: null,
    results: { bcb: { ok: true, norms: [] }, cvm: { ok: true, norms: archive.filter((n) => n.source === "CVM") } },
  }),
  results: { bcb: { ok: true, norms: archive.filter((n) => n.source !== "CVM") }, cvm: { ok: false, error: "HTTP 500" } },
});
const institutions = buildInstitutionsSnapshot({
  now: NOW,
  result: { ok: true, value: [] },
  previous: null,
});

describe("sitePages", () => {
  const pages = sitePages({ norms: withCvm, institutions, radar: null });
  const paths = pages.map((p) => p.path);

  it("has a page for every archived norm, including those outside the window", () => {
    for (const n of archive) expect(paths).toContain(`/normas/${n.id}/`);
    expect(pages.find((p) => p.path === "/normas/resolucao-bcb-500/")?.lastmod).toBe("2026-12-24");
  });

  it("has the body, theme and month pages, and only themes with enough norms", () => {
    expect(paths).toEqual(expect.arrayContaining(["/", "/bcb/", "/cmn/", "/cvm/", "/temas/", "/temas/pix/", "/arquivo/"]));
    expect(paths).toEqual(expect.arrayContaining(["/arquivo/2026-12/", "/arquivo/2026-05/"]));
    expect(paths).not.toContain("/temas/credito-rural/");
  });

  it("gives every page a unique path and a calendar-day lastmod, so the sitemap is valid", () => {
    expect(new Set(paths).size).toBe(paths.length);
    expect(() => renderSitemap(pages)).not.toThrow();
  });

  it("uses the right article for each body and keeps proper nouns capitalized", () => {
    const page = (path: string) => pages.find((p) => p.path === path);
    expect(page("/cvm/")?.title).toBe("Normas da CVM");
    expect(page("/cvm/")?.description).toMatch(/^Normas da Comissão de Valores Mobiliários /);
    expect(page("/cmn/")?.description).toMatch(/^Normas do Conselho Monetário Nacional /);
    expect(page("/temas/pix/")?.description).toMatch(/sobre Pix\.$/);
  });

  it("keeps norm and month pages out of the llms.txt list", () => {
    const main = pages.filter((p) => p.main).map((p) => p.path);
    expect(main).toContain("/temas/pix/");
    expect(main).toContain("/glossario/");
    expect(main.some((p) => p.startsWith("/normas/") || /^\/arquivo\/\d/.test(p))).toBe(false);
  });

  it("has no radar pages before the first Receita base", () => {
    expect(pages.some((p) => p.path.startsWith("/radar/"))).toBe(false);
  });

  it("adds the radar pages, with a company page only for the public list", () => {
    const company = (cnpj: string, group: "main" | "ambiguous", cnae: string, opened = "2026-06-01"): RadarCompany => ({
      cnpj, root: cnpj.slice(0, 8), group, name: `EMPRESA ${cnpj.slice(0, 2)} FICTICIA`, cnae, secondary: [], opened,
      statusSince: opened, uf: "SP", city: "7107", nature: "2062", capital: null, size: "05",
      partners: { companies: [], people: 0, foreign: 0 },
    });
    const radar = buildRadarSnapshot({
      now: NOW,
      previous: null,
      result: {
        ok: true,
        value: {
          competence: "2026-12",
          filesUpdatedAt: "2026-12-13",
          data: {
            companies: [
              company("11111111000191", "main", "6493000", "2026-11-20"),
              company("22222222000172", "ambiguous", "6619399"),
              company("33333333000153", "main", "6493000"),
              company("44444444000134", "main", "6493000", "2026-12-05"),
            ],
            cnaeNames: {}, natureNames: {}, cityNames: {},
          },
        },
      },
    });
    const all = sitePages({ norms: withCvm, institutions, radar });
    const radarPaths = all.filter((p) => p.path.startsWith("/radar/"));
    expect(radarPaths.map((p) => [p.path, p.main])).toEqual([
      ["/radar/", true],
      ["/radar/novas-no-bcb/", true],
      ["/radar/arquivo/", true],
      ["/radar/segmentos/consorcios/", true],
      ["/radar/empresas/11111111000191/", false],
    ]);
    expect(radarPaths.every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.lastmod))).toBe(true);
  });
});

describe("listings", () => {
  it("shows only the window on body pages but counts the whole archive", () => {
    const bcb = bodyListings(norms).find((l) => l.body.slug === "bcb");
    expect(bcb?.recent.map((n) => n.id)).toEqual(["resolucao-bcb-640", "resolucao-bcb-639"]);
    expect(bcb?.total).toBe(3);
  });

  it("groups the archive by month, newest first", () => {
    expect(monthListings(norms.norms).map((m) => m.month)).toEqual(["2026-12", "2026-05"]);
  });

  it("attaches the right collection status to each body", () => {
    expect(statusesFor(norms, ["CMN"]).map((s) => s.id)).toEqual(["bcb"]);
    expect(statusesFor(norms, ["CVM"])).toEqual([expect.objectContaining({ id: "cvm", ok: false })]);
  });
});
