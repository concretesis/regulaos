import { defineConfig } from "astro/config";
import { SITE_URL } from "./src/site/site.ts";

// Static site built from data/*.json, which `npm run collect` writes.
export default defineConfig({
  output: "static",
  site: SITE_URL,
  trailingSlash: "ignore",
});
