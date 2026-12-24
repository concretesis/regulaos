import { defineConfig } from "astro/config";

// Static site built from data/*.json, which `npm run collect` writes.
export default defineConfig({
  output: "static",
});
