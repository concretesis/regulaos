import type { APIRoute } from "astro";
import { loadSiteData } from "../../site/data.ts";

// /data/radar.json, published only once a Receita base exists: before that the daily run gets
// a 404 and starts the radar from scratch, as it does with the other files.
export function getStaticPaths() {
  return loadSiteData().radar ? [{ params: { file: "radar" } }] : [];
}

export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(loadSiteData().radar)}\n`, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
