import { describe, expect, it } from "vitest";
import {
  buildRadarSnapshot,
  parsePreviousRadar,
  readRadar,
  type RadarData,
  type RadarFiles,
  type RadarSnapshot,
} from "../src/collect/radar.ts";
import { line, tempDir, writeCsvZip } from "./helpers/zip.ts";

// Establishment fields: root, order, dv, head office, trade name, status, status date, reason,
// foreign city, country, start date, main CNAE, secondary CNAEs, street type, street, number,
// complement, district, CEP, UF, city, ddd1, phone1, ddd2, phone2, fax ddd, fax, e-mail,
// special status, special status date. All values here are fictitious.
function establishment(root: string, o: { head?: string; status?: string; opened?: string; cnae: string; secondary?: string; uf?: string }) {
  return line([
    root, "0001", "91", o.head ?? "1", "NOME FANTASIA FICTICIO", o.status ?? "02", "20260310", "00", "", "",
    o.opened ?? "20260310", o.cnae, o.secondary ?? "", "RUA", "DAS FLORES FICTICIA", "100", "SALA 1", "CENTRO",
    "01001000", o.uf ?? "SP", "7107", "11", "55550000", "", "", "", "", "contato@exemplo.invalid", "", "",
  ]);
}

function company(root: string, name: string, nature: string, capital: string) {
  return line([root, name, nature, "49", capital, "05", ""]);
}

function partner(root: string, kind: "1" | "2" | "3", name: string, doc: string) {
  return line([root, kind, name, doc, "22", "20260310", "", "***000000**", "", "00", "4"]);
}

function files(): RadarFiles {
  const dir = tempDir();
  return {
    establishments: [
      writeCsvZip(dir, "Estabelecimentos0.zip", [
        establishment("11111111", { cnae: "6493000", secondary: "6619302,4751201,6499999", opened: "20260310" }),
        line(["11111111", "0002", "72", "2", "", "02", "", "", "", "", "20260401", "6493000", "", "", "", "", "", "", "", "RJ", "6001", "", "", "", "", "", "", "", "", ""]),
        establishment("22222222", { cnae: "6493000", status: "08" }),
        establishment("33333333", { cnae: "6619399", uf: "MG" }),
      ]),
      writeCsvZip(dir, "Estabelecimentos1.zip", [
        establishment("44444444", { cnae: "6462000" }),
        establishment("55555555", { cnae: "6436100" }),
        establishment("66666666", { cnae: "6612601", status: "2", opened: "20190105" }),
        establishment("12ABC345", { cnae: "6437900", uf: "RS" }),
      ]),
    ],
    companies: [
      writeCsvZip(dir, "Empresas0.zip", [
        company("11111111", "CONSORCIOS FICTICIOS LTDA", "2062", "1.500.000,00"),
        company("33333333", "PAGAMENTOS FICTICIOS SA", "2054", "250000,00"),
        company("44444444", "HOLDING FICTICIA LTDA", "2062", "10,00"),
      ]),
      writeCsvZip(dir, "Empresas1.zip", [
        company("55555555", "FULANA DE TAL", "2135", "5000,00"),
        company("66666666", "CORRETORA FICTICIA SA", "2054", ""),
        company("12ABC345", "MICROCREDITO FICTICIO LTDA", "2062", "100000,00"),
      ]),
    ],
    partners: [
      writeCsvZip(dir, "Socios0.zip", [
        partner("11111111", "1", "HOLDING FICTICIA SA", "99999999"),
        partner("11111111", "2", "BELTRANA DE TAL", "***123456**"),
        partner("11111111", "2", "CICLANO DE TAL", "***654321**"),
        partner("11111111", "3", "FOREIGN PERSON FICTICIA", ""),
        partner("55555555", "2", "FULANA DE TAL", "***111111**"),
      ]),
    ],
    cnaes: writeCsvZip(dir, "Cnaes.zip", [
      line(["6493000", "Administração de consórcios para aquisição de bens e direitos"]),
      line(["6619302", "Correspondentes de instituições financeiras"]),
      line(["6499999", "Outras atividades de serviços financeiros não especificadas anteriormente"]),
      line(["4751201", "Comércio varejista especializado de equipamentos e suprimentos de informática"]),
      line(["6619399", "Outras atividades auxiliares dos serviços financeiros não especificadas anteriormente"]),
      line(["6612601", "Corretoras de títulos e valores mobiliários"]),
      line(["6437900", "Sociedades de crédito ao microempreendedor"]),
    ]),
    natures: writeCsvZip(dir, "Naturezas.zip", [
      line(["2062", "Sociedade Empresária Limitada"]),
      line(["2054", "Sociedade Anônima Fechada"]),
      line(["2135", "Empresário (Individual)"]),
    ]),
    cities: writeCsvZip(dir, "Municipios.zip", [line(["7107", "SAO PAULO"]), line(["6001", "RIO DE JANEIRO"])]),
  };
}

describe("readRadar", () => {
  it("keeps active head offices in the radar CNAEs, without individual entrepreneurs", async () => {
    const data = await readRadar(files());
    expect(data.companies.map((c) => [c.root, c.group]).sort()).toEqual([
      ["11111111", "main"],
      ["12ABC345", "main"],
      ["33333333", "ambiguous"],
      ["66666666", "main"],
    ]);
  });

  it("accepts the status with or without the leading zero (the base writes 02)", async () => {
    const data = await readRadar(files());
    expect(data.companies.find((c) => c.root === "66666666")?.opened).toBe("2019-01-05");
  });

  it("builds the full CNPJ, dates, capital and only the financial secondary CNAEs", async () => {
    const a = (await readRadar(files())).companies.find((c) => c.root === "11111111");
    expect(a).toMatchObject({
      cnpj: "11111111000191",
      name: "CONSORCIOS FICTICIOS LTDA",
      cnae: "6493000",
      secondary: ["6499999", "6619302"],
      opened: "2026-03-10",
      statusSince: "2026-03-10",
      uf: "SP",
      city: "7107",
      nature: "2062",
      capital: 1_500_000,
    });
    expect((await readRadar(files())).companies.find((c) => c.root === "66666666")?.capital).toBeNull();
  });

  it("lists company partners and only counts people and foreign partners", async () => {
    const a = (await readRadar(files())).companies.find((c) => c.root === "11111111");
    expect(a?.partners).toEqual({ companies: [{ name: "HOLDING FICTICIA SA", cnpj: "99999999" }], people: 2, foreign: 1 });
  });

  it("never carries contact data or the names and CPFs of natural persons", async () => {
    const json = JSON.stringify(await readRadar(files()));
    for (const banned of ["BELTRANA", "CICLANO", "FULANA", "FOREIGN PERSON", "123456", "654321", "FLORES", "01001000", "55550000", "exemplo.invalid", "NOME FANTASIA"]) {
      expect(json).not.toContain(banned);
    }
  });

  it("keeps only the names it uses from the reference tables", async () => {
    const data = await readRadar(files());
    expect(Object.keys(data.cnaeNames).sort()).toEqual(["6437900", "6493000", "6499999", "6612601", "6619302", "6619399"]);
    expect(data.cityNames).toEqual({ "7107": "SAO PAULO" });
    expect(Object.keys(data.natureNames).sort()).toEqual(["2054", "2062"]);
  });
});

describe("buildRadarSnapshot", () => {
  const NOW = new Date("2026-12-27T10:00:00Z");

  async function first(): Promise<{ data: RadarData; snapshot: RadarSnapshot }> {
    const data = await readRadar(files());
    const snapshot = buildRadarSnapshot({
      now: NOW,
      result: { ok: true, value: { competence: "2026-12", filesUpdatedAt: "2026-12-13", data } },
      previous: null,
    });
    return { data, snapshot };
  }

  it("marks every company of the first base with that base, which is the baseline", async () => {
    const { snapshot } = await first();
    expect(snapshot.firstCompetence).toBe("2026-12");
    expect(new Set(snapshot.companies.map((c) => c.firstSeen))).toEqual(new Set(["2026-12"]));
    expect(snapshot.source).toMatchObject({ ok: true, lastSuccessAt: NOW.toISOString(), error: null });
  });

  it("keeps the first month a company was seen and dates only newcomers with the new base", async () => {
    const { data, snapshot } = await first();
    const newcomer = { ...data.companies[0]!, root: "77777777", cnpj: "77777777000155", name: "NOVA FICTICIA LTDA" };
    const next = buildRadarSnapshot({
      now: new Date("2027-01-20T10:00:00Z"),
      result: { ok: true, value: { competence: "2027-01", filesUpdatedAt: "2027-01-12", data: { ...data, companies: [...data.companies, newcomer] } } },
      previous: snapshot,
    });
    expect(next.firstCompetence).toBe("2026-12");
    expect(next.companies.find((c) => c.root === "77777777")?.firstSeen).toBe("2027-01");
    expect(next.companies.find((c) => c.root === "11111111")?.firstSeen).toBe("2026-12");
  });

  it("keeps the last good base and records the failure", async () => {
    const { snapshot } = await first();
    const failed = buildRadarSnapshot({ now: new Date("2027-01-20T10:00:00Z"), result: { ok: false, error: "HTTP 503" }, previous: snapshot });
    expect(failed.source).toMatchObject({ ok: false, error: "HTTP 503", lastSuccessAt: NOW.toISOString() });
    expect(failed.competence).toBe("2026-12");
    expect(failed.companies).toEqual(snapshot.companies);
  });

  it("round-trips through JSON and rejects other formats", async () => {
    const { snapshot } = await first();
    expect(parsePreviousRadar(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
    expect(parsePreviousRadar({ schemaVersion: 99 })).toBeNull();
  });
});
