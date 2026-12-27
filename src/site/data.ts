import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePreviousInstitutions, type InstitutionsSnapshot } from "../collect/institutions.ts";
import { parsePreviousRadar, type RadarSnapshot } from "../collect/radar.ts";
import { parsePreviousSnapshot, type NormsSnapshot } from "../collect/snapshot.ts";

export interface SiteData {
  norms: NormsSnapshot;
  institutions: InstitutionsSnapshot;
  /** Null until the first Receita base is collected; the radar pages then say so. */
  radar: RadarSnapshot | null;
}

function load<T>(path: string, parse: (json: unknown) => T | null): T {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`${path}: arquivo ausente ou ilegível. Rode "npm run collect" antes de gerar o site.`);
  }
  const data = parse(json);
  if (!data) throw new Error(`${path}: formato inesperado. Rode "npm run collect" de novo.`);
  return data;
}

/** Reads the collected files; the build fails rather than publish an empty or broken page. */
export function loadSiteData(dir = "data"): SiteData {
  return {
    norms: load(join(dir, "normas.json"), parsePreviousSnapshot),
    institutions: load(join(dir, "instituicoes.json"), parsePreviousInstitutions),
    radar: existsSync(join(dir, "radar.json")) ? load(join(dir, "radar.json"), parsePreviousRadar) : null,
  };
}
