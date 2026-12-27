import { readFileSync, writeFileSync } from "node:fs";
import { encrypt } from "./radar-vault.ts";

/**
 * Seals data/radar.json for the run artifact: node src/collect/run-radar-vault.ts <in> <out>.
 * The key comes from the RADAR_EXPORT_KEY secret and is never printed.
 */
const [input = "data/radar.json", output = "radar.json.cofre"] = process.argv.slice(2);
const key = process.env.RADAR_EXPORT_KEY ?? "";
if (!key) {
  console.error("RADAR_EXPORT_KEY não definida: o cofre do radar não foi gerado.");
  process.exit(1);
}
writeFileSync(output, encrypt(readFileSync(input), key));
console.log(`Cofre do radar gravado em ${output}.`);
