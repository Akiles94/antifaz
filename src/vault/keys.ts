// How two values are recognised as the same entity: comparison keys and name variants.

import { PACK_ORG_SUFFIX_KEYS, PACK_ORG_SUFFIXES } from "../countries/index.ts";
import { GIVEN_NAMES, PARTICLES } from "../lexicon/names.ts";
import { TITLE_ABBREVIATIONS, TITLE_WORDS } from "../lexicon/words.ts";
import { normalize, onlyDigits } from "../text.ts";

const TITLES = new Set([...TITLE_ABBREVIATIONS, ...TITLE_WORDS].map((t) => normalize(t)));

/** Types compared by their letters and digits only ("12.345.678-Z" = "12345678Z"). */
const CODES = new Set([
  "DNI",
  "NIE",
  "PASAPORTE",
  "CIF",
  "CEDULA",
  "RUC",
  "NIT",
  "CUIT",
  "CURP",
  "RFC",
  "NSS",
  "TARJETA_SANITARIA",
  "IBAN",
  "CUENTA",
  "TARJETA",
  "MATRICULA",
  "REF_CATASTRAL",
  "EXPEDIENTE",
]);

export function isCodeType(type: string): boolean {
  return CODES.has(type) || type === "TELEFONO";
}

/** Meaningful words of a person's name, without titles or joining words. */
export function nameTokens(name: string): string[] {
  const words = normalize(name)
    .split(" ")
    .map((w) => w.replace(/[.,]/gu, "").replace(/^[dl]['’]/u, ""))
    .filter(Boolean);
  while (words.length > 0 && TITLES.has(words[0] ?? "")) words.shift();
  return words.filter((w) => !PARTICLES.has(w));
}

const SPANISH_SUFFIX_KEYS =
  "s\\s?l\\s?u|s\\s?l\\s?l|s\\s?l\\s?p|s\\s?l|s\\s?a\\s?u|s\\s?a|s\\s?coop|s\\s?c\\s?p|s\\s?c|c\\s?b|a\\s?i\\s?e|sociedad (?:limitada|anonima|cooperativa)(?: unipersonal| laboral| profesional)?|inc|ltd|llc|gmbh|b\\s?v";
const ORG_SUFFIX = new RegExp(
  `\\s*,?\\s*\\b(?:${[SPANISH_SUFFIX_KEYS, ...PACK_ORG_SUFFIX_KEYS].join("|")})\\s*$`,
  "u",
);

/** The comparison key: two values with the same key and type are the same entity. */
export function entityKey(type: string, value: string): string {
  if (type === "PERSONA") return nameTokens(value).join(" ");
  if (type === "ORGANIZACION") {
    const n = normalize(value)
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/gu, " ")
      .trim();
    return n.replace(ORG_SUFFIX, "").trim();
  }
  if (type === "EMAIL") return value.trim().toLowerCase();
  if (type === "TELEFONO") {
    const d = onlyDigits(value).replace(/^(?:0034|34)(?=\d{9}$)/u, "");
    return d;
  }
  if (CODES.has(type)) return value.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase();
  return normalize(value);
}

const SPANISH_SUFFIXES =
  "S\\.\\s?L\\.\\s?U\\.?|S\\.\\s?L\\.\\s?L\\.?|S\\.\\s?L\\.\\s?P\\.?|S\\.\\s?L\\.?|S\\.\\s?A\\.\\s?U\\.?|S\\.\\s?A\\.?|SLU|SLL|SLP|SAU|SL|SA|S\\.\\s?Coop\\.?|S\\.\\s?C\\.?|C\\.\\s?B\\.?|Inc\\.?|Ltd\\.?|LLC|GmbH";
const ORG_SUFFIX_ORIGINAL = new RegExp(
  `,?\\s+(?:${[SPANISH_SUFFIXES, ...PACK_ORG_SUFFIXES].join("|")})$`,
  "u",
);

/**
 * Other ways a value is usually written, so they are found even if no detector catches them:
 * "Juan Carlos Pérez López" → "Juan Pérez", "Juan Carlos Pérez", "Pérez López"…
 */
export function derivedVariants(type: string, value: string): string[] {
  if (type === "ORGANIZACION") {
    const base = value.replace(ORG_SUFFIX_ORIGINAL, "").trim();
    return base !== value && base.split(/\s+/u).length >= 2 ? [base] : [];
  }
  return type === "PERSONA" ? personVariants(value) : [];
}

function personVariants(value: string): string[] {
  const words = value
    .split(/\s+/u)
    .filter((w) => !PARTICLES.has(normalize(w)) && !TITLES.has(normalize(w).replace(/\.$/u, "")));
  // Leading known given names ("Juan Carlos"); the rest are surnames.
  let count = 0;
  while (count < Math.min(3, words.length - 1) && GIVEN_NAMES.has(normalize(words[count] ?? "")))
    count++;
  const given = words.slice(0, count);
  const [first] = given;
  const [s1, s2] = words.slice(count);
  const out: string[] = [];
  if (first && s1) out.push(`${first} ${s1}`, `${given.join(" ")} ${s1}`);
  if (first && s1 && s2) out.push(`${first} ${s1} ${s2}`);
  if (s1 && s2) out.push(`${s1} ${s2}`);
  if (given.length >= 2) out.push(given.join(" "));
  return out;
}
