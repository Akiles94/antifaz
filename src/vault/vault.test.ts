import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Masker } from "../engine/masker.ts";
import { decrypt, encrypt, isEncrypted, VaultError } from "./crypto.ts";
import { entityKey } from "./keys.ts";
import { Vault } from "./vault.ts";

const dir = await mkdtemp(join(tmpdir(), "antifaz-vault-"));
afterAll(() => rm(dir, { recursive: true, force: true }));

describe("crypto", () => {
  it("round-trips and refuses a wrong passphrase", () => {
    const sealed = encrypt(Buffer.from("secreto"), "clave buena");
    expect(isEncrypted(sealed)).toBe(true);
    expect(sealed.toString("latin1")).not.toContain("secreto");
    expect(decrypt(sealed, "clave buena").toString()).toBe("secreto");
    expect(() => decrypt(sealed, "clave mala")).toThrow(VaultError);
    // A vault edited to carry a 4-byte tag is refused before any decryption.
    const text = sealed.toString("latin1");
    const tag = /"tag":"([^"]+)"/u.exec(text)?.[1] ?? "";
    const short = Buffer.from(tag, "base64").subarray(0, 4).toString("base64");
    const forged = Buffer.from(text.replace(tag, short), "latin1");
    expect(() => decrypt(forged, "clave buena")).toThrow(VaultError);
  });
});

describe("keys", () => {
  it("matches the same entity written in different ways", () => {
    expect(entityKey("PERSONA", "Dña. María de la O López")).toBe(
      entityKey("PERSONA", "MARIA DE LA O LOPEZ"),
    );
    expect(entityKey("ORGANIZACION", "Acme Ibérica, S.L.")).toBe(
      entityKey("ORGANIZACION", "ACME IBERICA SL"),
    );
    expect(entityKey("TELEFONO", "+34 612 34 56 78")).toBe(entityKey("TELEFONO", "612345678"));
    expect(entityKey("DNI", "12.345.678-z")).toBe(entityKey("DNI", "12345678Z"));
  });
});

describe("Vault", () => {
  it("saves encrypted, readable only by its owner, and opens again", async () => {
    const path = join(dir, "a.vault");
    const v = await Vault.open(path, "pass");
    new Masker(v).mask("Contrato con Javier Martínez Ruiz, DNI 12345678Z.", "contrato.txt");
    await v.save();
    const raw = await readFile(path);
    expect(isEncrypted(raw)).toBe(true);
    expect(raw.toString("latin1")).not.toContain("Javier");
    if (process.platform !== "win32") expect((await stat(path)).mode & 0o777).toBe(0o600);

    const again = await Vault.open(path, "pass");
    expect(again.entities.map((e) => e.marker)).toEqual(["[PERSONA_1]", "[DNI_1]"]);
    await expect(Vault.open(path, "otra")).rejects.toThrow(VaultError);
    await expect(Vault.open(path, null)).rejects.toThrow(VaultError);
  });

  it("can be saved in plain JSON", async () => {
    const path = join(dir, "plain.vault");
    const v = await Vault.open(path, null);
    v.register("EMAIL", "a@b.es", "x");
    await v.save();
    expect(JSON.parse(await readFile(path, "utf8")).entities[0].value).toBe("a@b.es");
  });

  it("restores markers, with or without brackets", () => {
    const v = new Vault();
    const m = new Masker(v);
    const masked = m.mask("Escribe a Lucía Gil Ortega (lucia.gil@gmail.com).").text;
    expect(v.restore(masked).text).toBe("Escribe a Lucía Gil Ortega (lucia.gil@gmail.com).");
    expect(v.restore("PERSONA_1 dijo que sí; [ EMAIL_1 ] también").text).toBe(
      "Lucía Gil Ortega dijo que sí; lucia.gil@gmail.com también",
    );
    expect(v.restore("[PERSONA_9] y DNI_PERSONA_1X").count).toBe(0);
  });

  it("excludes a false positive so it is never masked again", () => {
    const v = new Vault();
    const m = new Masker(v);
    m.mask("Firmado: Pilar Bermejo");
    const e = v.exclude("persona_1");
    expect(e.note).toBeTruthy();
    expect(m.mask("Firmado: Pilar Bermejo", "b").text).toBe("Firmado: Pilar Bermejo");
    expect(() => v.exclude("[DNI_7]")).toThrow(VaultError);
  });

  it("masks terms added with addAlways", () => {
    const v = new Vault();
    v.addAlways("Proyecto Fénix", "organizacion");
    expect(new Masker(v).mask("Avance del proyecto fenix").text).toBe(
      "Avance del [ORGANIZACION_1]",
    );
  });
});
