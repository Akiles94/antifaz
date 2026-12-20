// Ecuador: cédula and RUC with their check digits, phones, Quito and Guayaquil addresses,
// judicial case numbers, public bodies, and names and places.

import { B, CTX_PHONE, E, type Pattern, rx } from "../detect/pattern.ts";
import { onlyDigits, START } from "../text.ts";
import { EC_AMBIGUOUS, EC_GIVEN, EC_PLACES, EC_SURNAMES } from "./ecuador-names.ts";
import type { AddressRule, RulePack } from "./pack.ts";

// ------------------------------------------------------------------------------ check digits

/** Province codes: 01–24, and 30 for Ecuadorians registered abroad. */
const PROVINCE = "(?:0[1-9]|1\\d|2[0-4])";

function provinceOk(digits: string): boolean {
  const province = Number(digits.slice(0, 2));
  return (province >= 1 && province <= 24) || province === 30;
}

/** Cédula: province (2), a third digit below 6, six digits and a modulo-10 check digit. */
export function isValidEcCedula(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 10 || !provinceOk(d) || Number(d[2]) > 5) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const n = Number(d[i]) * (i % 2 === 0 ? 2 : 1);
    sum += n > 9 ? n - 9 : n;
  }
  return (10 - (sum % 10)) % 10 === Number(d[9]);
}

/** The check digit at `at` is `11 - (weighted sum mod 11)`, or 0 when the remainder is 0. */
function modulo11(d: string, weights: readonly number[], at: number): boolean {
  const sum = weights.reduce((acc, w, i) => acc + Number(d[i]) * w, 0);
  const remainder = sum % 11;
  return (remainder === 0 ? 0 : 11 - remainder) === Number(d[at]);
}

/**
 * RUC, 13 digits. A person: their cédula + establishment "001". A private company (third digit 9):
 * modulo 11 on nine digits. A public body (third digit 6): modulo 11 on eight digits.
 */
export function isValidEcRuc(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 13 || !provinceOk(d)) return false;
  const kind = Number(d[2]);
  if (kind < 6) return isValidEcCedula(d.slice(0, 10)) && d.slice(10) !== "000";
  if (kind === 9) return modulo11(d, [4, 3, 2, 7, 6, 5, 4, 3, 2], 9) && d.slice(10) !== "000";
  if (kind === 6) return modulo11(d, [3, 2, 7, 6, 5, 4, 3, 2], 8) && d.slice(9) !== "0000";
  return false;
}

// ----------------------------------------------------------------------------------- patterns

const PATTERNS: Pattern[] = [
  {
    type: "CEDULA",
    regex: rx(`${B}${PROVINCE}[0-5]\\d{6}-?\\d${E}`),
    score: 0.6,
    validate: isValidEcCedula,
    requireValid: true,
  },
  {
    type: "RUC",
    regex: rx(`${B}(?:${PROVINCE}|30)\\d{11}${E}`),
    score: 0.6,
    validate: isValidEcRuc,
    requireValid: true,
  },
  // Judicial process numbers: "17230-2023-01234", "09332-2022-00123G".
  {
    type: "EXPEDIENTE",
    regex: rx(`${B}\\d{5}-\\d{4}-\\d{5}[A-Z]{0,2}${E}`),
    score: 0.85,
  },
  // Mobiles: "099 123 4567", "0991234567", "0991 234 567".
  {
    type: "TELEFONO",
    regex: rx(`${B}09[\\s.-]?\\d[\\s.-]?\\d{3}[\\s.-]?\\d{4}${E}`),
    score: 0.8,
  },
  {
    type: "TELEFONO",
    regex: rx(`${B}09\\d{2}[\\s.-]\\d{3}[\\s.-]\\d{3}${E}`),
    score: 0.8,
  },
  // Landlines with their area code and some separator: "(02) 234-5678", "04 234 5678", "02-2345678".
  {
    type: "TELEFONO",
    regex: rx(
      `${B}(?:\\(0?[2-7]\\)[\\s.-]?\\d{3}[\\s.-]?\\d{4}|0[2-7][\\s.-]\\d{3}[\\s.-]?\\d{4}|0[2-7][\\s.-]?\\d{3}[\\s.-]\\d{4})${E}`,
    ),
    score: 0.75,
  },
  // Without separators ("022345678") it is a landline only next to a word like "teléfono".
  {
    type: "TELEFONO",
    regex: rx(`${B}0[2-7]\\d{7}${E}`),
    score: 0.5,
    context: CTX_PHONE,
    requireContext: true,
  },
];

// ----------------------------------------------------------------------------------- addresses

const WORD = "(?:\\p{Lu}[\\p{L}\\p{N}'’.\\-]*|\\d+|de|del|la|las|los)";
const WORDS = `${WORD}(?:[ \\t]+${WORD}){0,4}`;
const VIA = "(?:Avda?\\.|Av\\.|Avenida|Calle|Pasaje|Pje\\.|Camino|V[ií]a|Panamericana|Callej[oó]n)";
/** Quito's grid: N (norte), S, E, O (oeste) with the street number, then the house number: "N24-123". */
const QUITO = "[NSEO][eE]?\\d{1,3}[A-Za-z]?[ ]?[-–][ ]?\\d{1,3}";
/** The cross street: "y Colón", "entre Sucre y Bolívar". */
const CROSS = `[ \\t]+(?:y|e|entre)[ \\t]+(?!(?i:${VIA})(?![\\p{L}]))${WORD}(?:[ \\t]+${WORD}){0,2}`;
/** A house number: "1234", "12B", "3-45". */
const HOUSE = "(?:\\d{1,4}[A-Za-z]?|\\d{1,3}[ ]?[-–][ ]?\\d{1,3})";
/** A block and a plot or house: "Mz. 105 Solar 4", "Manzana F Villa 12". */
const PLOT = "(?:\\d{1,4}[A-Za-z]?|[A-Z])(?![\\p{L}\\p{N}])";

const ADDRESSES: AddressRule[] = [
  {
    regex: new RegExp(`${START}(?i:${VIA})[ \\t]+(?:${WORDS}[ \\t]+)?${QUITO}(?:${CROSS})?`, "gu"),
    score: 0.9,
    source: "patron:direccion_ec",
  },
  {
    // "Av. 9 de Octubre 1234 y Pichincha": Spanish rules would take the "y" for a letter of the number.
    regex: new RegExp(`${START}(?i:${VIA})[ \\t]+${WORDS}[ \\t]+${HOUSE}${CROSS}`, "gu"),
    score: 0.9,
    source: "patron:direccion_ec",
  },
  {
    regex: new RegExp(
      `${START}(?:(?i:Cdla\\.?|Ciudadela|Urb\\.?|Urbanizaci[oó]n|Cooperativa|Coop\\.|Conjunto|Barrio|Sector)[ \\t]+${WORDS}[,;]?[ \\t]*)?(?i:Mz\\.?|Mza\\.?|Manzana)[ \\t]*${PLOT}[,;]?[ \\t]+(?i:Solar|Villa|Lote|Lt\\.?|Casa)[ \\t]*${PLOT}`,
      "gu",
    ),
    score: 0.88,
    source: "patron:direccion_ec",
  },
];

// ------------------------------------------------------------------------------------------ pack

export const ecuador: RulePack = {
  id: "EC",
  patterns: PATTERNS,
  addresses: ADDRESSES,
  // "E.P." is a public company (Empresa Pública); the other legal forms are in latam.ts.
  orgSuffixes: ["E\\.\\s?P\\."],
  publicBodies: [
    "servicio de rentas internas",
    "instituto ecuatoriano de seguridad social",
    "iess",
    "funcion judicial",
    "consejo de la judicatura",
    "corte nacional de justicia",
    "corte provincial",
    "corte constitucional del ecuador",
    "unidad judicial",
    "fiscalia general del estado",
    "defensoria publica",
    "defensoria del pueblo",
    "asamblea nacional",
    "superintendencia de",
    "servicio nacional de aduana",
    "senae",
    "agencia nacional de transito",
    "banco central del ecuador",
    "gobierno autonomo descentralizado",
    "consejo nacional electoral",
    "registro de datos publicos",
    "dinardap",
    "senescyt",
    "municipio de",
    "prefectura de",
    "gobernacion de",
  ],
  given: EC_GIVEN,
  surnames: EC_SURNAMES,
  ambiguous: EC_AMBIGUOUS,
  places: EC_PLACES,
};
