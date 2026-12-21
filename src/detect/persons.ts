// People, found without a language model: titles ("Sra."), form labels ("Arrendatario:"),
// greetings and signatures, chat exports, and capitalised words that start with a known given
// name or hold two known surnames. Later mentions in any form are found by the vault.

import {
  AMBIGUOUS_NAMES,
  GIVEN_NAMES,
  PARTICLES,
  SURE_SURNAMES,
  SURNAME_SET,
} from "../lexicon/names.ts";
import { PLACE_NAMES } from "../lexicon/places.ts";
import {
  COURT_OFFICES,
  GREETINGS,
  NOT_A_NAME,
  PERSON_LABELS,
  SIGN_OFFS,
  TITLE_ABBREVIATIONS,
  TITLE_WORDS,
} from "../lexicon/words.ts";
import { escapeRegExp, LETTER, LOWER, normalize, START, UPPER } from "../text.ts";
import type { Finding } from "./finding.ts";

const TOKEN = `(?:${UPPER}${LOWER}+(?:[-'’]${UPPER}${LOWER}+)?|${UPPER}{2,}(?:[-'’]${UPPER}{2,})?)`;
const JOIN =
  "(?:de(?:\\s+la|\\s+los|\\s+las)?|del|dels|da|das|dos|y|i|DE(?:\\s+LA|\\s+LOS|\\s+LAS)?|DEL|DELS|DA|DAS|DOS|Y|I)";
/** Catalan elisions, glued to the next word: "d'Alós", "de l'Alba", "l'Hospital". */
const ELIDED = "(?:(?:[dDlL]|de[ \\t]l|DE[ \\t]L)['’])";
/** A name: capitalised (or ALL CAPS) words, with "de", "del", "d'", "y"… between them. */
const NAME = `${TOKEN}(?:[ \\t]{1,2}(?:${JOIN}[ \\t]|${ELIDED})?${TOKEN}){0,5}`;

const alternation = (items: readonly string[]): string =>
  [...items]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join("|");

const TITLE = new RegExp(
  `${START}(?:(?:${alternation(TITLE_ABBREVIATIONS)})\\.|(?i:${alternation(TITLE_WORDS)}))\\s+(${NAME})`,
  "dgu",
);
const LABEL = new RegExp(
  `^[ \\t>*\\-•]*(?i:${alternation(PERSON_LABELS)}|D\\./D[ñn]a\\.?)\\.?[ \\t]*[:\\-–][ \\t]*(${NAME})[ \\t]*(?=$|[,;(<])`,
  "dgmu",
);
const GREETING = new RegExp(
  `${START}(?i:${alternation(GREETINGS)})[ \\t,]+(${NAME})(?=[ \\t]*[,:!\\n])`,
  "dgu",
);
const SIGNATURE = new RegExp(
  `^[ \\t]*(?i:${alternation(SIGN_OFFS)})[.,:!]*[ \\t]*\\n(?:[ \\t]*\\n)?[ \\t]*(${NAME})[ \\t]*$`,
  "dgmu",
);
const CHAT = new RegExp(
  `^\\[?(?:\\d{1,2}/\\d{1,2}/\\d{2,4},?\\s*)?\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:[ap]\\.?\\s?m\\.?)?\\]?\\s*(?:-\\s*)?(${UPPER}[\\p{L}.'’]*(?:[ \\t]+[\\p{L}.'’]+){0,3}):`,
  "dgmu",
);
/** "soy Abdelkader Benali", "me llamo Uxía", "le atiende Carla". */
const INTRO = new RegExp(
  `${START}(?i:me llamo|mi nombre es|soy|le habla|le atiende|al habla|ha llamado|llama)[ \\t]+(${NAME})`,
  "dgu",
);
/** Payslips and lists: "Trabajador: SANCHIS MOLLÀ, VICENT", "Paciente: Carballo Rial, Xoán". */
const INVERTED = new RegExp(
  `^[ \\t>*\\-•]*(?i:${alternation(PERSON_LABELS)})\\.?[ \\t]*[:\\-–][ \\t]*(${NAME},[ \\t]*${TOKEN}(?:[ \\t]+${TOKEN})?)[ \\t]*(?=$|[;(<]|[ \\t]{2})`,
  "dgmu",
);
const SEQUENCE = new RegExp(`${START}${NAME}(?![${LETTER}])`, "gu");
/** "Santa María del Mar", "San José": a saint, a church or a street, not a person. */
const SAINT = /(?:San|Santa|Santo|Virgen|Nuestra Señora|Sant|Santi|SAN|SANTA)\s+$/u;
const ORG_START =
  /^(?:Monte|Sierra|Pico|Puerto|Cabo|Valle|R[ií]o|Lago|Playa|Isla|Puente|Torre|Castillo|Palacio|Museo|Catedral|Parque|Estaci[oó]n|Mercado|Teatro|Plaza|Calle|Barrio|Banco|Grupo|Fundaci[oó]n|Asociaci[oó]n|Compañ[ií]a|Empresa|Hospital|Cl[ií]nica|Juzgado|Tribunal|Ministerio|Ayuntamiento|Universidad|Colegio|Instituto|Servicio|Direcci[oó]n|Departamento|Consejer[ií]a)\b/iu;

const key = (word: string): string => normalize(word);
const isGiven = (word: string): boolean => GIVEN_NAMES.has(key(word));
const isSurname = (word: string): boolean => SURNAME_SET.has(key(word));
const isParticle = (word: string): boolean => PARTICLES.has(key(word));
const isNoise = (word: string): boolean => NOT_A_NAME.has(key(word));
const isOffice = (word: string): boolean => COURT_OFFICES.has(key(word));
const isPlace = (name: string): boolean => PLACE_NAMES.has(normalize(name).replace(/\s+/gu, " "));
/** "Rosario y Salta": towns joined by "y" are a list of places, not a couple of people. */
const isPlaceList = (name: string): boolean => {
  const parts = name.split(/[ \t]+(?:y|e|i)[ \t]+/u);
  return parts.length > 1 && parts.every(isPlace);
};
/** Two surnames in a row, at least one of them hardly ever a common word ("Plaza Mayor" is not). */
const surnamePair = (a: string, b: string): boolean =>
  isSurname(a) && isSurname(b) && (SURE_SURNAMES.has(key(a)) || SURE_SURNAMES.has(key(b)));

function person(start: number, text: string, score: number, source: string): Finding {
  return { start, end: start + text.length, type: "PERSONA", text, score, source };
}

/** Drops trailing joining words and words that are never names ("Juan Pérez Madrid" → "Juan Pérez"). */
function trimName(name: string): string {
  const words = name.split(/[ \t]+/u);
  while (words.length > 0) {
    const last = words[words.length - 1] ?? "";
    if (!isParticle(last) && !isNoise(last)) break;
    words.pop();
  }
  return words.join(" ");
}

/**
 * In ALL CAPS text every word looks like a name ("NOTARIO DEL ILUSTRE COLEGIO"): there, a name
 * needs at least one known given name or surname.
 */
function plausible(name: string): boolean {
  if (/\p{Ll}/u.test(name)) return true;
  return name.split(/[\s,]+/u).some((w) => isGiven(w) || isSurname(w));
}

function acceptable(name: string): boolean {
  if (!name || ORG_START.test(name) || isPlace(name)) return false;
  const first = name.split(/[ \t,]+/u)[0] ?? "";
  return !isNoise(first) && !isOffice(first) && plausible(name);
}

function fromGroup(re: RegExp, text: string, score: number, source: string): Finding[] {
  const out: Finding[] = [];
  for (const m of text.matchAll(re)) {
    const at = m.indices?.[1];
    if (!at || !m[1]) continue;
    const lead = /^(?:(?:de|del|la|las|los|y|i)[ \t]+)+/iu.exec(m[1])?.[0].length ?? 0;
    const name = trimName(m[1].slice(lead));
    if (!acceptable(name)) continue;
    out.push(person(at[0] + lead, name, score, source));
  }
  return out;
}

/** "Palacio de la Magdalena", "Hospital de la Paz": the name of a place, not of a person. */
function inPlaceName(text: string, start: number): boolean {
  return /\p{Lu}\p{L}+[ \t]+(?:de[ \t]+la|de[ \t]+los|de[ \t]+las|del|de)[ \t]+$/u.test(
    text.slice(Math.max(0, start - 30), start),
  );
}

/** Where a name starts in a run of capitalised words: at a given name, or at two surnames in a row. */
function nameStart(
  words: RegExpExecArray[] | RegExpMatchArray[],
): { from: number; given: boolean } | null {
  const given = words.findIndex((w) => isGiven(w[0]) && !isNoise(w[0]));
  if (given >= 0) return { from: given, given: true };
  const surnames = words.findIndex((w, i) => surnamePair(w[0], words[i + 1]?.[0] ?? ""));
  return surnames >= 0 ? { from: surnames, given: false } : null;
}

/** The name in one run of capitalised words, if any. */
function nameIn(m: RegExpMatchArray, text: string): Finding | null {
  const words = [...m[0].matchAll(/\S+/gu)];
  const found = nameStart(words);
  const startWord = found ? words[found.from] : undefined;
  if (!found || !startWord) return null;
  const start = (m.index ?? 0) + (startWord.index ?? 0);
  if (SAINT.test(text.slice(Math.max(0, start - 14), start))) return null;
  const parts = m[0].slice(startWord.index ?? 0).split(/[ \t]+/u);
  const cut = parts.findIndex((w) => isNoise(w));
  const name = trimName((cut > 0 ? parts.slice(0, cut) : parts).join(" "));
  if (isPlace(name) || isPlaceList(name) || ORG_START.test(name)) return null;
  const real = name.split(/[ \t]+/u).filter((w) => w && !isParticle(w));
  if (real.length >= 2) return person(start, name, found.given ? 0.8 : 0.7, "regla:nombre");
  if (
    real.length === 1 &&
    found.given &&
    !AMBIGUOUS_NAMES.has(key(name)) &&
    !inPlaceName(text, start)
  ) {
    return person(start, name, 0.65, "regla:nombre_suelto");
  }
  return null;
}

/** "Juan Carlos Pérez", "PEDRO SALAZAR", "García López", "Marta" (in the middle of a sentence). */
function fromSequences(text: string): Finding[] {
  return [...text.matchAll(SEQUENCE)]
    .map((m) => nameIn(m, text))
    .filter((f): f is Finding => f !== null);
}

const TITLE_KEYS = new Set([...TITLE_ABBREVIATIONS, ...TITLE_WORDS].map((t) => key(t)));
const isTitle = (word: string): boolean => TITLE_KEYS.has(key(word).replace(/\.$/u, ""));

/** Whether a joiner at word `i` starts a second person: a given name, or a title before one. */
function startsPerson(words: RegExpMatchArray[], i: number): boolean {
  const next = words[i + 1]?.[0] ?? "";
  if (i < 2 || !/^[yei]$/iu.test(words[i]?.[0] ?? "")) return false;
  if (isTitle(next)) return true;
  // "Santiago" is also a surname: "Gómez y Santiago" is one name, "Pérez y María López" is two.
  return isGiven(next) && (!isSurname(next) || isSurname(words[i + 2]?.[0] ?? ""));
}

/**
 * "Juan Pérez y María López" is two people, not one: a name is cut where "y", "e" or "i" is followed
 * by a given name (or a title), once a full name has come before. "Ortega y Gasset" stays whole.
 */
function splitJoined(f: Finding): Finding[] {
  const words = [...f.text.matchAll(/\S+/gu)];
  const at = words.findIndex((_, i) => startsPerson(words, i));
  const joiner = words[at];
  const next = words[at + 1];
  if (!joiner || !next) return [f];
  // A title ("Dña.") is not part of the name that follows it.
  const first = isTitle(next[0]) ? words[at + 2] : next;
  const headText = f.text.slice(0, joiner.index).trimEnd();
  const head: Finding = { ...f, end: f.start + headText.length, text: headText };
  if (!first) return [head];
  const tail: Finding = {
    ...f,
    start: f.start + (first.index ?? 0),
    text: f.text.slice(first.index),
  };
  return [head, ...splitJoined(tail)];
}

export function detectPersons(text: string): Finding[] {
  return [
    ...fromGroup(TITLE, text, 0.85, "regla:tratamiento"),
    ...fromGroup(LABEL, text, 0.85, "regla:etiqueta"),
    ...fromGroup(GREETING, text, 0.8, "regla:saludo"),
    ...fromGroup(SIGNATURE, text, 0.8, "regla:firma"),
    ...fromGroup(CHAT, text, 0.85, "regla:chat"),
    ...fromGroup(INVERTED, text, 0.85, "regla:etiqueta"),
    ...fromGroup(INTRO, text, 0.75, "regla:presentacion"),
    ...fromSequences(text),
  ].flatMap(splitJoined);
}
