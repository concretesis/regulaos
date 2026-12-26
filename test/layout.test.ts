import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import Base from "../src/layouts/Base.astro";

async function render(props: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Base, { props, slots: { default: "<p>conteúdo</p>" } });
}

describe("Base layout", () => {
  it("writes the canonical URL, Open Graph and Twitter tags for the page", async () => {
    const html = await render({
      title: "Resolução BCB nº 640, de 23 de dezembro de 2026 — RegulaOS",
      description: "Altera a Resolução BCB nº 15.",
      path: "/normas/resolucao-bcb-640/",
      ogType: "article",
    });
    expect(html).toContain('<link rel="canonical" href="https://regulaos.concretesis.dev/normas/resolucao-bcb-640/">');
    expect(html).toContain('<meta property="og:url" content="https://regulaos.concretesis.dev/normas/resolucao-bcb-640/">');
    expect(html).toContain('<meta property="og:type" content="article">');
    expect(html).toContain('<meta property="og:image" content="https://regulaos.concretesis.dev/og.png">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).not.toContain('name="robots"');
  });

  it("writes each JSON-LD object without breaking out of the script tag", async () => {
    const html = await render({
      title: "t",
      description: "d",
      path: "/",
      jsonLd: [{ "@type": "Thing", name: "</script><b>x" }],
    });
    expect(html).toContain('<script type="application/ld+json">');
    expect(html).not.toContain("</script><b>");
    expect(html).toContain("\\u003c/script>");
  });

  it("keeps the 404 page out of search results, without a canonical", async () => {
    const html = await render({ title: "t", description: "d", path: "/404.html", noindex: true });
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).not.toContain('rel="canonical"');
  });
});
