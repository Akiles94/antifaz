// Library entry point: use antifaz from your own code.
//
//   import { Masker, Vault } from "antifaz";
//   const vault = await Vault.open("cliente.vault", passphrase);
//   const masker = new Masker(vault);
//   const { text } = masker.mask(document, "contrato.docx");
//   await vault.save();
//   const answer = vault.restore(aiAnswer).text;

export { ENTITY_TYPES, type EntityType, type Finding } from "./detect/finding.ts";
export { Masker, type MaskOptions, type Replacement } from "./engine/masker.ts";
export { processFile, SUPPORTED } from "./formats/files.ts";
export { exportTable, type Row, rows } from "./table/export.ts";
export { VaultError } from "./vault/crypto.ts";
export { type Entity, Vault } from "./vault/vault.ts";
