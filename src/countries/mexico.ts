// México: CURP, RFC and CLABE with their check digits, the INE voter key, IMSS social security
// numbers, phones, addresses with colonia and postal code, amparo and other case numbers, the legal
// forms of its companies, public bodies, and names and places.

import { B, CTX_CAR, E, NO, type Pattern, rx } from "../detect/pattern.ts";
import { luhn } from "../detect/validators.ts";
import { onlyDigits, START } from "../text.ts";
import { MX_AMBIGUOUS, MX_GIVEN, MX_PLACES, MX_SURNAMES } from "./mexico-names.ts";
import type { AddressRule, RulePack } from "./pack.ts";

// ------------------------------------------------------------------------------ check digits

const CURP_DICTIONARY = "0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
const RFC_DICTIONARY = "0123456789ABCDEFGHIJKLMN&OPQRSTUVWXYZ Ñ";
/** Registered in the SAT as generic: a sale to the public, or to a foreigner. Nobody's own RFC. */
const GENERIC_RFC = new Set(["XAXX010101000", "XEXX010101000"]);

/** Each character's position in the dictionary times a weight that falls by one from `first`. */
function weighted(chars: string, dictionary: string, first: number): number {
  return [...chars].reduce((sum, c, i) => sum + dictionary.indexOf(c) * (first - i), 0);
}

/** Whether "YYMMDD" is a date that exists in one of the centuries. */
function isDate(yymmdd: string, centuries: readonly number[]): boolean {
  const [year, month, day] = [yymmdd.slice(0, 2), yymmdd.slice(2, 4), yymmdd.slice(4)].map(Number);
  return centuries.some((century) => {
    const date = new Date(Date.UTC(century + (year ?? 0), (month ?? 1) - 1, day));
    return date.getUTCMonth() === (month ?? 1) - 1 && date.getUTCDate() === day;
  });
}

const CURP_SHAPE = /^[A-Z]{4}\d{6}[HMX][A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}[A-Z\d]\d$/u;

/**
 * CURP, 18 characters: name initials, birth date, sex, state, inner consonants, a homonym key (a digit
 * before 2000, a letter after) and a check digit.
 */
export function isValidCurp(value: string): boolean {
  const c = value.replace(/[\s-]/gu, "").toUpperCase();
  if (!CURP_SHAPE.test(c)) return false;
  const century = /\d/u.test(c[16] ?? "") ? 1900 : 2000;
  if (!isDate(c.slice(4, 10), [century])) return false;
  return (10 - (weighted(c.slice(0, 17), CURP_DICTIONARY, 18) % 10)) % 10 === Number(c[17]);
}

/**
 * RFC: 13 characters for a person, 12 for a company. Initials, date, a homonym key and a check digit
 * computed modulo 11 over the SAT dictionary (a company's RFC is padded with a space on the left).
 */
export function isValidRfc(value: string): boolean {
  const r = value.replace(/[\s-]/gu, "").toUpperCase();
  const m = /^[A-ZÑ&]{3,4}(\d{6})[A-Z\d]{2}[A\d]$/u.exec(r);
  if (!m?.[1] || GENERIC_RFC.has(r) || !isDate(m[1], [1900, 2000])) return false;
  const padded = r.length === 12 ? ` ${r}` : r;
  const digit = 11 - (weighted(padded.slice(0, 12), RFC_DICTIONARY, 13) % 11);
  return (digit === 11 ? "0" : digit === 10 ? "A" : String(digit)) === r.at(-1);
}

const CLABE_WEIGHTS = [3, 7, 1];

/** CLABE, the 18-digit interbank account: bank (3), branch (3), account (11) and a check digit. */
export function isValidClabe(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 18) return false;
  const sum = [...d.slice(0, 17)].reduce(
    (acc, digit, i) => acc + ((Number(digit) * (CLABE_WEIGHTS[i % 3] ?? 0)) % 10),
    0,
  );
  return (10 - (sum % 10)) % 10 === Number(d[17]);
}

/** IMSS social security number, 11 digits whose last one is a Luhn check digit. */
export function isValidImss(value: string): boolean {
  const d = onlyDigits(value);
  return d.length === 11 && luhn(d);
}

// ----------------------------------------------------------------------------------- patterns

const STATE =
  "(?:AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)";
/** Month and day of a birth date, as in "850312". */
const MONTH_DAY = "(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])";
const BANK = "(?:0[0-7]\\d|1[0-6]\\d|6[0-8]\\d|7[0-2]\\d|9\\d{2})";
const RFC_SHAPE = `[A-ZÑ&]{3,4}[ -]?\\d{2}${MONTH_DAY}[ -]?[A-Z\\d]{2}[A\\d]`;
/** What a label like "RFC" may be followed by: "RFC:", "R.F.C. No.", "RFC número". */
const LABEL_TAIL = `(?![\\p{L}])\\s*(?:${NO}\\s*)?[:#.]?\\s*`;
const SEP = "[ \\t.-]";
/** An investigation file: "FGJCDMX/CUH-3/UI-2 C/D/01234/05-2024", "1234/2024", "NUC-123". */
const FILE_NUMBER =
  "([A-Z0-9][A-Z0-9\\-/.]*\\d[A-Z0-9\\-/.]*(?: [A-Z0-9\\-]+(?:/[A-Z0-9\\-]+)+)*)(?=[\\s,;:)\\]]|\\.(?:\\s|$)|$)";

const PATTERNS: Pattern[] = [
  {
    type: "CURP",
    regex: rx(
      `${B}[A-Z]{4}\\d{2}${MONTH_DAY}[HMX]${STATE}[B-DF-HJ-NP-TV-Z]{3}[A-Z\\d]\\d${E}`,
      "giu",
    ),
    score: 0.8,
    validate: isValidCurp,
  },
  // After its label even a CURP with a typo in the state or the date is masked.
  {
    type: "CURP",
    regex: rx(`(?:${START}CURP${LABEL_TAIL})([A-Z]{4}\\d{6}[A-Z\\d]{8})${E}`, "giu"),
    score: 0.9,
    validate: isValidCurp,
    group: 1,
  },
  {
    type: "RFC",
    regex: rx(`${B}${RFC_SHAPE}${E}`, "giu"),
    score: 0.6,
    validate: isValidRfc,
    requireValid: true,
  },
  // By its label: also with a wrong check digit, or without its last three characters.
  {
    type: "RFC",
    regex: rx(
      `(?:${START}(?:RFC|R\\.\\s?F\\.\\s?C\\.?|registro\\s+federal\\s+de\\s+contribuyentes)${LABEL_TAIL})(?!X[AE]XX[ -]?010101)([A-ZÑ&]{3,4}[ -]?\\d{6}(?:[ -]?[A-Z\\d]{3})?)${E}`,
      "giu",
    ),
    score: 0.9,
    validate: isValidRfc,
    group: 1,
  },
  // Clave de elector, the voter key printed on the INE card.
  {
    type: "CEDULA",
    regex: rx(`${B}[A-Z]{6}\\d{2}${MONTH_DAY}(?:0[1-9]|[12]\\d|3[0-3]|35)[HM]\\d{3}${E}`),
    score: 0.85,
  },
  // Professional licence: "cédula profesional 1234567".
  {
    type: "CEDULA",
    regex: rx(
      `(?:${START}c[eé]dula\\s+profesional(?:\\s+(?:federal|estatal))?${LABEL_TAIL})(\\d{7,8})${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  // CLABE, 18 digits, alone or in groups: "012 180 00123456789 9", "0121 8000 1234 5678 99". Banks
  // are numbered 002–072, 102–168, 600–689, 706–722 and 901–999, which leaves out half of the numbers.
  {
    type: "CUENTA",
    regex: rx(
      `${B}(?:${BANK}\\d{15}|${BANK}[ -]\\d{3}[ -]\\d{11}[ -]\\d|${BANK}\\d(?:[ -]\\d{4}){3}[ -]\\d{2})${E}`,
    ),
    score: 0.6,
    validate: isValidClabe,
    requireValid: true,
  },
  {
    type: "CUENTA",
    regex: rx(
      `(?:${START}(?:cuenta\\s+)?CLABE(?:\\s+interbancaria)?${LABEL_TAIL})(\\d[\\d -]{16,22}\\d)${E}`,
      "giu",
    ),
    score: 0.9,
    validate: isValidClabe,
    group: 1,
  },
  // IMSS number: eleven digits next to its label, whatever the check digit says.
  {
    type: "NSS",
    regex: rx(
      `(?:${START}(?:NSS|N\\.\\s?S\\.\\s?S\\.?|NUSS|IMSS|n[uú]m(?:ero|\\.)?\\s+de\\s+(?:seguridad\\s+social|afiliaci[oó]n))${LABEL_TAIL})(\\d{2}${SEP}?\\d{2}${SEP}?\\d{2}${SEP}?\\d{4}${SEP}?\\d)${E}`,
      "giu",
    ),
    score: 0.85,
    validate: isValidImss,
    group: 1,
  },
  // Case numbers are "number/year": "Amparo directo 123/2024", "toca 456/2023-II", "causa penal 12/2024".
  {
    type: "EXPEDIENTE",
    regex: rx(
      `(?:${START}(?:juicio\\s+de\\s+amparo(?:\\s+(?:directo|indirecto))?|amparo(?:\\s+(?:directo|indirecto|en\\s+revisi[oó]n))?|toca(?:\\s+(?:penal|civil))?|causa\\s+penal|averiguaci[oó]n\\s+previa|juicio\\s+(?:oral|ejecutivo|especial|ordinario)(?:\\s+(?:mercantil|civil|hipotecario|familiar))?)${LABEL_TAIL})(\\d{1,6}/\\d{2,4}(?:-[\\dIVXL]{1,4})?)${E}`,
      "giu",
    ),
    score: 0.85,
    group: 1,
  },
  // Investigation files have no fixed form: "FGJCDMX/CUH-3/UI-2 C/D/01234/05-2024", "NUC 1234".
  {
    type: "EXPEDIENTE",
    regex: rx(
      `(?:${START}(?:carpeta\\s+(?:de\\s+investigaci[oó]n|judicial|administrativa)|NUC|NIC)${LABEL_TAIL})${FILE_NUMBER}`,
      "giu",
    ),
    score: 0.8,
    group: 1,
  },
  // Phones. CDMX, Guadalajara and Monterrey have two-digit area codes: "55 1234 5678", "(33) 3123-4567".
  {
    type: "TELEFONO",
    regex: rx(`${B}(?:\\((?:55|33|81)\\)${SEP}?|(?:55|33|81)${SEP})\\d{4}${SEP}\\d{4}${E}`),
    score: 0.8,
  },
  {
    type: "TELEFONO",
    regex: rx(`${B}(?:55|33|81)${SEP}\\d{2}${SEP}\\d{2}${SEP}\\d{2}${SEP}\\d{2}${E}`),
    score: 0.8,
  },
  // Everywhere else a three-digit area code and seven digits: "(442) 123 4567", "722-123-4567".
  // 800 and 900 are toll-free numbers of businesses.
  {
    type: "TELEFONO",
    regex: rx(`${B}\\((?!(?:800|900)\\))[2-9]\\d{2}\\)${SEP}?\\d{3}${SEP}?\\d{4}${E}`),
    score: 0.8,
  },
  {
    type: "TELEFONO",
    regex: rx(`(?<!\\d${SEP})${B}(?!(?:800|900)${SEP})[2-9]\\d{2}${SEP}\\d{3}${SEP}\\d{4}${E}`),
    score: 0.7,
  },
  // Plates differ by state: "ABC-123-D", "ABC-12-34", "A12-BCD", "123-ABC". Only next to "placas".
  {
    type: "MATRICULA",
    regex: rx(
      `${B}(?:[A-Z]{3}[\\s-]\\d{3}[\\s-][A-Z]|[A-Z]{3}[\\s-]\\d{2}[\\s-]\\d{2}|[A-Z]\\d{2}[\\s-][A-Z]{3}|\\d{3}[\\s-][A-Z]{3})${E}`,
    ),
    score: 0.5,
    context: [...CTX_CAR, "automovil", "camioneta"],
    requireContext: true,
  },
];

// ----------------------------------------------------------------------------------- addresses

const VIA =
  "(?:Avenida|Av(?:da)?\\.|Calle|Boulevard|Bulevar|Blvd\\.?|Bvd\\.?|Calzada|Calz\\.|Cerrada|Cda\\.|Privada|Priv\\.|Andador|Prolongaci[oó]n|Prol\\.|Perif[eé]rico|Eje|Circuito|Cto\\.|Retorno|Paseo|Camino|Carretera|Callej[oó]n|Fraccionamiento|Fracc\\.|Diagonal|Viaducto|Rinconada|Pasaje)";
/** A capitalised word of a name, or an abbreviation that has its dot: "Gral.", "J.". */
const CAP =
  "(?:(?:Gral|Dr|Dra|Lic|Ing|Prof|Cnel|Cap|Sta|Sto|Mtro|Gob|Pdte|Fco|Prol|Calz|Cda)\\.|\\p{Lu}\\.|\\p{Lu}[\\p{L}\\p{N}'’\\-]*)";
const CONNECTOR = "(?:de|del|la|las|los|el)";
/**
 * A name: some leading numbers or connectors ("5 de", "16 de", "de los"), one real capitalised word and
 * more of them ("Insurgentes Sur", "Manuel Ávila Camacho"). A number or a "y" in the middle ends it.
 */
const SHORT_NAME = `(?:(?:\\d{1,2}|${CONNECTOR})[ \\t]+){0,3}\\p{Lu}[\\p{L}\\p{N}'’\\-]+(?:[ \\t]+(?:${CAP}|${CONNECTOR})){0,3}`;
const NAME = `(?:(?:\\d{1,2}|${CONNECTOR})[ \\t]+){0,3}\\p{Lu}[\\p{L}\\p{N}'’\\-]+(?:[ \\t]+(?:${CAP}|${CONNECTOR}|y[ \\t]+${CAP})){0,6}`;
/** "Calle 60 No. 500", "Eje 5 Norte #123": a street named by its number. */
const NUMBERED = "\\d{1,3}(?:[ \\t]+(?:Norte|Sur|Oriente|Poniente|Bis|[A-Z](?![\\p{L}])))*";
const MARK = "(?:#|(?:No|NO|N[º°])\\.?|n[º°]\\.?|(?i:n[uú]m\\.?|nro\\.?))[ \\t]*";
const BEFORE = "(?:,[ \\t]*|[ \\t]+)";
/** "45", "45B", "45 B", "12-B", "3-4": the number of the building, with its letter. */
const NUMBER =
  "\\d{1,5}(?:[A-Za-z]|[ \\t][A-Z](?![\\p{L}\\p{N}.]))?(?:[ \\t]*[-–/][ \\t]*(?:\\d{1,5}[A-Za-z]?|[A-Z](?![\\p{L}])))?";
/** "1234", "No. 45", "#45-B", "s/n". */
const HOUSE = `(?:${BEFORE}(?:${MARK})?${NUMBER}|${BEFORE}s/n)`;
/** "calle 5 de 6" is no address: with no name, the number of the building needs its mark. */
const STREET = `(?:${NAME}${HOUSE}|${NUMBERED}${BEFORE}${MARK}${NUMBER})`;
const UNIT_VALUE = "(?:\\d{1,5}[A-Za-z]?|[A-Z](?![\\p{L}]))";
/** "Int. 302", "Depto. 4B", "Mz. 5 Lt. 12": what comes after the building number. */
const UNIT = `(?:,?[ \\t]*(?i:Int\\.?|Interior|Ext\\.?|Exterior|Depto\\.?|Dpto\\.?|Departamento|Lote|Lt\\.?|Mz\\.?|Mza\\.?|Manzana|Edificio|Edif\\.?|Torre|Piso|Local|Oficina|Of\\.?|Nivel|Despacho)[ \\t.]*${UNIT_VALUE})*`;
/** "entre Juárez y Morelos", "esquina con Morelos". */
const CROSS = `(?:,?[ \\t]+(?i:entre|esq\\.|esquina(?:[ \\t]+con)?)[ \\t]+${SHORT_NAME}(?:[ \\t]+(?:y|e)[ \\t]+${SHORT_NAME})?)?`;
/** "Col. Del Valle", "Fracc. Las Palmas": the neighbourhood. */
const COLONIA = `(?:,?[ \\t]*(?i:Col\\.?|Colonia|Fracc\\.?|Fraccionamiento|Barrio|Unidad[ \\t]+Habitacional|Pueblo|Ejido|Residencial)[ \\t]+${SHORT_NAME})`;
const ALCALDIA = `(?:,?[ \\t]*(?i:Alcald[ií]a|Delegaci[oó]n|Del\\.|Municipio|Mpio\\.?)[ \\t]+${SHORT_NAME})?`;
const POSTAL = "(?:,?[ \\t]*(?i:C\\.?[ \\t]?P\\.?|c[oó]digo[ \\t]+postal)[ \\t]*\\d{5})?";

const ADDRESSES: AddressRule[] = [
  {
    // "Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle, Alcaldía Benito Juárez, C.P. 03100"
    regex: new RegExp(
      `${START}(?i:${VIA})[ \\t]+${STREET}${UNIT}${CROSS}${COLONIA}?${ALCALDIA}${POSTAL}`,
      "gu",
    ),
    score: 0.9,
    source: "patron:direccion_mx",
  },
  {
    // "Mz. 5 Lt. 12, Col. Santa María": blocks and plots, as in neighbourhoods without street numbers.
    regex: new RegExp(
      `${START}(?i:Mz\\.?|Mza\\.?|Manzana)[ \\t]*${UNIT_VALUE}[,;]?[ \\t]+(?i:Lt\\.?|Lote)[ \\t]*${UNIT_VALUE}${COLONIA}?${ALCALDIA}${POSTAL}`,
      "gu",
    ),
    score: 0.88,
    source: "patron:direccion_mx",
  },
];

// ------------------------------------------------------------------------------------------ pack

/** "de C.V.", "DE CV": the end of most Mexican company names. */
const DE_CV = "(?:\\s?(?i:de)\\s?C\\.?\\s?V\\.?)";

export const mexico: RulePack = {
  id: "MX",
  patterns: PATTERNS,
  addresses: ADDRESSES,
  orgSuffixes: [
    `S\\.\\s?A\\.\\s?P\\.\\s?I\\.?${DE_CV}?`,
    `S\\.\\s?A\\.\\s?B\\.?${DE_CV}?`,
    `S\\.\\s?A\\.${DE_CV}`,
    `SA${DE_CV}`,
    `S\\.?\\s?(?i:de)\\s?R\\.?\\s?L\\.?${DE_CV}?`,
    "S\\.\\s?N\\.\\s?C\\.",
    "S\\.\\s?en\\s?C\\.",
    "I\\.\\s?A\\.\\s?P\\.",
    // "A.C." is also "antes de Cristo": "siglo V A.C." and "500 A.C." are not companies.
    "(?<!(?:\\d|\\b[IVXLCM]{1,4})[ \\t]+)A\\.\\s?C\\.",
    "Sociedad\\s+An[oó]nima(?:\\s+Promotora\\s+de\\s+Inversi[oó]n)?\\s+de\\s+Capital\\s+Variable",
  ],
  orgSuffixKeys: [
    "s\\s?a\\s?p\\s?i(?: de c\\s?v)?",
    "s\\s?a\\s?b(?: de c\\s?v)?",
    "s\\s?a de c\\s?v",
    "s de r\\s?l(?: de c\\s?v)?",
    "s\\s?n\\s?c",
    "s en c",
    "i\\s?a\\s?p",
    "a\\s?c",
    "sociedad anonima (?:promotora de inversion )?de capital variable",
  ],
  orgKeywords: [
    "Abarrotes",
    "Papeler[ií]a",
    "Refaccionaria",
    "Tortiller[ií]a",
    "Panader[ií]a",
    "Carnicer[ií]a",
  ],
  titleAbbreviations: ["Dip", "Sen", "Gral"],
  titleWords: [
    "ciudadano",
    "ciudadana",
    "quejoso",
    "quejosa",
    "agraviado",
    "agraviada",
    "imputado",
    "imputada",
    "inculpado",
    "inculpada",
  ],
  personLabels: [
    "quejoso",
    "quejosa",
    "tercero interesado",
    "agraviado",
    "agraviada",
    "ofendido",
    "ofendida",
    "imputado",
    "imputada",
    "inculpado",
    "inculpada",
    "sentenciado",
    "sentenciada",
    "albacea",
    "derechohabiente",
    "contribuyente",
    "comodante",
    "comodatario",
    "donante",
    "donatario",
    "obligado solidario",
    "cuentahabiente",
    "acreditado",
    "acreditada",
  ],
  publicBodies: [
    "servicio de administracion tributaria",
    "instituto mexicano del seguro social",
    "imss",
    "issste",
    "instituto de seguridad y servicios sociales",
    "infonavit",
    "instituto del fondo nacional de la vivienda",
    "fovissste",
    "condusef",
    "profeco",
    "procuraduria federal del consumidor",
    "cofece",
    "cofepris",
    "instituto nacional",
    "comision nacional",
    "comision federal",
    "consejo de la judicatura",
    "registro publico de la propiedad",
    "registro agrario",
    "registro nacional de poblacion",
    "renapo",
    "suprema corte de justicia",
    "tribunal federal",
    "tribunal electoral",
    "tribunal superior de justicia",
    "poder judicial",
    "fiscalia general",
    "cndh",
    "banco de mexico",
    "secretaria de",
    "tesoreria",
    "camara de diputados",
    "camara de senadores",
    "congreso de la union",
    "notaria publica",
    "junta federal de conciliacion",
    "junta local de conciliacion",
    "centro federal de conciliacion",
    "centro de conciliacion",
    "petroleos mexicanos",
    "pemex",
    "inegi",
    "gobierno de la ciudad de mexico",
    "gobierno del estado",
    "presidencia municipal",
    "palacio municipal",
  ],
  given: MX_GIVEN,
  surnames: MX_SURNAMES,
  ambiguous: MX_AMBIGUOUS,
  places: MX_PLACES,
};
