// Vault encryption with Node's own crypto: a key derived from the passphrase with scrypt and
// AES-256-GCM, which also detects a wrong passphrase or a tampered file.

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const MAGIC = "ANTIFAZ-VAULT-1\n";
// N = 2^17 makes each guess of the passphrase cost ~0.3 s and 128 MiB.
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

export class VaultError extends Error {}

function key(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase.normalize("NFC"), salt, 32, SCRYPT);
}

const TAG_LENGTH = 16;

export function isEncrypted(data: Buffer): boolean {
  return data.subarray(0, MAGIC.length).toString("utf8") === MAGIC;
}

export function encrypt(plain: Buffer, passphrase: string): Buffer {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(passphrase, salt), iv, {
    authTagLength: TAG_LENGTH,
  });
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  const header = {
    kdf: "scrypt",
    n: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
  return Buffer.concat([Buffer.from(`${MAGIC}${JSON.stringify(header)}\n`), body]);
}

export function decrypt(data: Buffer, passphrase: string): Buffer {
  if (!isEncrypted(data)) throw new VaultError("This file is not an antifaz vault.");
  const rest = data.subarray(MAGIC.length);
  const newline = rest.indexOf(10);
  const header = JSON.parse(rest.subarray(0, newline).toString("utf8")) as Record<string, string>;
  const salt = Buffer.from(header.salt ?? "", "base64");
  // The tag length is fixed: a vault edited to carry a shorter tag is rejected, not half-checked.
  const tag = Buffer.from(header.tag ?? "", "base64");
  if (tag.length !== TAG_LENGTH) throw new VaultError("Wrong passphrase, or the vault is damaged.");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(passphrase, salt),
    Buffer.from(header.iv ?? "", "base64"),
    { authTagLength: TAG_LENGTH },
  );
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(rest.subarray(newline + 1)), decipher.final()]);
  } catch {
    throw new VaultError("Wrong passphrase, or the vault is damaged.");
  }
}
