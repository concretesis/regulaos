import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PUBLISH_CRON, scheduleTime } from "../src/site/schedule.ts";

const root = join(import.meta.dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe("collection schedule", () => {
  it("is the cron the publish workflow runs", () => {
    const workflow = readFileSync(join(root, ".github/workflows/publish.yml"), "utf8");
    const crons = [...workflow.matchAll(/cron:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(crons).toEqual([PUBLISH_CRON]);
  });

  it("turns the UTC cron into Brasília time", () => {
    expect(scheduleTime("17 10 * * *")).toBe("7h17");
    expect(scheduleTime("0 10 * * *")).toBe("7h");
    expect(scheduleTime("30 1 * * *")).toBe("22h30");
  });

  it("is not written by hand anywhere else in the site", () => {
    const offenders = files(join(root, "src"))
      .filter((path) => !path.endsWith("schedule.ts"))
      .filter((path) => /\b\d{1,2}h(\d{2})? de Brasília/.test(readFileSync(path, "utf8")));
    expect(offenders).toEqual([]);
  });
});
