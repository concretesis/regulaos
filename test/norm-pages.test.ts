import { describe, expect, it } from "vitest";
import type { ArchivedNorm } from "../src/collect/snapshot.ts";
import {
  formatLongDate,
  formatMonth,
  normDescription,
  normPageTitle,
  normPath,
  officialTitle,
} from "../src/site/format.ts";
import { citedIds, relatedNorms } from "../src/site/related.ts";
import { normLd } from "../src/site/structured.ts";
import { MIN_THEME_NORMS, themesOf, themesWithNorms } from "../src/site/themes.ts";

function norm(overrides: Partial<ArchivedNorm>): ArchivedNorm {
  return {
    id: "resolucao-bcb-640",
    source: "BCB",
    type: "Resolução BCB",
    number: 640,
    date: "2026-12-23",
    summary: "Altera a Resolução BCB nº 15, de 17 de setembro de 2020, que trata de ativos fiscais.",
    status: "not_revoked",
    url: "https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=Resolu%C3%A7%C3%A3o%20BCB&numero=640",
    updatedAt: "2026-12-24",
    checkedAt: "2026-12-26T10:05:00.000Z",
    ...overrides,
  };
}

describe("norm titles and dates", () => {
  it("writes dates and titles as the bodies do", () => {
    expect(formatLongDate("2026-12-23")).toBe("23 de dezembro de 2026");
    expect(formatLongDate("2026-10-01")).toBe("1º de outubro de 2026");
    expect(formatMonth("2026-03")).toBe("março de 2026");
    expect(officialTitle({ type: "Resolução CMN", number: 5361 })).toBe("Resolução CMN nº 5.361");
    expect(normPath({ id: "resolucao-cvm-254" })).toBe("/normas/resolucao-cvm-254/");
  });

  it("builds the page title and a description from the official ementa", () => {
    expect(normPageTitle(norm({}))).toBe("Resolução BCB nº 640, de 23 de dezembro de 2026 — RegulaOS");
    expect(normDescription(norm({}))).toBe(norm({}).summary);
    const long = normDescription(norm({ summary: "palavra ".repeat(60).trim() }));
    expect(long.length).toBeLessThanOrEqual(156);
    expect(long.endsWith("…")).toBe(true);
    expect(normDescription(norm({ summary: "" }))).toMatch(/ementa não informada pela fonte/);
  });
});

describe("citedIds", () => {
  it("reads simple references, with or without thousands separators", () => {
    expect(
      citedIds(
        "Altera a Resolução CMN nº 4.842, a Resolução BCB n° 15 e a Instrução Normativa BCB nº 734; revoga a Resolução CVM nº 19.",
      ),
    ).toEqual(["resolucao-cmn-4842", "resolucao-bcb-15", "instrucao-normativa-bcb-734", "resolucao-cvm-19"]);
  });

  it("ignores lists it cannot read safely", () => {
    expect(citedIds("Altera as Resoluções BCB ns. 426, 428 e 429.")).toEqual([]);
  });
});

describe("relatedNorms", () => {
  const target = norm({ id: "resolucao-bcb-15", number: 15, date: "2020-09-17", summary: "Consolida critérios de ativos fiscais." });
  const citing = norm({});
  const pix1 = norm({ id: "resolucao-bcb-700", number: 700, date: "2026-11-01", summary: "Dispõe sobre o Pix." });
  const pix2 = norm({ id: "resolucao-bcb-701", number: 701, date: "2026-12-01", summary: "Altera o regulamento do Pix." });
  const pixCvm = norm({ id: "resolucao-cvm-9", source: "CVM", type: "Resolução CVM", number: 9, summary: "Pix na CVM." });
  const archive = [target, citing, pix1, pix2, pixCvm];

  it("links the norms the ementa cites and the norms that cite it", () => {
    expect(relatedNorms(citing, archive).cites.map((n) => n.id)).toEqual(["resolucao-bcb-15"]);
    expect(relatedNorms(target, archive).citedBy.map((n) => n.id)).toEqual(["resolucao-bcb-640"]);
  });

  it("adds norms of the same body and theme, newest first", () => {
    expect(relatedNorms(pix1, archive).sameTheme.map((n) => n.id)).toEqual(["resolucao-bcb-701"]);
    expect(relatedNorms(citing, archive).sameTheme).toEqual([]);
  });
});

describe("themes", () => {
  it("come from explicit words in the ementa, ignoring case and accents", () => {
    expect(themesOf({ summary: "Altera regras do PIX e do câmbio." }).map((t) => t.slug)).toEqual(["pix", "cambio"]);
    expect(themesOf({ summary: "Dispõe sobre prestadoras de serviços de ativos virtuais." }).map((t) => t.slug)).toEqual([
      "ativos-virtuais",
    ]);
    expect(themesOf({ summary: "Dispõe sobre crédito rural e consórcios." }).map((t) => t.slug)).toEqual([
      "consorcios",
      "credito-rural",
    ]);
    expect(themesOf({ summary: "Pixel e pixação não são Pix." }).map((t) => t.slug)).toEqual(["pix"]);
    expect(themesOf({ summary: "Dispõe sobre o capital mínimo." })).toEqual([]);
  });

  it("get a page only with enough norms", () => {
    const pix = Array.from({ length: MIN_THEME_NORMS }, () => ({ summary: "Pix" }));
    const result = themesWithNorms([...pix, { summary: "câmbio" }]);
    expect(result.map((r) => r.theme.slug)).toEqual(["pix"]);
    expect(result[0]?.norms).toHaveLength(MIN_THEME_NORMS);
  });
});

describe("normLd", () => {
  it("describes the norm without claiming legal force", () => {
    const ld = normLd(norm({}));
    expect(ld).toMatchObject({
      "@type": "Legislation",
      legislationIdentifier: "Resolução BCB nº 640",
      legislationDate: "2026-12-23",
      legislationPassedBy: { name: "Banco Central do Brasil" },
      url: "https://regulaos.concretesis.dev/normas/resolucao-bcb-640/",
      isBasedOn: norm({}).url,
      dateModified: "2026-12-24",
    });
    expect(JSON.stringify(ld)).not.toMatch(/legalForce|InForce|vigente/i);
  });
});
