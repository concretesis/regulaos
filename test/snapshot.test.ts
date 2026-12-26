import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  archiveSince,
  attempt,
  buildSnapshot,
  parsePreviousSnapshot,
  recentNorms,
  type NormsSnapshot,
} from "../src/collect/snapshot.ts";
import { HttpError, type Norm } from "../src/collect/types.ts";

const NOW = new Date("2026-12-24T12:00:00Z"); // 09:00 in São Paulo

function norm(overrides: Partial<Norm>): Norm {
  return {
    id: "resolucao-cmn-1",
    source: "CMN",
    type: "Resolução CMN",
    number: 1,
    date: "2026-12-01",
    summary: "Dispõe sobre teste.",
    status: "not_revoked",
    url: "https://example.test/1",
    ...overrides,
  };
}

const bcbNorm = norm({ id: "resolucao-cmn-5361", number: 5361, date: "2026-12-23" });
const cvmNorm = norm({
  id: "resolucao-cvm-254",
  source: "CVM",
  type: "Resolução CVM",
  number: 254,
  date: "2026-12-23",
  status: "unknown",
});

function previousSnapshot(norms: Norm[]): NormsSnapshot {
  return buildSnapshot({
    now: new Date("2026-12-23T12:00:00Z"),
    windowDays: 90,
    previous: null,
    results: { bcb: { ok: true, norms: norms.filter((n) => n.source !== "CVM") }, cvm: { ok: true, norms: norms.filter((n) => n.source === "CVM") } },
  });
}

describe("buildSnapshot", () => {
  it("records the window, the collection time and each source's status", () => {
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous: null,
      results: { bcb: { ok: true, norms: [bcbNorm] }, cvm: { ok: true, norms: [cvmNorm] } },
    });

    expect(snapshot.generatedAt).toBe("2026-12-24T12:00:00.000Z");
    expect(snapshot.since).toBe("2026-09-25");
    expect(snapshot.windowDays).toBe(90);
    expect(snapshot.sources).toEqual([
      expect.objectContaining({ id: "bcb", ok: true, lastAttemptAt: snapshot.generatedAt, lastSuccessAt: snapshot.generatedAt, error: null, count: 1 }),
      expect.objectContaining({ id: "cvm", ok: true, lastSuccessAt: snapshot.generatedAt, error: null, count: 1 }),
    ]);
  });

  it("sorts norms newest first, then by source and number", () => {
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous: null,
      results: {
        bcb: {
          ok: true,
          norms: [
            norm({ id: "a", number: 1, date: "2026-11-01" }),
            norm({ id: "b", number: 3, date: "2026-12-23", source: "BCB", type: "Resolução BCB" }),
            norm({ id: "c", number: 2, date: "2026-12-23" }),
          ],
        },
        cvm: { ok: true, norms: [cvmNorm] },
      },
    });
    expect(snapshot.norms.map((n) => n.id)).toEqual(["b", "c", "resolucao-cvm-254", "a"]);
  });

  it("replaces archived data with today's data for a source that worked, so revocations are never stale", () => {
    const previous = previousSnapshot([bcbNorm, cvmNorm]);
    const revokedToday = { ...bcbNorm, status: "revoked" as const };
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous,
      results: { bcb: { ok: true, norms: [revokedToday] }, cvm: { ok: true, norms: [cvmNorm] } },
    });
    expect(snapshot.norms.find((n) => n.id === bcbNorm.id)).toEqual({
      ...revokedToday,
      updatedAt: "2026-12-24",
      checkedAt: "2026-12-24T12:00:00.000Z",
    });
  });

  it("keeps the day of the last real change when nothing changed", () => {
    const previous = previousSnapshot([bcbNorm, cvmNorm]);
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous,
      results: { bcb: { ok: true, norms: [bcbNorm] }, cvm: { ok: true, norms: [cvmNorm] } },
    });
    const kept = snapshot.norms.find((n) => n.id === bcbNorm.id);
    expect(kept?.updatedAt).toBe("2026-12-23");
    expect(kept?.checkedAt).toBe("2026-12-24T12:00:00.000Z");
  });

  it("keeps an archived norm the source no longer returned, with the date it was last checked", () => {
    const previous = previousSnapshot([bcbNorm, cvmNorm]);
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous,
      results: { bcb: { ok: true, norms: [] }, cvm: { ok: true, norms: [cvmNorm] } },
    });
    expect(snapshot.norms.find((n) => n.id === bcbNorm.id)?.checkedAt).toBe("2026-12-23T12:00:00.000Z");
  });

  it("keeps the last good data of a failed source and says so", () => {
    const previous = previousSnapshot([bcbNorm, cvmNorm]);
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous,
      results: { bcb: { ok: true, norms: [bcbNorm] }, cvm: { ok: false, error: "HTTP 500" } },
    });

    expect(snapshot.norms.find((n) => n.id === "resolucao-cvm-254")?.checkedAt).toBe("2026-12-23T12:00:00.000Z");
    expect(snapshot.sources[1]).toEqual(
      expect.objectContaining({
        id: "cvm",
        ok: false,
        error: "HTTP 500",
        lastAttemptAt: "2026-12-24T12:00:00.000Z",
        lastSuccessAt: "2026-12-23T12:00:00.000Z",
        count: 1,
      }),
    );
  });

  it("keeps norms older than the window in the archive, but counts only the window", () => {
    const old = { ...cvmNorm, id: "resolucao-cvm-200", number: 200, date: "2026-06-01" };
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous: previousSnapshot([cvmNorm, old]),
      results: { bcb: { ok: true, norms: [] }, cvm: { ok: false, error: "HTTP 500" } },
    });
    expect(snapshot.norms.map((n) => n.id)).toEqual(["resolucao-cvm-254", "resolucao-cvm-200"]);
    expect(snapshot.sources[1]?.count).toBe(1);
    expect(recentNorms(snapshot).map((n) => n.id)).toEqual(["resolucao-cvm-254"]);
  });

  it("shows no data, not invented data, when a source never worked", () => {
    const snapshot = buildSnapshot({
      now: NOW,
      windowDays: 90,
      previous: null,
      results: { bcb: { ok: false, error: "HTTP 500" }, cvm: { ok: true, norms: [cvmNorm] } },
    });
    expect(snapshot.norms.map((n) => n.id)).toEqual([cvmNorm.id]);
    expect(snapshot.sources[0]).toEqual(
      expect.objectContaining({ id: "bcb", ok: false, lastSuccessAt: null, count: 0 }),
    );
  });
});

describe("archiveSince", () => {
  it("reaches back to the oldest archived norm of the source, so its status is checked again", () => {
    const old = { ...cvmNorm, id: "resolucao-cvm-200", number: 200, date: "2026-06-01" };
    const previous = previousSnapshot([bcbNorm, cvmNorm, old]);
    expect(archiveSince(previous, "cvm", "2026-09-25")).toBe("2026-06-01");
    expect(archiveSince(previous, "bcb", "2026-09-25")).toBe("2026-09-25");
    expect(archiveSince(null, "cvm", "2026-09-25")).toBe("2026-09-25");
  });
});

describe("parsePreviousSnapshot", () => {
  it("accepts a snapshot it produced", () => {
    const previous = previousSnapshot([bcbNorm, cvmNorm]);
    expect(parsePreviousSnapshot(JSON.parse(JSON.stringify(previous)))).toEqual(previous);
  });

  it("upgrades a version 1 snapshot, which had no change or check dates", () => {
    const v1 = {
      schemaVersion: 1,
      generatedAt: "2026-12-23T12:00:00.000Z",
      windowDays: 90,
      since: "2026-09-24",
      sources: [
        { id: "bcb", name: "BCB", ok: true, lastAttemptAt: "2026-12-23T12:00:00.000Z", lastSuccessAt: "2026-12-23T12:00:00.000Z", error: null, count: 1 },
        { id: "cvm", name: "CVM", ok: false, lastAttemptAt: "2026-12-23T12:00:00.000Z", lastSuccessAt: "2026-12-20T12:00:00.000Z", error: "HTTP 500", count: 1 },
      ],
      norms: [bcbNorm, cvmNorm],
    };
    const upgraded = parsePreviousSnapshot(v1);
    expect(upgraded?.schemaVersion).toBe(2);
    expect(upgraded?.norms).toEqual([
      { ...bcbNorm, updatedAt: "2026-12-23", checkedAt: "2026-12-23T12:00:00.000Z" },
      { ...cvmNorm, updatedAt: "2026-12-23", checkedAt: "2026-12-20T12:00:00.000Z" },
    ]);
  });

  it("returns null for anything else", () => {
    expect(parsePreviousSnapshot({ hello: "world" })).toBeNull();
    expect(parsePreviousSnapshot(null)).toBeNull();
  });
});

describe("attempt", () => {
  it("wraps success and failure without leaking long messages", async () => {
    await expect(attempt(async () => [bcbNorm])).resolves.toEqual({ ok: true, norms: [bcbNorm] });
    await expect(attempt(async () => { throw new HttpError(503); })).resolves.toEqual({ ok: false, error: "HTTP 503" });
    await expect(
      attempt(async () => { z.object({ a: z.string() }).parse({}); return []; }),
    ).resolves.toEqual({ ok: false, error: "Resposta em formato inesperado" });
    const long = await attempt(async () => { throw new Error("x".repeat(500)); });
    expect(long.ok === false && long.error.length).toBeLessThanOrEqual(200);
  });
});
