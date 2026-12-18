// Finding the markers of a text again, as an AI leaves them. A model that has been given
// "[PERSONA_1]" may write "PERSONA_1", "persona_1", "\[PERSONA_1\]" (Markdown), "[PERSONA 1]"…
// What is safe to accept depends on the kind of file:
//
//   prose   .txt .md .docx .csv…   any of the above
//   markup  .html .xml .svg        as prose; the real value is escaped (& < >)
//   code    .py .ts .json .yaml…   only "[PERSONA_1]" and "PERSONA_1", upper case: "persona_1" is a
//                                  variable there, and the real value is escaped inside strings
//   sql     .sql                   as code; quotes inside strings are doubled
//   name    file names             "informe_PERSONA_1.docx", "informe-persona-1.docx"

import { escapeRegExp } from "../text.ts";

export type Mode = "prose" | "markup" | "code" | "sql" | "name";

export interface Marker {
  start: number;
  end: number;
  /** The marker the match stands for, normalised: "[PERSONA_1]". */
  marker: string;
}

const cache = new Map<string, RegExp>();

/** Inside brackets a type may be written with spaces, dashes or Markdown-escaped underscores. */
const looseType = (type: string): string =>
  type.split("_").map(escapeRegExp).join(String.raw`\\?[_ \-]`);

function pattern(types: readonly string[], mode: Mode): RegExp {
  const key = `${mode}|${types.join(",")}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const sorted = [...types].sort((a, b) => b.length - a.length);
  const exact = sorted.map(escapeRegExp).join("|");
  let source: string;
  let flags = "gu";
  if (mode === "code" || mode === "sql") {
    source = String.raw`\[(${exact})_(\d+)\]|(?<![\p{L}\p{N}_\[])(${exact})_(\d+)(?![\p{L}\p{N}_\]])`;
  } else if (mode === "name") {
    source = String.raw`(?<![\p{L}\p{N}])()(${exact})[_\-](\d+)(?![\p{L}\p{N}])`;
    flags = "giu";
  } else {
    const loose = sorted.map(looseType).join("|");
    source =
      String.raw`\\?\[\s*(${loose})[\s_\-]*(\d+)\s*\\?\]` +
      String.raw`|(?<![\p{L}\p{N}_\[])(${exact.replaceAll("_", String.raw`\\?_`)})\\?_(\d+)(?![\p{L}\p{N}_\]])`;
    flags = "giu";
  }
  const re = new RegExp(source, flags);
  cache.set(key, re);
  return re;
}

/** Every marker of the given types in `text`, whatever its spelling in this kind of file. */
export function findMarkers(text: string, types: readonly string[], mode: Mode): Marker[] {
  if (types.length === 0) return [];
  const out: Marker[] = [];
  for (const m of text.matchAll(pattern(types, mode))) {
    // Groups: [bracketed type, number] | [bare type, number]; "name" has its own layout.
    const [type, number] =
      mode === "name" ? [m[2], m[3]] : [m[1] ?? m[3], m[2] ?? m[4]].map((g) => g ?? "");
    const clean = (type ?? "")
      .replace(/\\/gu, "")
      .replace(/[\s-]+/gu, "_")
      .toUpperCase();
    const start = m.index ?? 0;
    out.push({ start, end: start + m[0].length, marker: `[${clean}_${number}]` });
  }
  return out;
}

/** The quote character that is open at `position` on its line, if any: "…'" in code, "…\"". */
function openQuote(text: string, position: number, escapes: boolean): string {
  const lineStart = text.lastIndexOf("\n", position - 1) + 1;
  let quote = "";
  for (let i = lineStart; i < position; i++) {
    const c = text[i] ?? "";
    if (quote) {
      if (escapes && c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'" || c === "`") {
      quote = c;
    }
  }
  return quote;
}

/** The real value, made safe for where its marker was: inside a string literal, or in markup. */
export function escapeFor(mode: Mode, value: string, text: string, start: number): string {
  if (mode === "markup") {
    return value.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
  }
  if (mode === "name") return value.replace(/[\\/:*?"<>|]+/gu, "-");
  if (mode !== "code" && mode !== "sql") return value;
  const quote = openQuote(text, start, mode === "code");
  if (!quote) return value;
  if (mode === "sql") return value.replaceAll(quote, quote + quote);
  return value.replace(/\\/gu, "\\\\").replaceAll(quote, `\\${quote}`);
}
