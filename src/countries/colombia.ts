// Colombia: NIT with its check digit, phones, the grid addresses of its cities ("Calle 72 # 10-34"),
// radicados (case numbers), property registration numbers, public bodies, and names and places.

import { B, E, NO, type Pattern, rx } from "../detect/pattern.ts";
import { onlyDigits, START } from "../text.ts";
import { CO_AMBIGUOUS, CO_GIVEN, CO_PLACES, CO_SURNAMES } from "./colombia-names.ts";
import type { AddressRule, RulePack } from "./pack.ts";

// ------------------------------------------------------------------------------ check digits

/** Weights of the DIAN check digit, from the last digit of the number to the first. */
const NIT_WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

/** NIT: the number and its check digit ("900.123.456-7"), computed modulo 11 by the DIAN. */
export function isValidCoNit(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length < 8 || d.length > 16) return false;
  const body = d.slice(0, -1);
  const sum = [...body].reduce(
    (acc, digit, i) => acc + Number(digit) * (NIT_WEIGHTS[body.length - 1 - i] ?? 0),
    0,
  );
  const remainder = sum % 11;
  return (remainder > 1 ? 11 - remainder : remainder) === Number(d.at(-1));
}

// ----------------------------------------------------------------------------------- patterns

const PATTERNS: Pattern[] = [
  {
    type: "NIT",
    regex: rx(`${B}(?:\\d{1,3}(?:[.,]\\d{3}){2,3}|\\d{8,10})[ ]?-[ ]?\\d${E}`),
    score: 0.6,
    validate: isValidCoNit,
    requireValid: true,
  },
  // Radicado: DANE code (5), corporation (2), specialty (2), court (3), year (4), number (5), instance (2).
  {
    type: "EXPEDIENTE",
    regex: rx(
      `${B}\\d{5}[ -]?\\d{2}[ -]?\\d{2}[ -]?\\d{3}[ -]?(?:19|20)\\d{2}[ -]?\\d{5}[ -]?\\d{2}${E}`,
    ),
    score: 0.9,
  },
  // Folio de matrícula inmobiliaria: registry circle and number, "50C-1234567", "001-123456".
  {
    type: "REF_CATASTRAL",
    regex: rx(
      `(?:${START}(?:matr[ií]cula\\s+inmobiliaria|folio\\s+de\\s+matr[ií]cula(?:\\s+inmobiliaria)?|F\\.?M\\.?I\\.?)(?![\\p{L}])\\s*(?:${NO}\\s*)?[:#]?\\s*)(\\d{2,3}[A-Z]?\\s?-\\s?\\d{3,9})${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  // Mobiles, 10 digits from 300 to 359: "300 123 4567", "3001234567", "+57 300 123 4567".
  {
    type: "TELEFONO",
    regex: rx(`${B}(?:\\(?\\+?57\\)?[\\s.-]?)?3[0-5]\\d[\\s.-]?\\d{3}[\\s.-]?\\d{4}${E}`),
    score: 0.8,
  },
  // Landlines with their area code, 601 to 608: "(601) 234 5678", "604 321 4567".
  {
    type: "TELEFONO",
    regex: rx(`${B}(?:\\(?\\+?57\\)?[\\s.-]?)?\\(?60[1-8]\\)?[\\s.-]?\\d{3}[\\s.-]?\\d{4}${E}`),
    score: 0.75,
  },
];

// ----------------------------------------------------------------------------------- addresses

const VIA =
  "(?:Calle|Cll?\\.|Carrera|Cra\\.?|Kra\\.?|Kr\\.|Cr\\.|Diagonal|Dg\\.|Diag\\.|Transversal|Tv\\.|Trans\\.|Avenida(?:[ \\t]+(?:Calle|Carrera))?|Av\\.(?:[ \\t]*(?:Calle|Carrera|Cl\\.|Cra\\.))?|Autopista|Circular|Circunvalar)";
/** A street or avenue number, with its letters: "72", "8A", "15 A Bis", "43A". */
const NUM =
  "\\d{1,3}(?:[ \\t]?[A-Z](?![\\p{L}]))?(?:[ \\t]?(?i:bis))?(?:[ \\t]?[A-Z](?![\\p{L}]))?";
const ORIENT = "(?:[ \\t]+(?i:sur|norte|este|oeste))?";
const SEP = "[ \\t]*(?:#|(?i:n[oº°]\\.?|nro\\.?|n[uú]m(?:ero|\\.)?))[ \\t]*";
const UNIT = "(?:\\d{1,5}[A-Za-z]?|[A-Z](?![\\p{L}]))";
/** "Torre B", "Apartamento 502", "Oficina 1201": what comes after the grid number. */
const EXTRA = `(?:,?[ \\t]*(?i:Torre|Interior|Int\\.|Apto\\.?|Apartamento|Apt\\.?|Casa|Piso|Oficina|Of\\.|Local|Lc\\.|Bodega|Etapa|Edificio|Ed\\.|Bloque|Manzana|Mz\\.?|Conjunto)[ \\t]*${UNIT})*`;

const ADDRESSES: AddressRule[] = [
  {
    // "Carrera 7 # 71-21 Torre B Oficina 1201", "Calle 10 Sur # 43A-20", "Cl. 100 No. 8A-55"
    regex: new RegExp(
      `${START}(?i:${VIA})[ \\t]+${NUM}${ORIENT}${SEP}${NUM}[ \\t]*[-–][ \\t]*\\d{1,3}${ORIENT}${EXTRA}`,
      "gu",
    ),
    score: 0.9,
    source: "patron:direccion_co",
  },
  {
    // "Carrera 7 con Calle 72"
    regex: new RegExp(
      `${START}(?i:${VIA})[ \\t]+${NUM}${ORIENT}[ \\t]+(?i:con|y|esquina|esq\\.)[ \\t]+(?i:${VIA})[ \\t]+${NUM}`,
      "gu",
    ),
    score: 0.8,
    source: "patron:direccion_co",
  },
];

// ------------------------------------------------------------------------------------------ pack

export const colombia: RulePack = {
  id: "CO",
  patterns: PATTERNS,
  addresses: ADDRESSES,
  publicBodies: [
    "direccion de impuestos y aduanas nacionales",
    "registraduria",
    "fiscalia general de la nacion",
    "procuraduria",
    "contraloria",
    "superintendencia de",
    "rama judicial",
    "consejo superior de la judicatura",
    "corte suprema de justicia",
    "corte constitucional",
    "consejo de estado",
    "camara de comercio",
    "alcaldia",
    "gobernacion",
    "migracion colombia",
    "policia nacional",
    "banco de la republica",
    "congreso de la republica",
    "departamento administrativo",
    "personeria",
    "notaria",
    "colpensiones",
    "ugpp",
    "icbf",
    "invima",
    "registro unico nacional de transito",
    "instituto colombiano",
  ],
  given: CO_GIVEN,
  surnames: CO_SURNAMES,
  ambiguous: CO_AMBIGUOUS,
  places: CO_PLACES,
};
