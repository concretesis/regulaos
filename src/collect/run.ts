import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { collectBcb } from "./bcb.ts";
import { collectCvm } from "./cvm.ts";
import { createFetcher } from "./http.ts";
import { attempt, buildSnapshot, parsePreviousSnapshot } from "./snapshot.ts";
import { subtractDays, toSaoPauloDate } from "./dates.ts";

const OUTPUT = "data/normas.json";
const WINDOW_DAYS = 90;

function readPrevious() {
  if (!existsSync(OUTPUT)) return null;
  try {
    const previous = parsePreviousSnapshot(JSON.parse(readFileSync(OUTPUT, "utf8")));
    if (!previous) console.warn(`${OUTPUT}: formato desconhecido, ignorado`);
    return previous;
  } catch {
    console.warn(`${OUTPUT}: não foi possível ler, ignorado`);
    return null;
  }
}

const now = new Date();
const since = subtractDays(toSaoPauloDate(now), WINDOW_DAYS);
const fetcher = createFetcher({ userAgent: "RegulaOS/0.1 (public data portal)" });

const snapshot = buildSnapshot({
  now,
  windowDays: WINDOW_DAYS,
  previous: readPrevious(),
  results: {
    bcb: await attempt(() => collectBcb(fetcher, since)),
    cvm: await attempt(() => collectCvm(fetcher, since)),
  },
});

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`);

console.log(`Normas desde ${snapshot.since}: ${snapshot.norms.length}`);
for (const source of snapshot.sources) {
  const state = source.ok ? "ok" : `FALHOU (${source.error}); dados de ${source.lastSuccessAt ?? "nenhuma coleta"}`;
  console.log(`- ${source.id}: ${source.count} normas, ${state}`);
}
