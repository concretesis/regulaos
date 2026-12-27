import { describe, expect, it } from "vitest";
import { radarView } from "../src/site/radar.ts";
import { RADAR_LIST_COLUMNS, radarListCsv } from "../src/site/radar-list.ts";
import { entry, institutions, radar } from "./helpers/radar.ts";

const december = entry({ cnpj: "81111111000100", root: "81111111", opened: "2026-12-02", uf: "RJ", name: "DEZEMBRO; A \"FICTICIA\" LTDA", capital: 0 });
const decemberSp = entry({ cnpj: "82222222000100", root: "82222222", opened: "2026-12-10", uf: "SP", cnae: "6421200", name: "DEZEMBRO B FICTICIA SA", partners: { companies: [{ name: "HOLDING FICTICIA SA", cnpj: "99999999000100" }], people: 3, foreign: 0 } });
const november = entry({ cnpj: "71111111000100", root: "71111111", opened: "2026-11-20", name: "NOVEMBRO FICTICIA LTDA" });
const listed = entry({ cnpj: "84444444000100", root: "84444444", opened: "2026-12-05", name: "AUTORIZADA FICTICIA SA" });
const generic = entry({ cnpj: "85555555000100", root: "85555555", opened: "2026-12-06", group: "ambiguous", cnae: "6619399", name: "GENERICA FICTICIA SA" });

const view = radarView({
  radar: radar([december, decemberSp, november, listed, generic], { cnaeNames: { "6493000": "Administração de consórcios", "6421200": "Bancos comerciais" } }),
  institutions: institutions([{ cnpj: "84444444", type: "Banco", uf: "SP", firstSeen: "2026-12-26" }]),
})!;

function rows(csv: string): string[] {
  return csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
}

describe("radar list (CSV)", () => {
  it("starts with a BOM and the fixed header, separated by semicolons", () => {
    const csv = radarListCsv(view);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(rows(csv)[0]).toBe(RADAR_LIST_COLUMNS.join(";"));
  });

  it("has no column for addresses, phones, e-mails or natural-person partners' names", () => {
    expect(RADAR_LIST_COLUMNS.join(" ")).not.toMatch(/endereço|telefone|e-mail|cpf|nome do sócio/i);
  });

  it("brings the main list of the base month by default, newest first, without BCB matches or generic CNAEs", () => {
    const [first, second, ...rest] = rows(radarListCsv(view)).slice(1);
    expect(first?.startsWith("DEZEMBRO B FICTICIA SA;")).toBe(true);
    expect(second?.startsWith('"DEZEMBRO; A ""FICTICIA"" LTDA";')).toBe(true);
    expect(rest).toEqual([]);
  });

  it("filters by month, by the whole window, by segment and by state", () => {
    expect(rows(radarListCsv(view, { month: "2026-11" }))).toHaveLength(2);
    expect(rows(radarListCsv(view, { month: "all" }))).toHaveLength(4);
    expect(rows(radarListCsv(view, { segments: ["bancos"] }))).toHaveLength(2);
    expect(rows(radarListCsv(view, { ufs: ["rj"] }))).toHaveLength(2);
  });

  it("writes the facts of each company, the signal, the BCB label and the dates of both sources", () => {
    const line = rows(radarListCsv(view, { ufs: ["SP"] }))[1]!.split(";");
    const cell = (column: string) => line[RADAR_LIST_COLUMNS.indexOf(column as (typeof RADAR_LIST_COLUMNS)[number])];
    expect(cell("CNPJ")).toBe("82.222.222/0001-00");
    expect(cell("CNAE principal")).toBe("6421-2/00");
    expect(cell("Aberta em")).toBe("10/12/2026");
    expect(cell("Capital social (R$)")).toBe("1500000,00");
    expect(cell("Sócios pessoa jurídica")).toBe("HOLDING FICTICIA SA (99.999.999/0001-00)");
    expect(cell("Sócios pessoa física (número)")).toBe("3");
    expect(cell("Sinal")).toBe("forte");
    expect(cell("Situação no BCB")).toBe("sem autorização encontrada na coleta de 28/12/2026");
    expect(cell("Base da Receita")).toBe("13/12/2026");
    expect(cell("Coleta do BCB")).toBe("28/12/2026");
    const weak = rows(radarListCsv(view, { ufs: ["RJ"] }))[1]!;
    expect(weak).toContain(";fraco;");
  });
});
