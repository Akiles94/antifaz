// JSON, JSON Lines and notebooks (.ipynb): only the strings (keys included: {"Ioana Popescu": …} is
// common) are masked or restored, after decoding them. On the raw text "\nIoana" reads as the word "nIoana" and the name is missed; and
// a restored value with a quote in it would break the file unless it is encoded again.

import { applyReplacements } from "../vault/vault.ts";
import type { Replace } from "./office.ts";

const STRING = /"(?:[^"\\]|\\.)*"/gu;
/** Base64 images in notebooks and other long strings without a single space are left alone. */
const BLOB = 200;

export function processJson(text: string, replace: Replace): string {
  return text.replace(STRING, (token) => {
    let value: string;
    try {
      value = JSON.parse(token) as string;
    } catch {
      return token;
    }
    if (value.length > BLOB && !/\s/u.test(value)) return token;
    const reps = replace(value);
    return reps.length > 0 ? JSON.stringify(applyReplacements(value, reps)) : token;
  });
}
