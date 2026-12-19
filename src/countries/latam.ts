// What Spanish-speaking Latin America has in common: the "cédula", bank accounts named by their
// label, plates, case numbers, the titles and form labels of its legal documents, and the legal
// forms its companies use. Country packs add what is specific to each country.

import { B, CTX_CAR, E, NO, type Pattern, rx } from "../detect/pattern.ts";
import { START } from "../text.ts";
import type { RulePack } from "./pack.ts";

/** What may stand between "cédula" and the number: "cédula No. 123", "cédula, la 123", "cédula es la 123". */
const FILLER = `(?:[\\s:,]+(?:${NO}|es|la|el|de|con|y|tambi[eé]n|bajo)(?![\\p{L}]))*[\\s:,]*`;

const PATTERNS: Pattern[] = [
  // National identity cards: Ecuador's cédula de ciudadanía, Colombia's cédula de ciudadanía or de
  // extranjería, tarjeta de identidad… Colombian ones have no check digit, so the label is required.
  {
    type: "CEDULA",
    regex: rx(
      `(?:${START}(?:c[eé]dula(?:\\s+de\\s+(?:identidad|ciudadan[ií]a|extranjer[ií]a))?|c[eé]d\\.|C\\.\\s?C\\.?|C\\.\\s?E\\.|T\\.\\s?I\\.|NUIP|tarjeta\\s+de\\s+identidad)(?![\\p{L}])${FILLER})(\\d{1,3}(?:[.,'\\s]\\d{3}){1,3}|\\d{9}-\\d|\\d{6,11})${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  // A company's tax number, by its label: RUC (Ecuador, Peru, Paraguay), NIT (Colombia and others).
  {
    type: "RUC",
    regex: rx(`(?:${START}RUC(?![\\p{L}])\\s*[:#.]?\\s*(?:${NO}\\s*)?)(\\d{10,13})${E}`, "giu"),
    score: 0.9,
    group: 1,
  },
  {
    type: "NIT",
    regex: rx(
      `(?:${START}(?:NIT|N\\.\\s?I\\.\\s?T\\.?)(?![\\p{L}])\\s*[:#.]?\\s*(?:${NO}\\s*)?)(\\d{1,3}(?:[.,]\\d{3}){2,3}(?:[ ]?-[ ]?\\d)?|\\d{8,10}(?:[ ]?-[ ]?\\d)?)${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  // Bank accounts have no common format in the region: the label says what the number is.
  {
    type: "CUENTA",
    regex: rx(
      `(?:${START}(?:cuenta\\s+(?:corriente|de\\s+ahorros?|ahorros?|bancaria|monetaria|de\\s+n[oó]mina)|cta\\.?\\s*(?:cte\\.?|corriente|ahorros?|de\\s+ahorros?)|n[uú]mero\\s+de\\s+cuenta|${NO}\\s+de\\s+cuenta)(?![\\p{L}])(?:\\s+\\p{L}+){0,3}\\s*(?:${NO}\\s*)?:?\\s*)(\\d(?:[ -]?\\d){6,19})${E}`,
      "giu",
    ),
    score: 0.9,
    group: 1,
  },
  // Plates: Ecuador "PBA-1234", Colombia "ABC123" and "ABC12D" (motorbikes). Only next to "placa".
  {
    type: "MATRICULA",
    regex: rx(`${B}[A-Z]{3}[\\s-]?(?:\\d{3,4}|\\d{2}[A-Z])${E}`),
    score: 0.5,
    context: CTX_CAR,
    requireContext: true,
  },
  // Case numbers by their label: "Radicado: 2023-00123-00", "NUNC 110016000…", "Proceso No. 123".
  {
    type: "EXPEDIENTE",
    regex: rx(
      `(?:${START}(?:radicado(?:\\s+(?:interno|[uú]nico))?|radicaci[oó]n|rad\\.|NUNC|n[uú]mero\\s+de\\s+(?:proceso|causa|radicado)|(?:proceso|causa)(?:\\s+(?:judicial|penal|civil|laboral|ordinario|ejecutivo))?(?=\\s+${NO}))(?![\\p{L}])(?:\\s+${NO})?\\s*[:#]?\\s*)(\\d[\\d\\-/.]*(?: \\d[\\d\\-/.]*)*|[A-Z0-9][A-Z0-9\\-/.]*\\d[A-Z0-9\\-/.]*)(?=[\\s,;:)\\]]|\\.(?:\\s|$)|$)`,
      "giu",
    ),
    score: 0.8,
    group: 1,
  },
];

export const latam: RulePack = {
  id: "LATAM",
  patterns: PATTERNS,
  orgSuffixes: [
    "S\\.\\s?A\\.\\s?S\\.?(?:\\s?(?:B\\.\\s?I\\.\\s?C\\.?|BIC))?",
    "SAS(?:\\s?BIC)?",
    "Ltda\\.?",
    "C[ií]a\\.?\\s?Ltda\\.?",
    "Compa[ñn][ií]a\\s+(?:Limitada|An[oó]nima)",
    // "C.A." is also "Comunidad Autónoma" in Spain: "Hacienda de la C.A." is not a company.
    "(?<!\\b(?:de|del|la|las|los|y|e)[ \\t]+)C\\.\\s?A\\.?",
    "E\\.\\s?S\\.\\s?P\\.?",
    "S\\.\\s?C\\.\\s?A\\.?",
    "Sociedad\\s+por\\s+Acciones\\s+Simplificada",
  ],
  orgSuffixKeys: [
    "s\\s?a\\s?s",
    "ltda",
    "cia\\s?ltda",
    "compania (?:limitada|anonima)",
    "c\\s?a",
    "e\\s?s\\s?p",
    "s\\s?c\\s?a",
  ],
  orgKeywords: [
    "Comercializadora",
    "Importadora",
    "Exportadora",
    "Distribuidora",
    "Ferreter[ií]a",
    "Droguer[ií]a",
  ],
  titleAbbreviations: ["Abg", "Econ", "Eco", "Mgs", "Msc", "MSc", "Tlgo", "Biol", "Psic"],
  titleWords: [
    "accionante",
    "accionado",
    "accionada",
    "convocante",
    "convocado",
    "convocada",
    "peticionario",
    "peticionaria",
    "querellante",
    "querellado",
    "querellada",
    "apoderado",
    "apoderada",
    "economista",
    "contador",
    "contadora",
  ],
  personLabels: [
    "nombres y apellidos",
    "apellidos y nombres",
    "nombres completos",
    "accionante",
    "accionado",
    "accionada",
    "convocante",
    "convocado",
    "convocada",
    "peticionario",
    "peticionaria",
    "querellante",
    "querellado",
    "querellada",
    "compareciente",
    "mandante",
    "mandatario",
    "mandataria",
    "cedente",
    "cesionario",
    "codeudor",
    "codeudora",
    "poderdante",
    "otorgante",
    "causante",
    "afiliado",
    "afiliada",
    "cotizante",
    "tomador",
    "asegurado",
    "asegurada",
    "gerente",
    "gerente general",
  ],
};
