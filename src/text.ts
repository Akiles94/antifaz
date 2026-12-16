// Text helpers shared by every module: accent-insensitive normalisation and safe word borders.
// JavaScript's \b only knows ASCII letters, so "María" would break it: these borders know Unicode.

/** Letters (any script), digits and underscore. */
const WORD = "\\p{L}\\p{N}_";
/** Nothing word-like right before. */
export const START = `(?<![${WORD}])`;
/** Nothing word-like right after. */
export const END = `(?![${WORD}])`;
export const UPPER = "\\p{Lu}";
export const LOWER = "\\p{Ll}";
export const LETTER = "\\p{L}";

/** Removes accents and diaeresis ("Muñoz" → "Munoz", "Pérez" → "Perez"). */
export function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/\p{Mn}/gu, "");
}

/** Lower case, no accents, single spaces: the form used to compare names and terms. */
export function normalize(s: string): string {
  return stripAccents(s).toLowerCase().split(/\s+/u).filter(Boolean).join(" ");
}

export function onlyDigits(s: string): string {
  return s.replace(/\D/gu, "");
}

/** Escapes a string for use inside a RegExp. */
export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/gu, "\\$&");
}
