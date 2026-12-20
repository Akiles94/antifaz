// Argentina: CUIT, CUIL and CDI with their check digit, CBU and payment aliases, phones with their
// area codes, plates, case numbers, addresses with floor, apartment and cross streets, the legal
// forms of its companies, public bodies, and names and places.

import { B, CTX_CAR, CTX_PHONE, E, LABEL_TAIL, type Pattern, rx } from "../detect/pattern.ts";
import { onlyDigits, START } from "../text.ts";
import { AR_GIVEN, AR_PLACES, AR_SURNAMES } from "./argentina-names.ts";
import type { AddressRule, RulePack } from "./pack.ts";
import { HOUSE, NAME, NUMBERED, SHORT_NAME, STREET } from "./streets.ts";

// ------------------------------------------------------------------------------ check digits

const CUIT_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
/** People start with 20, 23, 24 or 27; companies and other entities with 30, 33 or 34. */
const CUIT_PREFIXES = new Set(["20", "23", "24", "27", "30", "33", "34"]);

/** CUIT, CUIL or CDI: prefix (2), the DNI or company number (8) and a modulo-11 check digit. */
export function isValidCuit(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 11 || !CUIT_PREFIXES.has(d.slice(0, 2))) return false;
  const sum = [...d.slice(0, 10)].reduce(
    (acc, c, i) => acc + Number(c) * (CUIT_WEIGHTS[i] ?? 0),
    0,
  );
  const digit = 11 - (sum % 11);
  return digit !== 10 && (digit === 11 ? 0 : digit) === Number(d[10]);
}

const CBU_BANK_WEIGHTS = [7, 1, 3, 9, 7, 1, 3];
const CBU_ACCOUNT_WEIGHTS = [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3];

/** Whether the last digit of the block is the check digit of the others, weighted. */
function cbuBlock(block: string, weights: readonly number[]): boolean {
  const sum = [...block.slice(0, -1)].reduce((acc, c, i) => acc + Number(c) * (weights[i] ?? 0), 0);
  return (10 - (sum % 10)) % 10 === Number(block.at(-1));
}

/** CBU, 22 digits in two blocks: bank, branch and a check digit (8), account and a check digit (14). */
export function isValidCbu(value: string): boolean {
  const d = onlyDigits(value);
  return (
    d.length === 22 &&
    cbuBlock(d.slice(0, 8), CBU_BANK_WEIGHTS) &&
    cbuBlock(d.slice(8), CBU_ACCOUNT_WEIGHTS)
  );
}

// ----------------------------------------------------------------------------------- patterns

const SEP = "[ \\t.-]";
const PREFIX = "(?:20|23|24|27|30|33|34)";
/** "alias" in a transfer: lower case or upper case, words joined by dots or dashes. */
const ALIAS =
  "(?=[A-Za-z0-9.-]{6})((?:[a-z0-9]+(?:[.-][a-z0-9]+){1,3})|(?:[A-Z0-9]+(?:[.-][A-Z0-9]+){1,3}))";

const PATTERNS: Pattern[] = [
  // CUIT, CUIL and CDI have one number for people and companies: "20-12345678-6", "30712345678".
  {
    type: "CUIT",
    regex: rx(`${B}${PREFIX}(?:-\\d{8}-\\d|[ ]\\d{8}[ ]\\d|\\d{9})${E}`),
    score: 0.6,
    validate: isValidCuit,
    requireValid: true,
  },
  {
    type: "CUIT",
    regex: rx(
      `(?:${START}(?:CUIT[ ]?/[ ]?CUIL|CUIT|CUIL|CDI|C\\.U\\.I\\.[TL]\\.?|clave\\s+[uú]nica\\s+de\\s+identificaci[oó]n\\s+(?:tributaria|laboral))${LABEL_TAIL})(\\d{2}[ .-]?\\d{8}[ .-]?\\d)${E}`,
      "giu",
    ),
    score: 0.9,
    validate: isValidCuit,
    group: 1,
  },
  // CBU in one piece or in groups: "0140010671234567890125", "01400106 71234567890125".
  {
    type: "CUENTA",
    regex: rx(`${B}(?:\\d{22}|\\d{8}[ -]\\d{14}|\\d{4}(?:[ -]\\d{4}){4}[ -]\\d{2})${E}`),
    score: 0.6,
    validate: isValidCbu,
    requireValid: true,
  },
  // CVU, the virtual wallets' CBU, does not always pass the check digits: its label is enough.
  {
    type: "CUENTA",
    regex: rx(
      `(?:${START}(?:CBU[ ]?/[ ]?CVU|CBU|CVU|C\\.B\\.U\\.|clave\\s+(?:bancaria|virtual)\\s+uniforme)${LABEL_TAIL})(\\d(?:[ -]?\\d){19,25})${E}`,
      "giu",
    ),
    score: 0.9,
    validate: isValidCbu,
    group: 1,
  },
  // The alias that replaces the CBU: "alias: juan.perez.mp", "alias CBU hernan.quiroga.mp".
  {
    type: "CUENTA",
    regex: rx(
      `(?:${START}(?i:alias)(?:[ \\t]+(?i:cbu|cvu|bancario|de[ \\t]+(?:cbu|cvu|pago|transferencias?|cuenta|mercado[ \\t]*pago)))?[ \\t]*(?::|[ \\t](?i:es))?[ \\t]*)${ALIAS}(?![A-Za-z0-9@])`,
      "gu",
    ),
    score: 0.85,
    group: 1,
  },
  // "mi DNI es 35.123.456": the plain "DNI 35.123.456" is a Spanish rule already.
  {
    type: "DNI",
    regex: rx(
      `(?:${START}(?:DNI|D\\.N\\.I\\.|documento(?:\\s+nacional(?:\\s+de\\s+identidad)?)?)(?![\\p{L}])(?:[\\s:,]+(?:es|el|la|de|con)(?![\\p{L}]))+[\\s:,]*)(\\d{1,2}\\.?\\d{3}\\.?\\d{3})${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  // Case numbers: "Expte. N° 12345/2023", "CUIJ: 21-02548754-3", "IPP 12-00-012345-23/00".
  {
    type: "EXPEDIENTE",
    regex: rx(
      `(?:${START}(?:expte\\.?|CUIJ|I\\.?P\\.?P\\.?)${LABEL_TAIL})([A-Z0-9][A-Z0-9\\-/.]*\\d[A-Z0-9\\-/.]*)(?=[\\s,;:)\\]]|\\.(?:\\s|$)|$)`,
      "giu",
    ),
    score: 0.85,
    group: 1,
  },
  // Phones in Buenos Aires: "011 4567-8901", "(011) 15-5123-4567", "11 5555-1234".
  {
    type: "TELEFONO",
    regex: rx(`${B}(?:\\(0?11\\)${SEP}?|0?11${SEP})(?:15${SEP}?)?\\d{4}${SEP}\\d{4}${E}`),
    score: 0.9,
  },
  // Elsewhere the area code has 3 or 4 digits and starts with 0: "(0351) 456-7890", "0261 15-512-3456".
  {
    type: "TELEFONO",
    regex: rx(
      `${B}(?:\\(0[23]\\d{2,3}\\)${SEP}?|0[23]\\d{2,3}${SEP})(?:15${SEP}?)?\\d{2,3}${SEP}?\\d{4}${E}`,
    ),
    score: 0.9,
  },
  // A mobile without its area code: "15 5123-4567". Landlines of 8 digits need the word "teléfono".
  {
    type: "TELEFONO",
    regex: rx(`${B}15${SEP}\\d{4}${SEP}\\d{4}${E}`),
    score: 0.7,
  },
  {
    type: "TELEFONO",
    regex: rx(`${B}[2-6]\\d{3}[ -]\\d{4}${E}`),
    score: 0.5,
    context: CTX_PHONE,
    requireContext: true,
  },
  // Plates: "AB 123 CD" (Mercosur), "ABC 123" (old), "A 123 BCD" and "123 ABC" (motorbikes).
  {
    type: "MATRICULA",
    regex: rx(
      `${B}(?:[A-Z]{2}[ -]?\\d{3}[ -]?[A-Z]{2}|[A-Z]{3}[ -]?\\d{3}|[A-Z][ -]?\\d{3}[ -]?[A-Z]{3}|\\d{3}[ -]?[A-Z]{3})${E}`,
    ),
    score: 0.5,
    context: [...CTX_CAR, "dominio", "patente", "automovil", "camioneta"],
    requireContext: true,
  },
];

// ----------------------------------------------------------------------------------- addresses

const VIA =
  "(?:Avenida|Av(?:da?)?\\.|Calle|Bv\\.?|Bvar\\.?|Bvard\\.?|Boulevard|Bulevar|Pasaje|Pje\\.|Diagonal|Diag\\.|Camino|Peatonal|Costanera)";
/** A capital letter of a door, quoted or not: B, "B", “B”. */
const LETTER = "[\"“«']?[A-Z](?![\\p{L}\\p{N}])[\"”»']?";
const ORDINAL = "(?:[º°ª]|(?:ro|er|do|to|vo|mo|no)\\.?)";
/** "5° B", "piso 8° \"C\"", "PB", "2do. A", "1° Piso": the floor and its door. */
const FLOOR = `(?:\\d{1,2}${ORDINAL}(?:[ \\t]*(?i:piso))?|(?i:piso|p\\.)[ \\t]*(?:\\d{1,2}${ORDINAL}?|PB)|PB)(?:[ \\t]*${LETTER})?`;
/** "Dto. 4", "Of. 304", "Local 12", "Casa 7", "UF 5". */
const UNIT = `(?i:Dto|Dpto|Depto|Departamento|Of|Oficina|Local|Torre|UF|Unidad[ \\t]+Funcional|Casa|Lote|Mza|Manzana|Monoblock|Sector|Edificio|Edif|Escalera|Esc|Entrepiso)\\.?[ \\t]*(?:\\d{1,4}[A-Za-z]?|${LETTER})`;
const EXTRA = `(?:,?[ \\t]*(?:${FLOOR}|${UNIT}))*`;
const CROSS_STREET = `(?:${SHORT_NAME}|${NUMBERED})`;
/** "entre 50 y 51", "entre Mitre y Belgrano", "esquina Jujuy": streets are also told by their corners. */
const CROSS = `(?:,?[ \\t]+(?:(?i:entre(?:[ \\t]+calles)?)[ \\t]+${CROSS_STREET}[ \\t]+(?i:y|e)[ \\t]+${CROSS_STREET}|(?i:esq\\.|esquina)(?:[ \\t]+(?i:con|de))?[ \\t]+${CROSS_STREET}))?`;
/** "B° Centro", "Barrio Los Olivos". */
const BARRIO = `(?:,?[ \\t]*(?i:B[º°]|Barrio)[ \\t]+${SHORT_NAME})?`;
/** The words that say where somebody lives: a street may then come with no "calle" or "avenida". */
const LIVES = `(?i:domicilio|domiciliad[oa]|sit[oa]|ubicad[oa]|radicad[oa]|reside|resid[eo]|vive|con[ \\t]+sede)(?:[ \\t]+(?i:real|legal|procesal|especial|constituido|fiscal|comercial|laboral|electr[oó]nico))?(?:[ \\t]+en|[ \\t]*:)[ \\t]+(?:(?:la|el)[ \\t]+)?`;
/** "vive en Mendoza 25 años" is no address: a number that counts something is not a house number. */
const NOT_COUNT =
  "(?![ \\t]+(?i:a[ñn]os?|meses|mes|d[ií]as?|semanas?|horas?|km|veces|personas|habitantes|%))";

const ADDRESSES: AddressRule[] = [
  {
    // "Av. Santa Fe 3421, 5° "B"", "Bv. Oroño 1250, 2° A", "calle 7 N° 1234 entre 50 y 51, La Plata"
    regex: new RegExp(`${START}(?i:${VIA})[ \\t]+${STREET}${EXTRA}${CROSS}${BARRIO}`, "gu"),
    score: 0.9,
    source: "patron:direccion_ar",
  },
  {
    // "domicilio en Bartolomé Mitre 434": most streets of Argentina are written with no "calle".
    regex: new RegExp(
      `(?<=${START}${LIVES})${NAME}${HOUSE}(?<![\\p{N}]{5})(?![\\p{N}])${NOT_COUNT}${EXTRA}${CROSS}${BARRIO}`,
      "gu",
    ),
    score: 0.88,
    source: "patron:direccion_ar",
  },
  {
    // The postal code after its label: "C.P. 1425", "CP X5000", "código postal C1425BGW".
    regex: new RegExp(
      `(?<=${START}(?i:C\\.?P\\.?|CPA|c[oó]digo[ \\t]+postal)[ \\t]*[:#]?[ \\t]*)(?:[A-Z]\\d{4}[A-Z]{3}|[A-Z]\\d{4}|\\d{4})(?![\\p{L}\\p{N}])`,
      "gu",
    ),
    score: 0.8,
    source: "patron:codigo_postal",
  },
];

// ------------------------------------------------------------------------------------------ pack

export const argentina: RulePack = {
  id: "AR",
  patterns: PATTERNS,
  addresses: ADDRESSES,
  orgSuffixes: [
    "S\\.?\\s?R\\.?\\s?L\\.?",
    // "S.A.I.C.", "S.A.C.I.F.": written with no spaces, so that "S.A. J. Pérez" is not one.
    "S\\.\\s?A\\.(?:[A-Z]\\.){1,6}",
    "S\\.\\s?H\\.",
    "Sociedad\\s+de\\s+Responsabilidad\\s+Limitada",
  ],
  orgSuffixKeys: [
    "s\\s?r\\s?l",
    "s\\s?a(?:\\s[a-z]){1,6}",
    "s\\s?h",
    "sociedad de responsabilidad limitada",
  ],
  orgKeywords: [
    "Almac[eé]n",
    "Kiosco",
    "Verduler[ií]a",
    "Rotiser[ií]a",
    "Fiamber[ií]a",
    "Librer[ií]a",
    "Gomer[ií]a",
    "Corral[oó]n",
    "Sanatorio",
    "Frigor[ií]fico",
    "Mutual",
    "Sindicato",
  ],
  titleAbbreviations: ["Esc", "Cdor", "Cdora", "Agrim"],
  titleWords: [
    "escribano",
    "escribana",
    "martillero",
    "martillera",
    "agrimensor",
    "agrimensora",
    "locador",
    "locadora",
    "locatario",
    "locataria",
    "garante",
    "fiadora",
    "heredero",
    "heredera",
    "damnificado",
    "damnificada",
  ],
  personLabels: [
    "locador",
    "locadora",
    "locatario",
    "locataria",
    "garante",
    "fiadora",
    "heredero",
    "heredera",
    "damnificado",
    "damnificada",
    "cesionaria",
    "mandataria",
    "escribano",
    "escribana",
  ],
  publicBodies: [
    "administracion federal de ingresos publicos",
    "afip",
    "agencia de recaudacion y control aduanero",
    "arca",
    "arba",
    "agip",
    "administracion nacional de la seguridad social",
    "anses",
    "instituto nacional de servicios sociales",
    "pami",
    "banco central de la republica argentina",
    "bcra",
    "banco de la nacion argentina",
    "banco de la provincia",
    "instituto nacional de estadistica",
    "indec",
    "anmat",
    "poder judicial",
    "corte suprema de justicia de la nacion",
    "camara nacional",
    "camara federal",
    "camara de apelaciones",
    "juzgado nacional",
    "juzgado federal",
    "ministerio publico",
    "defensoria",
    "consejo de la magistratura",
    "inspeccion general de justicia",
    "registro nacional de las personas",
    "renaper",
    "registro de la propiedad inmueble",
    "registro nacional de la propiedad del automotor",
    "dnrpa",
    "direccion nacional de migraciones",
    "superintendencia de",
    "municipalidad de",
    "gobierno de la ciudad",
    "gobierno de la provincia",
    "colegio publico de abogados",
    "colegio de escribanos",
  ],
  given: AR_GIVEN,
  surnames: AR_SURNAMES,
  places: AR_PLACES,
};
