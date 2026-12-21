// What every identifier rule is made of, shared by the Spanish patterns and the country packs.

import type { EntityType } from "./finding.ts";

export interface Pattern {
  type: EntityType;
  regex: RegExp;
  score: number;
  /** Check digit: a valid value scores 1. */
  validate?: (value: string) => boolean;
  /** Drop the value when its check digit fails. */
  requireValid?: boolean;
  /** Words that, right before the value, confirm it. */
  context?: readonly string[];
  requireContext?: boolean;
  /** Capture group holding the value (the rest of the match is its label). */
  group?: number;
}

// Borders for numbers: not glued to letters, digits, @ or another part of the same number.
export const B = "(?<![\\p{L}\\p{N}_@.\\-/])";
export const E = "(?![\\p{L}\\p{N}_@\\-/]|[.,]\\d)";

/** "No.", "Nº", "número", "nro." or "#" between a label and its value. */
export const NO = "(?:n[º°o]\\.?|n[uú]m(?:ero|\\.)?|nro\\.?|#)";

/** What a label like "RFC" or "CUIT" may be followed by before its value: ":", "No.", "número". */
export const LABEL_TAIL = `(?![\\p{L}])\\s*(?:${NO}\\s*)?[:#.]?\\s*`;

export const CTX_PHONE = [
  "tel",
  "telf",
  "telefono",
  "movil",
  "celular",
  "whatsapp",
  "fijo",
  "contacto",
  "llamar",
  "fax",
  "ext",
  "numero",
  "llama",
  "llamame",
  "escribe",
];
export const CTX_ACCOUNT = [
  "cuenta",
  "cta",
  "ccc",
  "iban",
  "transferencia",
  "domiciliacion",
  "banco",
  "nomina",
];
export const CTX_CAR = [
  "matricula",
  "vehiculo",
  "coche",
  "turismo",
  "moto",
  "furgoneta",
  "camion",
  "placa",
];

/** Every pattern records group positions ("d"), so a value is located exactly after its label. */
export function rx(source: string, flags = "gu"): RegExp {
  return new RegExp(source, `${flags}d`);
}
