import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "../src/collect/radar-vault.ts";

const key = "senha ficticia de teste com folga";
const plain = Buffer.from(JSON.stringify({ companies: [{ name: "FICTICIA LTDA" }] }));

describe("radar vault", () => {
  it("gets the same bytes back with the right key", () => {
    expect(decrypt(encrypt(plain, key), key).equals(plain)).toBe(true);
  });

  it("does not carry the plain text", () => {
    expect(encrypt(plain, key).includes(Buffer.from("FICTICIA"))).toBe(false);
  });

  it("refuses a wrong key and a changed file", () => {
    const sealed = encrypt(plain, key);
    expect(() => decrypt(sealed, "outra senha qualquer de teste")).toThrow();
    const changed = Buffer.from(sealed);
    changed[changed.length - 1] = (changed[changed.length - 1] ?? 0) ^ 1;
    expect(() => decrypt(changed, key)).toThrow();
  });

  it("refuses a short key and a file of another kind", () => {
    expect(() => encrypt(plain, "curta")).toThrow(/16/);
    expect(() => decrypt(plain, key)).toThrow(/cofre/);
  });
});
