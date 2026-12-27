import { createReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { createInterface } from "node:readline";
import { createInflateRaw } from "node:zlib";
import type { Readable } from "node:stream";

/**
 * Reads the Receita CNPJ files: one CSV per zip, latin-1, every field in quotes, ";" between
 * fields. Streams the entry without unzipping to disk (the larger CSVs pass 7 GB).
 */

const LOCAL_HEADER = 0x04034b50;

/** Opens the first entry of a zip as a stream. The Receita zips hold a single CSV each. */
async function openEntry(path: string): Promise<Readable> {
  const file = await open(path, "r");
  try {
    const header = Buffer.alloc(30);
    const { bytesRead } = await file.read(header, 0, 30, 0);
    if (bytesRead < 30 || header.readUInt32LE(0) !== LOCAL_HEADER) throw new Error(`${path} não é um arquivo zip`);
    const method = header.readUInt16LE(8);
    const start = 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
    const raw = createReadStream(path, { start });
    if (method === 0) return raw;
    if (method !== 8) throw new Error(`${path}: compressão ${method} não suportada`);
    const inflate = createInflateRaw();
    raw.on("error", (error) => inflate.destroy(error));
    // The deflate stream ends by itself; bytes after it (central directory) are ignored.
    return raw.pipe(inflate);
  } finally {
    await file.close();
  }
}

function quoteCount(text: string): number {
  return text.split('"').length - 1;
}

/** Slow path: a full parser for records with escaped quotes or unquoted fields. */
function parseRecord(record: string): string[] {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < record.length; i++) {
    const char = record[i];
    if (quoted) {
      if (char === '"') {
        if (record[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ";") {
      fields.push(field);
      field = "";
    } else field += char;
  }
  fields.push(field);
  return fields;
}

/**
 * Fast path: when every field is quoted and none holds a quote, splitting on `";"` is exact.
 * Empty fields ("") still split right, because their quotes are the separators themselves.
 */
function splitRecord(record: string): string[] {
  if (record.length >= 2 && record.startsWith('"') && record.endsWith('"')) {
    const fields = record.slice(1, -1).split('";"');
    if (fields.every((f) => !f.includes('"'))) return fields;
  }
  return parseRecord(record);
}

/** Yields each CSV record as an array of strings. CNPJs stay text: leading zeros and letters survive. */
export async function* readCsvZip(path: string): AsyncGenerator<string[]> {
  const stream = await openEntry(path);
  stream.setEncoding("latin1");
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  let pending = "";
  for await (const rawLine of lines) {
    // NUL characters show up in a few records and break CSV parsing; they carry no data.
    const text = rawLine.includes("\u0000") ? rawLine.replaceAll("\u0000", "") : rawLine;
    pending = pending ? `${pending}\n${text}` : text;
    // An odd number of quotes means a quoted field goes on in the next line.
    if (quoteCount(pending) % 2 === 1) continue;
    if (pending) yield splitRecord(pending);
    pending = "";
  }
  if (pending) yield splitRecord(pending);
}
