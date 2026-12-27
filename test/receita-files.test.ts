import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  RADAR_FILES,
  downloadFiles,
  latestCompetence,
  parseListing,
  radarFiles,
} from "../src/collect/receita-files.ts";
import { tempDir } from "./helpers/zip.ts";

const fixture = (name: string) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), "utf8");

describe("parseListing", () => {
  it("reads the monthly folders of the Receita share", () => {
    expect(latestCompetence(parseListing(fixture("receita-propfind-root.xml")))).toBe("2026-12");
  });

  it("reads names, sizes and dates of the files of a month", () => {
    const files = parseListing(fixture("receita-propfind-2026-12.xml"));
    expect(files.find((f) => f.name === "Estabelecimentos0.zip")).toEqual({
      name: "Estabelecimentos0.zip",
      size: expect.any(Number),
      modified: "2026-12-13T18:28:42.000Z",
    });
    expect(files.find((f) => f.name === "Estabelecimentos0.zip")?.size).toBeGreaterThan(2_000_000_000);
  });
});

describe("radarFiles", () => {
  it("picks the 33 files the radar needs, and the publication day", () => {
    const picked = radarFiles(parseListing(fixture("receita-propfind-2026-12.xml")));
    expect(picked.files.map((f) => f.name).sort()).toEqual([...RADAR_FILES].sort());
    expect(picked.files).toHaveLength(33);
    expect(picked.updatedAt).toBe("2026-12-13");
  });

  it("refuses a month with a missing file, so a half-published base is never read", () => {
    const files = parseListing(fixture("receita-propfind-2026-12.xml")).filter((f) => f.name !== "Socios3.zip");
    expect(() => radarFiles(files)).toThrow("Socios3.zip");
  });
});

describe("downloadFiles", () => {
  const body = Buffer.from("conteudo ficticio do arquivo");

  function fakeFetch(answers: (string | Buffer)[]) {
    const calls: { url: string; range: string | null }[] = [];
    const impl = (async (url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(url), range: headers.get("range") });
      const next = answers.shift();
      if (next === undefined || next === "error") throw new Error("rede caiu");
      return new Response(typeof next === "string" ? next : new Uint8Array(next), { status: headers.get("range") ? 206 : 200 });
    }) as typeof fetch;
    return { impl, calls };
  }

  it("downloads each file and checks its size", async () => {
    const dir = tempDir();
    const { impl, calls } = fakeFetch([body]);
    await downloadFiles("2026-12", [{ name: "Cnaes.zip", size: body.length, modified: "" }], dir, { fetchImpl: impl, retryDelayMs: 0 });
    expect(statSync(join(dir, "Cnaes.zip")).size).toBe(body.length);
    expect(calls[0]?.url).toBe(
      "https://arquivos.receitafederal.gov.br/public.php/dav/files/gn672Ad4CF8N6TK/Dados/Cadastros/CNPJ/2026-12/Cnaes.zip",
    );
  });

  it("resumes a cut download from where it stopped", async () => {
    const dir = tempDir();
    const { impl, calls } = fakeFetch([body.subarray(0, 10), body.subarray(10)]);
    await downloadFiles("2026-12", [{ name: "Cnaes.zip", size: body.length, modified: "" }], dir, { fetchImpl: impl, retryDelayMs: 0 });
    expect(readFileSync(join(dir, "Cnaes.zip"))).toEqual(body);
    expect(calls.map((c) => c.range)).toEqual([null, "bytes=10-"]);
  });

  it("gives up after the retries and says which file failed", async () => {
    const dir = tempDir();
    const { impl } = fakeFetch(["error", "error", "error", "error", "error"]);
    await expect(
      downloadFiles("2026-12", [{ name: "Cnaes.zip", size: body.length, modified: "" }], dir, { fetchImpl: impl, retryDelayMs: 0 }),
    ).rejects.toThrow("Cnaes.zip");
  });
});
