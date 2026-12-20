// What Mexico and Argentina share when they write a street: "Insurgentes Sur 1234", "calle 5 de Mayo
// No. 45B", "calle 7 N° 1234". RegExp sources to be put together by each country's address rules.

/** Titles and saints, written short: "Gral.", "Dr.", "Sta.". */
const TITLE = "(?:Gral|Dr|Dra|Lic|Ing|Prof|Cnel|Cap|Sta|Sto|Mtro|Gob|Pdte|Fco|Prol|Calz|Cda)\\.";
/** A capitalised word of a name, or an abbreviation that has its dot: "Gral.", "J.". */
const CAP = `(?:${TITLE}|\\p{Lu}\\.|\\p{Lu}[\\p{L}\\p{N}'’\\-]*)`;
const CONNECTOR = "(?:de|del|la|las|los|el)";
const LEAD = `(?:(?:\\d{1,2}|${CONNECTOR}|${TITLE})[ \\t]+){0,3}`;

/**
 * A name: some leading numbers, connectors or titles ("5 de", "16 de", "de los", "Dr."), one real capitalised word and
 * more of them ("Insurgentes Sur", "Manuel Ávila Camacho"). A number or a "y" in the middle ends it.
 */
export const SHORT_NAME = `${LEAD}\\p{Lu}[\\p{L}\\p{N}'’\\-]+(?:[ \\t]+(?:${CAP}|${CONNECTOR})){0,3}`;
export const NAME = `${LEAD}\\p{Lu}[\\p{L}\\p{N}'’\\-]+(?:[ \\t]+(?:${CAP}|${CONNECTOR}|y[ \\t]+${CAP})){0,6}`;
/** "Calle 60 No. 500", "Eje 5 Norte #123": a street named by its number. */
export const NUMBERED = "\\d{1,3}(?:[ \\t]+(?:Norte|Sur|Oriente|Poniente|Bis|[A-Z](?![\\p{L}])))*";
const MARK = "(?:#|(?:No|NO|N[º°])\\.?|n[º°]\\.?|(?i:n[uú]m\\.?|nro\\.?))[ \\t]*";
const BEFORE = "(?:,[ \\t]*|[ \\t]+)";
/** "45", "45B", "45 B", "12-B", "3-4": the number of the building, with its letter. */
const NUMBER =
  "\\d{1,5}(?:[A-Za-z]|[ \\t][A-Z](?![\\p{L}\\p{N}.]))?(?:[ \\t]*[-–/][ \\t]*(?:\\d{1,5}[A-Za-z]?|[A-Z](?![\\p{L}])))?";
/** "1234", "No. 45", "#45-B", "s/n". */
export const HOUSE = `(?:${BEFORE}(?:${MARK})?${NUMBER}|${BEFORE}s/n)`;
/** "calle 5 de 6" is no address: with no name, the number of the building needs its mark. */
export const STREET = `(?:${NAME}${HOUSE}|${NUMBERED}${BEFORE}${MARK}${NUMBER})`;
/** "12", "4B", "B": a unit, a floor, a lot. */
export const UNIT_VALUE = "(?:\\d{1,5}[A-Za-z]?|[A-Z](?![\\p{L}]))";
