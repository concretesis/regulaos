import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/**
 * Encrypted copy of radar.json, kept by the daily routine as a run artifact so that whoever runs
 * the project can answer list requests without downloading the Receita base again. The artifact
 * is public in a public repository, so it is only ever stored encrypted: AES-256-GCM with a key
 * derived by scrypt from the RADAR_EXPORT_KEY secret. File: "RGLR1", salt, IV, tag, ciphertext.
 */

const MAGIC = Buffer.from("RGLR1");
const SALT = 16;
const IV = 12;
const TAG = 16;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  if (passphrase.length < 16) throw new Error("A senha do cofre precisa de pelo menos 16 caracteres.");
  return scryptSync(passphrase, salt, 32, SCRYPT);
}

export function encrypt(plain: Buffer, passphrase: string): Buffer {
  const salt = randomBytes(SALT);
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

export function decrypt(sealed: Buffer, passphrase: string): Buffer {
  if (!sealed.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Este arquivo não é um cofre do radar.");
  let at = MAGIC.length;
  const salt = sealed.subarray(at, (at += SALT));
  const iv = sealed.subarray(at, (at += IV));
  const tag = sealed.subarray(at, (at += TAG));
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(sealed.subarray(at)), decipher.final()]);
  } catch {
    throw new Error("Senha errada ou arquivo alterado: o cofre não abriu.");
  }
}
