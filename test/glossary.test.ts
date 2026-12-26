import { describe, expect, it } from "vitest";
import type { NormStatus } from "../src/collect/types.ts";
import { statusLabel } from "../src/site/format.ts";
import { GLOSSARY, glossaryPath, statusTerm, termForTheme } from "../src/site/glossary.ts";
import { THEMES } from "../src/site/themes.ts";

const terms = GLOSSARY.flatMap((g) => g.terms);
const OFFICIAL_HOSTS = ["www.bcb.gov.br", "www.gov.br", "www.planalto.gov.br", "conteudo.cvm.gov.br"];
const STATUSES: NormStatus[] = ["not_revoked", "revoked", "cancelled", "unknown"];

describe("glossary", () => {
  it("gives every term a unique anchor", () => {
    const slugs = terms.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/);
  });

  it("explains every status label the site shows, with the same words", () => {
    for (const status of STATUSES) {
      expect(statusTerm(status).term).toBe(statusLabel(status).label);
    }
  });

  it("explains every theme", () => {
    for (const theme of THEMES) expect(termForTheme(theme.slug)?.theme).toBe(theme.slug);
  });

  it("links each definition to an official source over https", () => {
    for (const t of terms) {
      const url = new URL(t.source.url);
      expect(url.protocol).toBe("https:");
      expect(OFFICIAL_HOSTS).toContain(url.hostname);
      expect(t.source.label.length).toBeGreaterThan(0);
    }
  });

  it("never says a norm is in force", () => {
    for (const t of terms) expect(`${t.term} ${t.definition}`).not.toMatch(/\bvigente/i);
  });

  it("builds anchor links into the glossary page", () => {
    expect(glossaryPath(statusTerm("revoked"))).toBe("/glossario/#revogada");
  });
});
