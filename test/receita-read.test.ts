import { describe, expect, it } from "vitest";
import { readCsvZip } from "../src/collect/receita-read.ts";
import { line, tempDir, writeCsvZip } from "./helpers/zip.ts";

async function readAll(path: string): Promise<string[][]> {
  const rows: string[][] = [];
  for await (const row of readCsvZip(path)) rows.push(row);
  return rows;
}

describe("readCsvZip", () => {
  it("reads quoted, semicolon-separated latin-1 rows from a zip", async () => {
    const path = writeCsvZip(tempDir(), "Cnaes.zip", [line(["6493000", "Administração de consórcios"]), line(["6612601", "Corretoras"])]);
    expect(await readAll(path)).toEqual([
      ["6493000", "Administração de consórcios"],
      ["6612601", "Corretoras"],
    ]);
  });

  it("keeps empty fields, semicolons inside quotes and escaped quotes", async () => {
    const path = writeCsvZip(tempDir(), "x.zip", [line(["a", "", "b;c", 'diz "oi"', ""])]);
    expect(await readAll(path)).toEqual([["a", "", "b;c", 'diz "oi"', ""]]);
  });

  it("drops NUL characters, which break CSV readers (found in Estabelecimentos0 and 3)", async () => {
    const path = writeCsvZip(tempDir(), "x.zip", [`"11111111";"COMPANHIA\u0000 FICTICIA";"02"`]);
    expect(await readAll(path)).toEqual([["11111111", "COMPANHIA FICTICIA", "02"]]);
  });

  it("joins a field that spans two lines", async () => {
    const path = writeCsvZip(tempDir(), "x.zip", ['"11111111";"RUA FICTICIA', 'BLOCO 2";"02"']);
    expect(await readAll(path)).toEqual([["11111111", "RUA FICTICIA\nBLOCO 2", "02"]]);
  });

  it("keeps CNPJ roots as text, with leading zeros and letters (alphanumeric CNPJ)", async () => {
    const path = writeCsvZip(tempDir(), "x.zip", [line(["00123456", "1"]), line(["12ABC345", "1"])]);
    const rows = await readAll(path);
    expect(rows.map((r) => r[0])).toEqual(["00123456", "12ABC345"]);
  });

  it("rejects a file that is not a zip", async () => {
    const dir = tempDir();
    const { writeFileSync } = await import("node:fs");
    writeFileSync(`${dir}/broken.zip`, "<html>erro</html>");
    await expect(readAll(`${dir}/broken.zip`)).rejects.toThrow("não é um arquivo zip");
  });
});
