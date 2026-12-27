import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parsePreviousInstitutions } from "./institutions.ts";
import { decrypt } from "./radar-vault.ts";
import { parsePreviousRadar } from "./radar.ts";
import { radarView } from "../site/radar.ts";
import { radarListCsv, selectRadarList, type RadarListOptions } from "../site/radar-list.ts";

/**
 * Writes the radar list asked for by e-mail, from data already collected (docs/lista-do-radar.md):
 *   npm run radar:list -- --cofre radar.json.cofre --instituicoes instituicoes.json \
 *     [--mes 2026-12|todos] [--segmento consorcios,bancos] [--uf SP,RJ] [--saida lista.csv]
 * With --cofre, the key comes from RADAR_EXPORT_KEY. Prints only counts, never names.
 */
const { values } = parseArgs({
  options: {
    cofre: { type: "string" },
    radar: { type: "string" },
    instituicoes: { type: "string", default: "data/instituicoes.json" },
    mes: { type: "string" },
    segmento: { type: "string" },
    uf: { type: "string" },
    saida: { type: "string", default: "lista-do-radar.csv" },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

let raw: Buffer;
if (values.cofre) {
  const key = process.env.RADAR_EXPORT_KEY ?? "";
  if (!key) fail("Defina RADAR_EXPORT_KEY no terminal antes de abrir o cofre (veja docs/lista-do-radar.md).");
  raw = decrypt(readFileSync(values.cofre), key);
} else if (values.radar) {
  raw = readFileSync(values.radar);
} else {
  fail("Informe --cofre (o arquivo baixado do GitHub) ou --radar (um radar.json aberto).");
}

const radar = parsePreviousRadar(JSON.parse(raw.toString("utf8")));
const institutions = parsePreviousInstitutions(JSON.parse(readFileSync(values.instituicoes, "utf8")));
if (!radar) fail("O arquivo do radar não tem o formato esperado.");
if (!institutions) fail("O arquivo de instituições não tem o formato esperado.");
const view = radarView({ radar, institutions });
if (!view) fail("O radar ainda não tem base da Receita.");
if (!view.bcbDay) fail("O arquivo de instituições não tem a lista do BCB: baixe de novo o /data/instituicoes.json do site.");

const list = (text: string | undefined) => text?.split(",").map((s) => s.trim()).filter(Boolean);
const options: RadarListOptions = {
  month: values.mes === "todos" ? "all" : (values.mes ?? view.currentMonth),
  segments: list(values.segmento),
  ufs: list(values.uf),
};
writeFileSync(values.saida, radarListCsv(view, options));
console.log(
  `${selectRadarList(view, options).length} empresas gravadas em ${values.saida} ` +
    `(mês: ${values.mes ?? view.currentMonth}; base da Receita ${view.baseDay}; coleta do BCB ${view.bcbDay}).`,
);
