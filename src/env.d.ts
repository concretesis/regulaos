// Lets TypeScript (and the tests) import .astro files; Astro itself compiles them.
declare module "*.astro" {
  import type { AstroComponentFactory } from "astro/runtime/server/index.js";
  const Component: AstroComponentFactory;
  export default Component;
}
