import { getViteConfig } from "astro/config";

// Lets tests render .astro components with Astro's container API.
export default getViteConfig({ test: { include: ["test/**/*.test.ts"] } });
