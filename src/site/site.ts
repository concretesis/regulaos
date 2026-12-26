/** Public address of the site, without a trailing slash. Also used by astro.config.mjs. */
export const SITE_URL = "https://regulaos.concretesis.dev";

export const SITE_NAME = "RegulaOS";

/** Absolute URL for a site path such as "/normas/resolucao-bcb-640/". */
export function absoluteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).href;
}
