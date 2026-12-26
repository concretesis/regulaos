import type { APIRoute } from "astro";
import { loadSiteData } from "../site/data.ts";
import { renderSitemap } from "../site/discovery.ts";
import { sitePages } from "../site/routes.ts";

export const GET: APIRoute = () =>
  new Response(renderSitemap(sitePages(loadSiteData())), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
