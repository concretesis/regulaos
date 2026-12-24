const TIME_ZONE = "America/Sao_Paulo";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar day (YYYY-MM-DD) of an instant, in São Paulo. */
export function toSaoPauloDate(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid date: ${String(input)}`);
  return dayFormatter.format(date);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The same CVM page prints its date as "Wed Dec 23 18:16:00 BRST 2026" to some
 * clients (curl) and as "23/12/2026" to others (Node's fetch). The zone label
 * is unreliable (Brazil has had no daylight saving time since 2019), so only
 * the calendar day is kept.
 */
export function parseCvmDate(text: string): string {
  let day: number, month: number, year: number;
  const java = /^\s*[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{1,2}) \d{2}:\d{2}:\d{2} [A-Z]{2,5} (\d{4})\s*$/.exec(text);
  const brazilian = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(text);
  if (java) {
    [day, month, year] = [Number(java[2]), MONTHS.indexOf(java[1] ?? "") + 1, Number(java[3])];
  } else if (brazilian) {
    [day, month, year] = [Number(brazilian[1]), Number(brazilian[2]), Number(brazilian[3])];
  } else {
    throw new Error(`Unexpected CVM date: ${text}`);
  }
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const check = new Date(`${iso}T00:00:00Z`);
  if (month < 1 || Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== iso) {
    throw new Error(`Unexpected CVM date: ${text}`);
  }
  return iso;
}

/** Subtracts whole days from a YYYY-MM-DD date. */
export function subtractDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid day: ${day}`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}
