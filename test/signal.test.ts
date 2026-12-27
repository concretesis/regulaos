import { describe, expect, it } from "vitest";
import { isStrongSignal, splitBySignal, weakReasons } from "../src/site/signal.ts";

type Company = Parameters<typeof weakReasons>[0];

const clean: Company = { name: "CREDITO FICTICIO LTDA", nature: "2062", capital: 120_000, uf: "PR" };
const company = (overrides: Partial<Company>): Company => ({ ...clean, ...overrides });

describe("weak signal criteria", () => {
  it("keeps a clean limited company with capital as a strong signal", () => {
    expect(weakReasons(clean)).toEqual([]);
    expect(isStrongSignal(clean)).toBe(true);
  });

  it("marks capital equal to zero, but not capital left blank", () => {
    expect(weakReasons(company({ capital: 0 }))).toEqual(["capital-zero"]);
    expect(weakReasons(company({ capital: null }))).toEqual([]);
  });

  it("marks a company with UF exterior", () => {
    expect(weakReasons(company({ uf: "EX" }))).toEqual(["abroad"]);
  });

  it("marks the foreign natures: branch of a foreign company and company domiciled abroad", () => {
    for (const nature of ["2178", "2216", "3212"]) expect(weakReasons(company({ nature }))).toEqual(["foreign-nature"]);
  });

  it("marks consortium natures", () => {
    for (const nature of ["1210", "2151", "2291"]) expect(weakReasons(company({ nature }))).toEqual(["consortium"]);
  });

  it("marks names of building consortia and SPEs", () => {
    for (const name of [
      "CONSORCIO AUTO SHOPPING FICTICIO",
      "OBRAS FICTICIAS CONSORCIO DA OBRA NORTE LTDA",
      "EMPREENDIMENTO FICTICIO SPE LTDA",
      "Consórcio Ficticio",
    ]) {
      expect(weakReasons(company({ name }))).toEqual(["consortium"]);
    }
  });

  it("keeps consortium administrators and consultancies as strong signals", () => {
    for (const name of [
      "FICTICIA ADMINISTRADORA DE CONSORCIOS E SEGUROS LTDA",
      "FICTICIA CONSULTORIA EM CONSORCIO LTDA",
      "ESPECIAL FICTICIA LTDA",
    ]) {
      expect(isStrongSignal(company({ name }))).toBe(true);
    }
  });

  it("marks names with digits in place of letters", () => {
    for (const name of ["FICT1CIA CREDIT0 LTDA", "AYM0RE FICTICIA LTDA", "F0MENTO FICTICIO LTDA"]) {
      expect(weakReasons(company({ name }))).toEqual(["digits-in-name"]);
    }
  });

  it("keeps ordinary numbers and short codes in names as strong signals", () => {
    for (const name of ["10 CREDITO FICTICIO LTDA", "FICTICIA B2B PAGAMENTOS LTDA", "FICTICIA 4U LTDA", "CAPITAL1 FICTICIA LTDA", "FICTICIA 2026 LTDA"]) {
      expect(isStrongSignal(company({ name }))).toBe(true);
    }
  });

  it("lists every reason once, in a fixed order", () => {
    expect(weakReasons({ name: "CONSORCIO FICTICIO OBRA SUL", nature: "2151", capital: 0, uf: "EX" })).toEqual([
      "capital-zero",
      "abroad",
      "consortium",
    ]);
  });
});

describe("splitBySignal", () => {
  it("keeps the order and loses no company", () => {
    const list = [company({ name: "A" }), company({ name: "B", capital: 0 }), company({ name: "C" }), company({ name: "D", uf: "EX" })];
    const { strong, weak } = splitBySignal(list);
    expect(strong.map((c) => c.name)).toEqual(["A", "C"]);
    expect(weak.map((c) => c.name)).toEqual(["B", "D"]);
  });
});
