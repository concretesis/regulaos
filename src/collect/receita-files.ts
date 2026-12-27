import { createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout as sleep } from "node:timers/promises";
import type { ReadableStream } from "node:stream/web";
import { toSaoPauloDate } from "./dates.ts";

/**
 * Finds and downloads the monthly Receita CNPJ base. The Receita file server (Nextcloud) home
 * page redirects to this public share; the share code is public, not a secret. Paths changed
 * in January 2026: see docs/fontes.md.
 */
const SHARE = "gn672Ad4CF8N6TK";
const HOST = "https://arquivos.receitafederal.gov.br";
const FOLDER = "Dados/Cadastros/CNPJ";

export const LISTING_URL = `${HOST}/public.php/webdav/${FOLDER}/`;
const DOWNLOAD_BASE = `${HOST}/public.php/dav/files/${SHARE}/${FOLDER}`;

const parts = (prefix: string) => Array.from({ length: 10 }, (_, i) => `${prefix}${i}.zip`);
/** The radar needs these 33 files: about 7.5 GB per month. */
export const RADAR_FILES = [
  ...parts("Estabelecimentos"),
  ...parts("Empresas"),
  ...parts("Socios"),
  "Cnaes.zip",
  "Naturezas.zip",
  "Municipios.zip",
] as const;

export interface RemoteFile {
  name: string;
  size: number;
  /** ISO date-time of the last change on the server. */
  modified: string;
}

/** Lists a folder of the share with WebDAV (PROPFIND, depth 1). */
export async function listFolder(path: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const response = await fetchImpl(`${LISTING_URL}${path}`, {
    method: "PROPFIND",
    headers: { depth: "1", authorization: `Basic ${Buffer.from(`${SHARE}:`).toString("base64")}` },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Listagem da Receita: HTTP ${response.status}`);
  return response.text();
}

const tag = (block: string, name: string) => block.match(new RegExp(`<d:${name}>([^<]*)</d:${name}>`))?.[1];

/** Reads entries of a WebDAV listing. Folders come with size 0. */
export function parseListing(xml: string): RemoteFile[] {
  return [...xml.matchAll(/<d:response>([\s\S]*?)<\/d:response>/g)].flatMap(([, block = ""]) => {
    const href = tag(block, "href");
    if (!href) return [];
    const name = decodeURIComponent(href.replace(/\/$/, "").split("/").pop() ?? "");
    const modified = tag(block, "getlastmodified");
    return [{ name, size: Number(tag(block, "getcontentlength") ?? 0), modified: modified ? new Date(modified).toISOString() : "" }];
  });
}

export function latestCompetence(entries: RemoteFile[]): string | null {
  return entries.map((e) => e.name).filter((n) => /^\d{4}-\d{2}$/.test(n)).sort().at(-1) ?? null;
}

/** Picks the radar files of a month; throws if any is missing. */
export function radarFiles(entries: RemoteFile[]): { files: RemoteFile[]; updatedAt: string | null } {
  const byName = new Map(entries.map((e) => [e.name, e]));
  const missing = RADAR_FILES.filter((name) => !byName.get(name)?.size);
  if (missing.length > 0) throw new Error(`Base da Receita incompleta: falta ${missing.join(", ")}`);
  const files = RADAR_FILES.map((name) => byName.get(name)!);
  const latest = files.map((f) => f.modified).filter(Boolean).sort().at(-1);
  return { files, updatedAt: latest ? toSaoPauloDate(latest) : null };
}

async function sizeOf(path: string): Promise<number> {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
}

/** Downloads one file, resuming a partial copy, until its size matches the listing. */
async function downloadOne(
  competence: string,
  file: RemoteFile,
  dir: string,
  { fetchImpl, retryDelayMs, tries }: { fetchImpl: typeof fetch; retryDelayMs: number; tries: number },
) {
  const path = join(dir, file.name);
  for (let attempt = 1; attempt <= tries; attempt++) {
    const have = await sizeOf(path);
    if (have === file.size) return;
    try {
      const response = await fetchImpl(`${DOWNLOAD_BASE}/${competence}/${file.name}`, {
        headers: have > 0 ? { range: `bytes=${have}-` } : {},
        signal: AbortSignal.timeout(30 * 60_000),
      });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
      // A server that ignores the range sends the whole file again: start over.
      const append = have > 0 && response.status === 206;
      await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(path, { flags: append ? "a" : "w" }));
    } catch {
      // Network errors and cut downloads are retried below, resuming from what arrived.
    }
    if ((await sizeOf(path)) === file.size) return;
    if (attempt < tries) await sleep(retryDelayMs * attempt);
  }
  throw new Error(`Download da Receita falhou: ${file.name} (${await sizeOf(path)} de ${file.size} bytes)`);
}

/**
 * Downloads the files a few at a time: one at a time the server slowed to 0.8 MB/s in the
 * test, three at a time it gave 5.5 MB/s (docs/fontes.md).
 */
export async function downloadFiles(
  competence: string,
  files: RemoteFile[],
  dir: string,
  { fetchImpl = fetch, concurrency = 3, retryDelayMs = 10_000, tries = 5 } = {},
): Promise<void> {
  const queue = [...files];
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      await downloadOne(competence, file, dir, { fetchImpl, retryDelayMs, tries });
    }
  });
  await Promise.all(workers);
}
