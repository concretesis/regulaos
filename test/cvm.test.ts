import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { collectCvm, pageUrl, parseLatestNumber, parseResolutionPage } from "../src/collect/cvm.ts";
import { HttpError, type Fetcher } from "../src/collect/types.ts";

const fixture = (name: string): string =>
  readFileSync(new URL(`fixtures/${name}`, import.meta.url), "utf8");

describe("parseLatestNumber", () => {
  it("reads the newest number from 'Mais Recentes', not from the highlights", () => {
    expect(parseLatestNumber(fixture("cvm-resolucoes.html"))).toBe(254);
  });

  it("fails when the block is missing", () => {
    expect(() => parseLatestNumber("<html><body>nada</body></html>")).toThrow();
  });
});

describe("parseResolutionPage", () => {
  it("reads number, date, official summary and link", () => {
    const norm = parseResolutionPage(fixture("cvm-resol254.html"), 254);
    expect(norm).toEqual({
      id: "resolucao-cvm-254",
      source: "CVM",
      type: "Resolução CVM",
      number: 254,
      date: "2026-12-23",
      summary:
        "Altera o Anexo A à Resolução CVM nº 19, de 25 de fevereiro de 2021, para incluir exame de certificação no rol de exames reconhecidos para o exercício da atividade de consultoria de valores mobiliários.",
      status: "unknown",
      url: "https://conteudo.cvm.gov.br/legislacao/resolucoes/resol254.html",
    });
  });

  it("marks pages titled '(Revogada)' as revoked and drops the DOU note", () => {
    const norm = parseResolutionPage(fixture("cvm-resol003.html"), 3);
    expect(norm.status).toBe("revoked");
    expect(norm.date).toBe("2020-08-11");
    expect(norm.summary).toMatch(/^Altera e acrescenta dispositivos à Instrução CVM nº 332/);
    expect(norm.summary).not.toMatch(/Publicada|DOU/);
  });

  it("gives the same result for both date formats the CVM serves", () => {
    expect(parseResolutionPage(fixture("cvm-resol254-node.html"), 254)).toEqual(
      parseResolutionPage(fixture("cvm-resol254.html"), 254),
    );
    expect(parseResolutionPage(fixture("cvm-resol003-node.html"), 3)).toEqual(
      parseResolutionPage(fixture("cvm-resol003.html"), 3),
    );
  });

  it("refuses a page for another number", () => {
    expect(() => parseResolutionPage(fixture("cvm-resol254.html"), 253)).toThrow();
  });

  it("refuses a page whose layout changed", () => {
    expect(() => parseResolutionPage("<h2>Resolução CVM 9</h2><p>sem data</p>", 9)).toThrow();
  });
});

describe("pageUrl", () => {
  it("pads the number to three digits", () => {
    expect(pageUrl(3)).toBe("https://conteudo.cvm.gov.br/legislacao/resolucoes/resol003.html");
    expect(pageUrl(1001)).toBe("https://conteudo.cvm.gov.br/legislacao/resolucoes/resol1001.html");
  });
});

describe("collectCvm", () => {
  const listPage = (latest: number) =>
    `<div class="contentMaisRecentes">Destaques<ul><li><a href="/legislacao/resolucoes/resol175.html">x</a></li></ul></div>` +
    `<div class="contentMaisRecentes">Mais Recentes<ul><li><a href="/legislacao/resolucoes/resol${latest}.html">x</a></li></ul></div>`;

  const page = (n: number, javaDate: string, revoked = false) =>
    `<h2>Resolução CVM ${n}${revoked ? " (Revogada)" : ""}</h2>` +
    `<section class="pull-left contentArticle"><p><b>${javaDate}</b></p><p>Ementa ${n}.</p><p>(Publicada no DOU de 01.01.2026)</p></section>`;

  function fakeFetcher(pages: Record<number, string | number>, latest: number) {
    const requested: number[] = [];
    const fetcher: Fetcher = async (url) => {
      if (url.endsWith("/legislacao/resolucoes.html")) return listPage(latest);
      const n = Number(/resol(\d+)\.html$/.exec(url)?.[1]);
      requested.push(n);
      const body = pages[n];
      if (typeof body === "number") throw new HttpError(body);
      if (body === undefined) throw new HttpError(404);
      return body;
    };
    return { fetcher, requested };
  }

  it("walks numbers down, skips missing pages and stops after consecutive old ones", async () => {
    const { fetcher, requested } = fakeFetcher(
      {
        20: page(20, "Wed Dec 23 18:16:00 BRST 2026"),
        19: page(19, "Thu Nov 05 18:00:00 BRST 2026"),
        18: 404,
        17: page(17, "Fri Nov 27 18:00:00 BRST 2026", true),
        16: page(16, "Mon Aug 10 12:00:00 BRT 2026"),
        15: page(15, "Fri Oct 02 12:00:00 BRT 2026"),
        14: page(14, "Mon Aug 03 12:00:00 BRT 2026"),
        13: page(13, "Mon Jul 06 12:00:00 BRT 2026"),
        12: page(12, "Mon Jun 01 12:00:00 BRT 2026"),
      },
      20,
    );

    const norms = await collectCvm(fetcher, "2026-09-25", { stopAfterOlder: 3 });

    expect(norms.map((n) => [n.number, n.status])).toEqual([
      [20, "unknown"],
      [19, "unknown"],
      [17, "revoked"],
      [15, "unknown"],
    ]);
    expect(requested).toEqual([20, 19, 18, 17, 16, 15, 14, 13, 12]);
  });

  it("stops at the page limit", async () => {
    const pages: Record<number, string> = {};
    for (let n = 1; n <= 50; n++) pages[n] = page(n, "Wed Dec 23 18:16:00 BRST 2026");
    const { fetcher, requested } = fakeFetcher(pages, 50);
    await collectCvm(fetcher, "2026-09-25", { maxPages: 5 });
    expect(requested).toHaveLength(5);
  });

  it("fails on server errors instead of skipping them", async () => {
    const { fetcher } = fakeFetcher({ 20: 500 }, 20);
    await expect(collectCvm(fetcher, "2026-09-25")).rejects.toThrow("HTTP 500");
  });
});
