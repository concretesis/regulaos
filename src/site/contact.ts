export const CONTACT_EMAIL = "contato@concretesis.dev";

/** mailto link with its own subject, so each kind of interest can be counted in the inbox. */
export function mailto(subject: string, body?: string): string {
  const params = [`subject=${encodeURIComponent(subject)}`];
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}?${params.join("&")}`;
}
