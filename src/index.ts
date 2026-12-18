// Library entry point: use antifaz from your own code.
//
//   import { Masker, Vault } from "antifaz";
//   const vault = await Vault.open("cliente.vault", passphrase);
//   const masker = new Masker(vault);
//   const { text } = masker.mask(document, "contrato.docx");
//   await vault.save();
//   const answer = vault.restore(aiAnswer).text;
//
// Whole folders (the workflow of `antifaz mask` and `antifaz unmask`): collectJobs + maskJobs to
// make the masked copy, restoreFolder + reportRestored to restore what the AI made in it.

export { ENTITY_TYPES, type EntityType, type Finding } from "./detect/finding.ts";
export { Masker, type MaskOptions, type Replacement } from "./engine/masker.ts";
export { processFile, SUPPORTED } from "./formats/files.ts";
export { exportTable, type Row, rows } from "./table/export.ts";
export { VaultError } from "./vault/crypto.ts";
export type { Mode } from "./vault/markers.ts";
export { type Entity, Vault } from "./vault/vault.ts";
export { guideText, writeGuide } from "./workspace/guide.ts";
export {
  collectJobs,
  type Io,
  type Job,
  maskJobs,
  type Restored,
  reportRestored,
  restoreFile,
  restoreFolder,
} from "./workspace/tree.ts";
