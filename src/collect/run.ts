import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { collectBcb } from "./bcb.ts";
import { collectCvm } from "./cvm.ts";
import { createFetcher } from "./http.ts";
import {
  buildInstitutionsSnapshot,
  collectInstitutions,
  countInstitutions,
  parsePreviousInstitutions,
  type PanoramaResult,
} from "./institutions.ts";
import { archiveSince, attempt, buildSnapshot, parsePreviousSnapshot } from "./snapshot.ts";
import { subtractDays, toSaoPauloDate } from "./dates.ts";
import { failureMessage } from "./types.ts";

const NORMS_OUTPUT = "data/normas.json";
const INSTITUTIONS_OUTPUT = "data/instituicoes.json";
const WINDOW_DAYS = 90;

function readPrevious<T>(path: string, parse: (json: unknown) => T | null): T | null {
  if (!existsSync(path)) return null;
  try {
    const previous = parse(JSON.parse(readFileSync(path, "utf8")));
    if (!previous) console.warn(`${path}: formato desconhecido, ignorado`);
    return previous;
  } catch {
    console.warn(`${path}: não foi possível ler, ignorado`);
    return null;
  }
}

function write(path: string, data: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

const now = new Date();
const since = subtractDays(toSaoPauloDate(now), WINDOW_DAYS);
const fetcher = createFetcher({ userAgent: "RegulaOS/0.1 (public data portal)" });

// The published file is a permanent archive: every norm ever collected stays, and the
// collectors reach back to the oldest one so its status is read again every day.
const previousNorms = readPrevious(NORMS_OUTPUT, parsePreviousSnapshot);
const norms = buildSnapshot({
  now,
  windowDays: WINDOW_DAYS,
  previous: previousNorms,
  results: {
    bcb: await attempt(() => collectBcb(fetcher, archiveSince(previousNorms, "bcb", since))),
    cvm: await attempt(() => collectCvm(fetcher, archiveSince(previousNorms, "cvm", since))),
  },
});
write(NORMS_OUTPUT, norms);

console.log(`Normas no arquivo: ${norms.norms.length}; desde ${norms.since}: ${norms.sources.reduce((t, s) => t + s.count, 0)}`);
for (const source of norms.sources) {
  const state = source.ok ? "ok" : `FALHOU (${source.error}); dados de ${source.lastSuccessAt ?? "nenhuma coleta"}`;
  console.log(`- ${source.id}: ${source.count} normas, ${state}`);
}

let panorama: PanoramaResult;
try {
  panorama = { ok: true, value: countInstitutions(await collectInstitutions(fetcher)) };
} catch (error) {
  panorama = { ok: false, error: failureMessage(error) };
}
const institutions = buildInstitutionsSnapshot({
  now,
  result: panorama,
  previous: readPrevious(INSTITUTIONS_OUTPUT, parsePreviousInstitutions),
});
write(INSTITUTIONS_OUTPUT, institutions);

const { source, panorama: counts } = institutions;
const state = source.ok ? "ok" : `FALHOU (${source.error}); dados de ${source.lastSuccessAt ?? "nenhuma coleta"}`;
console.log(
  `Instituições: ${counts ? `${counts.total} em ${counts.byType.length} tipos e ${counts.byState.length} estados` : "sem dados"}, ${state}`,
);
