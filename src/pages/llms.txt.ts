import type { APIRoute } from "astro";
import { loadSiteData } from "../site/data.ts";
import { renderLlms } from "../site/discovery.ts";
import { sitePages } from "../site/routes.ts";

export const GET: APIRoute = () => {
  const data = loadSiteData();
  return new Response(renderLlms({ norms: data.norms, pages: sitePages(data).filter((p) => p.main), radar: data.radar }), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
