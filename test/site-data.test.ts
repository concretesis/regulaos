import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildInstitutionsSnapshot } from "../src/collect/institutions.ts";
import { buildSnapshot } from "../src/collect/snapshot.ts";
import { loadSiteData } from "../src/site/data.ts";

const NOW = new Date("2026-12-24T12:00:00Z");

function dirWith(files: Record<string, unknown>): string {
  const dir = mkdtempSync(join(tmpdir(), "regulaos-"));
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), JSON.stringify(body));
  return dir;
}

const norms = buildSnapshot({
  now: NOW,
  windowDays: 90,
  previous: null,
  results: { bcb: { ok: true, norms: [] }, cvm: { ok: true, norms: [] } },
});
const institutions = buildInstitutionsSnapshot({
  now: NOW,
  result: { ok: true, value: [] },
  previous: null,
});

describe("loadSiteData", () => {
  it("reads both collected files", () => {
    const data = loadSiteData(dirWith({ "normas.json": norms, "instituicoes.json": institutions }));
    expect(data.norms.generatedAt).toBe(NOW.toISOString());
    expect(data.institutions.source.ok).toBe(true);
    expect(data.radar).toBeNull();
  });

  it("builds without the radar until the first Receita base, but not with a broken one", () => {
    expect(() => loadSiteData(dirWith({ "normas.json": norms, "instituicoes.json": institutions, "radar.json": { x: 1 } }))).toThrow(
      /radar\.json: formato inesperado/,
    );
  });

  it("stops the build when a file is missing", () => {
    expect(() => loadSiteData(dirWith({ "normas.json": norms }))).toThrow(/instituicoes\.json.*npm run collect/);
  });

  it("stops the build when a file has an unknown format", () => {
    expect(() => loadSiteData(dirWith({ "normas.json": { x: 1 }, "instituicoes.json": institutions }))).toThrow(
      /normas\.json: formato inesperado/,
    );
  });
});
