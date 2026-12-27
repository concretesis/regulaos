import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { buildRadarSnapshot, parsePreviousRadar, readRadar, type RadarFiles, type RadarResult } from "./radar.ts";
import { downloadFiles, latestCompetence, listFolder, parseListing, radarFiles, RADAR_FILES } from "./receita-files.ts";
import { failureMessage } from "./types.ts";

/**
 * Monthly radar collection. Runs every day but only downloads when the Receita publishes a
 * new base (about 7.5 GB). On failure it keeps the last good base and records the error, and
 * it always exits 0, so the norms and institutions are still published.
 *
 *   npm run collect:radar                         # checks the Receita and collects if needed
 *   npm run collect:radar -- --files DIR --competence 2026-12   # local test with files on disk
 */
const OUTPUT = "data/radar.json";

const { values } = parseArgs({
  options: { files: { type: "string" }, competence: { type: "string" }, force: { type: "boolean", default: false } },
});

function readPrevious() {
  if (!existsSync(OUTPUT)) return null;
  try {
    return parsePreviousRadar(JSON.parse(readFileSync(OUTPUT, "utf8")));
  } catch {
    return null;
  }
}

function filesIn(dir: string): RadarFiles {
  const at = (name: string) => join(dir, name);
  const list = (prefix: string) => RADAR_FILES.filter((f) => f.startsWith(prefix)).map(at);
  return {
    establishments: list("Estabelecimentos"),
    companies: list("Empresas"),
    partners: list("Socios"),
    cnaes: at("Cnaes.zip"),
    natures: at("Naturezas.zip"),
    cities: at("Municipios.zip"),
  };
}

const previous = readPrevious();
let result: RadarResult | null = null;
let downloadDir: string | null = null;

try {
  if (values.files) {
    if (!values.competence) throw new Error("Com --files, informe --competence AAAA-MM");
    result = { ok: true, value: { competence: values.competence, filesUpdatedAt: null, data: await readRadar(filesIn(values.files)) } };
  } else {
    const competence = latestCompetence(parseListing(await listFolder("")));
    if (!competence) throw new Error("Nenhuma base encontrada na Receita");
    if (!values.force && previous?.source.ok && previous.competence === competence) {
      console.log(`Radar: base ${competence} da Receita já coletada; nada a fazer.`);
    } else {
      const { files, updatedAt } = radarFiles(parseListing(await listFolder(`${competence}/`)));
      downloadDir = mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), "receita-"));
      const gigabytes = files.reduce((sum, f) => sum + f.size, 0) / 1e9;
      console.log(`Radar: baixando a base ${competence} (${files.length} arquivos, ${gigabytes.toFixed(1)} GB)`);
      const started = Date.now();
      await downloadFiles(competence, files, downloadDir);
      console.log(`Radar: download em ${Math.round((Date.now() - started) / 60_000)} min; lendo os arquivos`);
      result = { ok: true, value: { competence, filesUpdatedAt: updatedAt, data: await readRadar(filesIn(downloadDir)) } };
    }
  }
} catch (error) {
  // File-system errors carry local paths; publish a plain message instead.
  const local = error instanceof Error && "code" in error && typeof error.code === "string" && error.code.startsWith("E");
  result = { ok: false, error: local ? "Arquivo da Receita ausente ou ilegível" : failureMessage(error) };
} finally {
  if (downloadDir) rmSync(downloadDir, { recursive: true, force: true });
}

if (result) {
  const snapshot = buildRadarSnapshot({ now: new Date(), result, previous });
  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, `${JSON.stringify(snapshot)}\n`);
  const main = snapshot.companies.filter((c) => c.group === "main").length;
  const state = snapshot.source.ok ? "ok" : `FALHOU (${snapshot.source.error}); dados de ${snapshot.competence ?? "nenhuma base"}`;
  console.log(`Radar: base ${snapshot.competence ?? "—"}, ${main} empresas nos CNAEs principais, ${snapshot.companies.length - main} nos ambíguos; ${state}`);
}
