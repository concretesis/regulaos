import { describe, expect, it } from "vitest";
import { htmlToText } from "../src/collect/text.ts";
import { parseCvmDate, subtractDays, toSaoPauloDate } from "../src/collect/dates.ts";

describe("htmlToText", () => {
  it("strips tags, decodes entities and collapses whitespace", () => {
    const html =
      '<div class="x">\r\n Altera a Resolução CVM n&ordm; <a href="/r.html">19</a>,<br />\n de 25&nbsp;de fevereiro &ndash; 2021&#58; &quot;teste&quot; &amp; mais</div>';
    expect(htmlToText(html)).toBe(
      'Altera a Resolução CVM nº 19, de 25 de fevereiro – 2021: "teste" & mais',
    );
  });

  it("decodes hexadecimal entities and keeps unknown ones as written", () => {
    expect(htmlToText("a&#x41;b &foo; c")).toBe("aAb &foo; c");
  });

  it("returns an empty string for empty input", () => {
    expect(htmlToText("  <p>&nbsp;</p> ")).toBe("");
  });
});

describe("toSaoPauloDate", () => {
  it("converts UTC timestamps to the São Paulo calendar day", () => {
    expect(toSaoPauloDate("2026-12-23T21:02:17Z")).toBe("2026-12-23");
    expect(toSaoPauloDate("2026-12-24T02:30:00Z")).toBe("2026-12-23");
    expect(toSaoPauloDate("2026-12-24T03:00:00Z")).toBe("2026-12-24");
  });

  it("rejects invalid timestamps", () => {
    expect(() => toSaoPauloDate("not a date")).toThrow();
  });
});

describe("parseCvmDate", () => {
  it("reads the day from CVM's Java-style dates, ignoring the time zone label", () => {
    expect(parseCvmDate("Wed Dec 23 18:16:00 BRST 2026")).toBe("2026-12-23");
    expect(parseCvmDate("Tue Aug 11 10:00:00 BRT 2020")).toBe("2020-08-11");
    expect(parseCvmDate(" Thu Nov 05 18:00:00 BRST 2026 ")).toBe("2026-11-05");
  });

  it("also reads DD/MM/YYYY, which the same pages serve to some clients", () => {
    expect(parseCvmDate("23/12/2026")).toBe("2026-12-23");
    expect(parseCvmDate(" 5/1/2026 ")).toBe("2026-01-05");
  });

  it("rejects unexpected formats", () => {
    expect(() => parseCvmDate("32/12/2026")).toThrow();
    expect(() => parseCvmDate("12/13/2026")).toThrow();
    expect(() => parseCvmDate("2026-12-23")).toThrow();
    expect(() => parseCvmDate("Wed Foo 23 18:16:00 BRST 2026")).toThrow();
  });
});

describe("subtractDays", () => {
  it("works across month and year boundaries", () => {
    expect(subtractDays("2026-12-24", 90)).toBe("2026-09-25");
    expect(subtractDays("2027-01-10", 15)).toBe("2026-12-26");
  });
});
