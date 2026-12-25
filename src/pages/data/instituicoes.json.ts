import type { APIRoute } from "astro";
import { loadSiteData } from "../../site/data.ts";

// Published with the page, so the next daily run can start from the last good collection.
export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(loadSiteData().institutions, null, 2)}\n`, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
