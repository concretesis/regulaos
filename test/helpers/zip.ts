import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";

/** Builds a one-entry zip (deflate) like the Receita files, without any zip library. */
export function zipBytes(entryName: string, content: Buffer): Buffer {
  const name = Buffer.from(entryName, "latin1");
  const data = deflateRawSync(content);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0); // local file header
  header.writeUInt16LE(20, 4); // version
  header.writeUInt16LE(0, 6); // flags
  header.writeUInt16LE(8, 8); // deflate
  header.writeUInt32LE(data.length, 18);
  header.writeUInt32LE(content.length, 22);
  header.writeUInt16LE(name.length, 26);
  header.writeUInt16LE(0, 28);
  return Buffer.concat([header, name, data]);
}

/** Writes CSV lines (latin-1, as the Receita publishes them) into a zip in a temp folder. */
export function writeCsvZip(dir: string, file: string, lines: string[]): string {
  const path = join(dir, file);
  writeFileSync(path, zipBytes(file.replace(/\.zip$/, ".CSV"), Buffer.from(`${lines.join("\n")}\n`, "latin1")));
  return path;
}

export function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "regulaos-test-"));
}

/** A CSV line with every field quoted, like the Receita files. */
export function line(fields: string[]): string {
  return fields.map((f) => `"${f.replaceAll('"', '""')}"`).join(";");
}
