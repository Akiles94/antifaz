// Identifiers and contact data found by their shape, their check digit and the words before them.

import { START, stripAccents } from "../text.ts";
import type { EntityType, Finding } from "./finding.ts";
import {
  isValidCard,
  isValidCcc,
  isValidCif,
  isValidDni,
  isValidIban,
  isValidNie,
  isValidNss,
} from "./validators.ts";

interface Pattern {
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
const B = "(?<![\\p{L}\\p{N}_@.\\-/])";
const E = "(?![\\p{L}\\p{N}_@\\-/]|[.,]\\d)";

const CTX_PHONE = [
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
const CTX_ACCOUNT = [
  "cuenta",
  "cta",
  "ccc",
  "iban",
  "transferencia",
  "domiciliacion",
  "banco",
  "nomina",
];
const CTX_CAR = [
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
function rx(source: string, flags = "gu"): RegExp {
  return new RegExp(source, `${flags}d`);
}

const PATTERNS: Pattern[] = [
  {
    type: "EMAIL",
    regex: rx(`${B}[\\p{L}\\p{N}._%+\\-]+@[\\p{L}\\p{N}\\-]+(?:\\.[\\p{L}\\p{N}\\-]+)+`),
    score: 1,
  },
  { type: "URL", regex: rx("(?:https?://|www\\.)[^\\s<>\"')\\]]+", "giu"), score: 0.9 },
  {
    type: "IP",
    regex: rx(`${B}(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)${E}`),
    score: 0.9,
  },
  {
    type: "IBAN",
    regex: rx(`${B}[A-Z]{2}\\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,4})?${E}`),
    score: 0.6,
    validate: isValidIban,
    requireValid: true,
  },
  {
    // A Spanish IBAN with a mistyped check digit is still someone's account.
    type: "IBAN",
    regex: rx(`${B}ES\\d{2}(?:[ ]?\\d{4}){5}${E}`),
    score: 0.75,
  },
  {
    type: "CUENTA",
    regex: rx(`${B}\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{2}[\\s-]?\\d{10}${E}`),
    score: 0.6,
    validate: isValidCcc,
    context: CTX_ACCOUNT,
  },
  {
    type: "TARJETA",
    regex: rx(`${B}\\d{4}(?:[ -]?\\d{4}){2}[ -]?\\d{1,7}${E}`),
    score: 0.5,
    validate: isValidCard,
    requireValid: true,
  },
  {
    type: "DNI",
    regex: rx(`${B}\\d{2}\\.?\\d{3}\\.?\\d{3}[\\s-]?[A-Za-z]${E}`),
    score: 0.6,
    validate: isValidDni,
    requireValid: true,
  },
  {
    type: "NIE",
    regex: rx(`${B}[XYZxyz][\\s-]?\\d{7}[\\s-]?[A-Za-z]${E}`),
    score: 0.6,
    validate: isValidNie,
    requireValid: true,
  },
  {
    type: "CIF",
    regex: rx(`${B}[ABCDEFGHJNPQRSUVW][\\s-]?\\d{2}\\.?\\d{3}\\.?\\d{2}[\\s-]?[0-9A-J]${E}`),
    score: 0.6,
    validate: isValidCif,
    requireValid: true,
  },
  {
    type: "NSS",
    regex: rx(`${B}\\d{2}[\\s/-]?\\d{8}[\\s/-]?\\d{2}${E}`),
    score: 0.6,
    validate: isValidNss,
    context: ["seguridad social", "nss", "afiliacion", "n.s.s", "naf", "nuss"],
  },
  // Any DNI, NIE or passport number after its label, even with a wrong check digit (typos happen).
  {
    type: "DNI",
    regex: rx(
      `(?:${START}(?:DNI|D\\.N\\.I\\.|NIF|N\\.I\\.F\\.|documento(?: nacional)?(?: de identidad)?|doc\\.)(?:\\s+(?:n[º°o]\\.?|n[uú]m(?:ero|\\.)?|nro\\.?))?\\s*[:#]?\\s*)(\\d{1,2}\\.?\\d{3}\\.?\\d{3}[\\s-]?[A-Za-z]?)${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  {
    type: "NIE",
    regex: rx(
      `(?:${START}(?:NIE|N\\.I\\.E\\.|NIF)\\s*[:#]?\\s*)([XYZxyz][\\s-]?\\d{7,8}[\\s-]?[A-Za-z]?)${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  {
    type: "PASAPORTE",
    regex: rx(
      `(?:${START}pasaporte(?:\\s+(?:n[º°o]\\.?|n[uú]mero))?\\s*[:#]?\\s*)([A-Z]{2,3}\\d{6,7}|\\d{8,9}[A-Z]?)${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  {
    type: "CIF",
    regex: rx(
      `(?:${START}(?:CIF|C\\.I\\.F\\.|NIF|N\\.I\\.F\\.)\\s*[:#]?\\s*)([A-Za-z][\\s-]?\\d{2}\\.?\\d{3}\\.?\\d{2}[\\s-]?[0-9A-Ja-j])${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  {
    type: "TARJETA_SANITARIA",
    regex: rx(
      `(?:${START}(?:tarjeta sanitaria|TSI|CIP(?:-[A-Z]+)?|c[oó]digo de identificaci[oó]n personal)(?:\\s+(?:n[º°o]\\.?|n[uú]mero))?\\s*[:#]?\\s*)([A-Z]{2,4}[ -]?\\d[\\dA-Z -]{6,16}[\\dA-Z])`,
      "gu",
    ),
    score: 0.9,
    group: 1,
  },
  // Phones: +34 or Spanish mobile and landline numbers, grouped or not.
  {
    type: "TELEFONO",
    regex: rx(`${B}\\+\\d{1,3}[\\s.-]?\\(?\\d{1,4}\\)?(?:[\\s.-]?\\d{2,4}){2,4}${E}`),
    score: 0.9,
  },
  {
    type: "TELEFONO",
    // "654 321 987", "612 34 56 78", "91 456 78 90", "954-12-34-56"
    regex: rx(
      `${B}(?:0034[\\s.-]?)?(?:[6789]\\d{2}(?:[\\s.-]\\d{3}){2}|[6789]\\d{2}(?:[\\s.-]\\d{2}){3}|[6789]\\d(?:[\\s.-]\\d{3})(?:[\\s.-]\\d{2}){2})${E}`,
    ),
    score: 0.75,
  },
  {
    type: "TELEFONO",
    regex: rx(`${B}[67]\\d{8}${E}`),
    score: 0.7,
  },
  {
    type: "TELEFONO",
    regex: rx(`${B}[89]\\d{8}${E}`),
    score: 0.5,
    context: CTX_PHONE,
    requireContext: true,
  },
  {
    type: "TELEFONO",
    regex: rx(`${B}\\(?\\d{2,4}\\)?[\\s.-]?\\d{3,4}[\\s.-]?\\d{3,4}${E}`),
    score: 0.5,
    context: CTX_PHONE,
    requireContext: true,
  },
  // Cars: current plates (1234 BCD) and old provincial ones (M-1234-AB).
  {
    type: "MATRICULA",
    regex: rx(`${B}\\d{4}[\\s-]?[BCDFGHJKLMNPRSTVWXYZ]{3}${E}`),
    score: 0.6,
    context: CTX_CAR,
  },
  {
    type: "MATRICULA",
    regex: rx(`${B}[A-Z]{1,2}[\\s-]?\\d{4}[\\s-]?[A-Z]{1,2}${E}`),
    score: 0.5,
    context: CTX_CAR,
    requireContext: true,
  },
  {
    type: "REF_CATASTRAL",
    regex: rx(`${B}\\d{7}[A-Z]{2}\\d{4}[A-Z]\\d{4}[A-Z]{2}${E}|${B}\\d{5}[A-Z]\\d{12}[A-Z]{2}${E}`),
    score: 0.9,
  },
  // Court and file numbers: "Procedimiento Ordinario 123/2024", "Autos nº 45/2023", "NIG 28079…".
  {
    type: "EXPEDIENTE",
    regex: rx(
      `(?:${START}(?:procedimiento(?:\\s+(?:ordinario|abreviado|monitorio|verbal|cambiario))?|juicio(?:\\s+(?:verbal|ordinario|r[aá]pido|monitorio))?|autos|recurso(?:\\s+de\\s+\\p{L}+)?|diligencias(?:\\s+previas|\\s+urgentes)?|sumario|ejecuci[oó]n(?:\\s+de\\s+t[ií]tulos\\s+\\p{L}+)?|despidos?|rollo|expediente|exp\\.|n\\.?i\\.?g\\.?|historia\\s+cl[ií]nica|n[º°o]\\.?\\s*h\\.?c\\.?|h\\.\\s?c\\.|n\\.?h\\.?c\\.?|n[º°o]\\.?\\s+(?:de\\s+)?(?:historia|colegiad[oa])|colegiad[oa]|p[oó]liza|contrato|siniestro|referencia|ref\\.|n[º°o]\\s+de\\s+(?:cliente|socio|colegiad[oa]|afiliaci[oó]n|expediente|pedido|factura))(?![\\p{L}])(?:\\s+(?:n[º°o]\\.?|n[uú]m(?:ero|\\.)?|nro\\.?|#))?\\s*[:#]?\\s*)(\\d[\\d\\-/.]*(?: \\d[\\d\\-/.]*)*|[A-Z0-9][A-Z0-9\\-/.]*\\d[A-Z0-9\\-/.]*)(?=[\\s,;:)\\]]|\\.(?:\\s|$)|$)`,
      "giu",
    ),
    score: 0.8,
    group: 1,
  },
  {
    type: "FECHA_NACIMIENTO",
    regex: rx(
      `(?:(?:fecha\\s+de\\s+nacimiento|data\\s+de\\s+naixement|data\\s+de\\s+nacemento|data\\s+de\\s+nacimento|jaiotze\\s+data|f\\.\\s?nac\\.?|nacid[oa]\\s+(?:el|en\\s+fecha)|naci[oó]\\s+el|fec\\.?\\s+nac\\.?)\\s*[:\\-]?\\s*)(\\d{1,2}[/\\-.]\\d{1,2}[/\\-.]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\s+de\\s+\\p{L}+\\s+de(?:l)?\\s+\\d{4})`,
      "giu",
    ),
    score: 0.95,
    group: 1,
  },
];

function hasContext(text: string, start: number, words: readonly string[]): boolean {
  const before = stripAccents(text.slice(Math.max(0, start - 45), start)).toLowerCase();
  return words.some((w) => before.includes(w));
}

function scoreOf(p: Pattern, text: string, value: string, start: number): number | null {
  let score = p.score;
  if (p.validate) {
    if (p.validate(value)) score = 1;
    else if (p.requireValid) return null;
  }
  if (p.context) {
    if (hasContext(text, start, p.context)) score = Math.max(score, 0.9);
    else if (p.requireContext) return null;
  }
  return score;
}

/** Every identifier, account, phone, email… in the text. Overlaps are resolved later. */
export function detectPatterns(text: string): Finding[] {
  const out: Finding[] = [];
  for (const p of PATTERNS) {
    for (const m of text.matchAll(p.regex)) {
      const g = p.group ?? 0;
      const raw = m[g];
      const at = m.indices?.[g];
      if (!raw || at === undefined) continue;
      const start = at[0];
      const value = raw.replace(/[\s.\-/]+$/u, "");
      const score = scoreOf(p, text, value, start);
      if (score === null || value.length < 3) continue;
      out.push({
        start,
        end: start + value.length,
        type: p.type,
        text: value,
        score,
        source: `patron:${p.type.toLowerCase()}`,
      });
    }
  }
  return out;
}
