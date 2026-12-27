/**
 * When the daily collection is scheduled. The cron must be the one in
 * .github/workflows/publish.yml (test/schedule.test.ts checks it), and every page that mentions
 * the time uses the texts below. Brasília has no daylight saving time since 2019: UTC−3.
 * The minute is off the hour because GitHub delays scheduled runs at the start of each hour.
 */
export const PUBLISH_CRON = "17 10 * * *";

const BRASILIA_OFFSET_HOURS = -3;

/** "17 10 * * *" (UTC) → "7h17" (Brasília). */
export function scheduleTime(cron: string): string {
  const [minute = "0", hour = "0"] = cron.split(" ");
  const local = (Number(hour) + BRASILIA_OFFSET_HOURS + 24) % 24;
  return Number(minute) === 0 ? `${local}h` : `${local}h${minute.padStart(2, "0")}`;
}

/** "todo dia às 7h17 de Brasília" */
export const SCHEDULE_SHORT = `todo dia às ${scheduleTime(PUBLISH_CRON)} de Brasília`;

/** For pages that explain the time shown next to each section. */
export const SCHEDULE_NOTE = `A coleta agendada começa ${SCHEDULE_SHORT}. O GitHub, onde ela roda, às vezes atrasa o início, e há coletas feitas à mão em outros horários: cada seção mostra a data e a hora da coleta real.`;
