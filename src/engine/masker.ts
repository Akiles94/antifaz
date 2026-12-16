// The masking engine: runs every detector, keeps the best findings, links them to the vault and
// searches the whole text again for every value the vault already knows.

import { ENTITY_TYPES, type Finding } from "../detect/finding.ts";
import { detectPatterns } from "../detect/patterns.ts";
import { detectPersons } from "../detect/persons.ts";
import { detectAddresses, detectOrganizations } from "../detect/places.ts";
import { PUBLIC_BODIES } from "../lexicon/words.ts";
import { normalize, stripAccents } from "../text.ts";
import { isCodeType, nameTokens } from "../vault/keys.ts";
import { applyReplacements, type Entity, type Vault } from "../vault/vault.ts";
import { typeFromHeader } from "./headers.ts";
import { resolveOverlaps } from "./resolve.ts";

export interface MaskOptions {
  /** Types to mask. Defaults to every built-in type. */
  types?: readonly string[];
  /** Type → terms always masked (client names, project code names…). */
  always?: Readonly<Record<string, readonly string[]>>;
  /** Terms never masked. */
  never?: readonly string[];
  /** Keep ministries, courts, banks, laws… (they give context and are not personal data). */
  keepPublicBodies?: boolean;
  /** Minimum confidence, 0–1. */
  threshold?: number;
}

const PUBLIC = PUBLIC_BODIES.map(normalize);
const MARKER = /\[[A-Z][A-Z_]*_\d+\]/gu;

export type Replacement = [start: number, end: number, marker: string];

const VOWELS: Record<string, string> = {
  a: "aáàâä",
  e: "eéèêë",
  i: "iíìîï",
  o: "oóòôö",
  u: "uúùûü",
  n: "nñ",
  c: "cç",
};
const EMPTY_CELLS = new Set([
  "n/a",
  "na",
  "-",
  "--",
  "ninguno",
  "ninguna",
  "no aplica",
  "si",
  "no",
  "s/n",
  "sin datos",
  "null",
  "x",
  "0",
]);

/** A RegExp source that finds `term` whatever its case, accents, spaces or separators. */
export function flexiblePattern(term: string, code: boolean): string {
  if (code) {
    const chars = [...term].filter((c) => /[\p{L}\p{N}]/u.test(c));
    return `\\+?\\(?${chars.map((c) => c.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")).join("[\\s.\\-()/]{0,2}")}`;
  }
  let out = "";
  for (const c of stripAccents(term).toLowerCase()) {
    if (/\s/u.test(c)) {
      if (!out.endsWith("\\s+")) out += "\\s+";
    } else if (VOWELS[c]) {
      out += `[${VOWELS[c]}]`;
    } else {
      out += c.replace(/[.*+?^${}()|[\]\\/]/gu, "\\$&");
    }
  }
  return out;
}

interface Term {
  term: string;
  type: string;
  score: number;
  source: string;
  entity?: Entity;
}

/** Every occurrence of the given terms, longest first, in big batched RegExps. */
function findTerms(text: string, terms: readonly Term[]): Finding[] {
  const out: Finding[] = [];
  const sorted = [...terms].sort((a, b) => b.term.length - a.term.length);
  for (let i = 0; i < sorted.length; i += 300) {
    const batch = sorted.slice(i, i + 300);
    const alts = batch.map((t, j) => `(?<t${j}>${flexiblePattern(t.term, isCodeType(t.type))})`);
    const re = new RegExp(`(?<![\\p{L}\\p{N}_@])(?:${alts.join("|")})(?![\\p{L}\\p{N}_@])`, "giu");
    for (const m of text.matchAll(re)) {
      const group = Object.entries(m.groups ?? {}).find(([, v]) => v !== undefined)?.[0];
      const t = batch[Number(group?.slice(1))];
      if (!t) continue;
      const f: Finding = {
        start: m.index ?? 0,
        end: (m.index ?? 0) + m[0].length,
        type: t.type,
        text: m[0],
        score: t.score,
        source: t.source,
      };
      if (t.entity) f.entityId = t.entity.id;
      out.push(f);
    }
  }
  return out;
}

export class Masker {
  readonly vault: Vault;
  private readonly types: Set<string>;
  private readonly options: MaskOptions;

  constructor(vault: Vault, options: MaskOptions = {}) {
    this.vault = vault;
    this.options = { keepPublicBodies: true, threshold: 0.5, ...options };
    this.types = new Set(options.types ?? ENTITY_TYPES);
  }

  private neverSet(): Set<string> {
    return new Set([...(this.options.never ?? []), ...this.vault.never].map(normalize));
  }

  private alwaysTerms(): Term[] {
    const out: Term[] = [];
    for (const source of [this.options.always ?? {}, this.vault.always]) {
      for (const [type, terms] of Object.entries(source)) {
        for (const term of terms)
          if (term.trim())
            out.push({ term, type: type.toUpperCase(), score: 1, source: "siempre" });
      }
    }
    return out;
  }

  private isPublicBody(f: Finding): boolean {
    if (
      !this.options.keepPublicBodies ||
      f.source === "siempre" ||
      f.source === "patron:org_sufijo"
    )
      return false;
    if (f.type !== "ORGANIZACION" && f.type !== "PERSONA") return false;
    const n = normalize(f.text)
      .replace(/^(?:el|la|los|las|del|de)\s+/u, "")
      .replace(/[.,;:]+$/u, "");
    return PUBLIC.some((p) => n === p || n.startsWith(`${p} `));
  }

  private keep(f: Finding, never: Set<string>): boolean {
    if (f.source !== "siempre" && !this.types.has(f.type)) return false;
    if (f.score < (this.options.threshold ?? 0.5)) return false;
    return !never.has(normalize(f.text)) && !this.isPublicBody(f);
  }

  /** Every candidate in the text, before overlaps are resolved. */
  detect(text: string): Finding[] {
    const never = this.neverSet();
    const all = [
      ...detectPatterns(text),
      ...detectAddresses(text),
      ...detectOrganizations(text),
      ...detectPersons(text),
      ...findTerms(text, this.alwaysTerms()),
    ];
    // Markers already in the text ("[IBAN_1]") are never masked again.
    const markers = [...text.matchAll(MARKER)].map((m) => [m.index, m.index + m[0].length]);
    return all.filter(
      (f) => this.keep(f, never) && !markers.some(([a = 0, b = 0]) => f.start < b && a < f.end),
    );
  }

  private entityOf(f: Finding, document: string): Entity {
    if (f.entityId !== undefined) {
      const e = this.vault.entities[f.entityId] as Entity;
      this.vault.addVariant(e, f.text);
      return e;
    }
    return this.vault.register(f.type, f.text, document, f.source);
  }

  /** The final findings of a text, each linked to its vault entity. */
  analyze(text: string, document = "(texto)"): Array<Finding & { entity: Entity }> {
    if (!text.trim()) return [];
    const first = resolveOverlaps(this.detect(text));
    // Longer names first, so "López" links to "María López Torres" registered just before.
    const order = [...first].sort(
      (a, b) =>
        Number(a.type !== "PERSONA") - Number(b.type !== "PERSONA") ||
        nameTokens(b.text).length - nameTokens(a.text).length,
    );
    for (const f of order) f.entityId = this.entityOf(f, document).id;
    // Second pass: every value the vault knows, from this or earlier documents, wherever it appears.
    const never = this.neverSet();
    const known = this.vault
      .searchable(document)
      .filter(
        ({ term, entity }) =>
          (this.types.has(entity.type) || entity.sources.includes("siempre")) &&
          !never.has(normalize(term)),
      )
      .map(
        ({ term, entity }): Term => ({
          term,
          type: entity.type,
          score: 0.95,
          source: "boveda",
          entity,
        }),
      );
    const final = resolveOverlaps([...first, ...findTerms(text, known)]);
    return final.map((f) => {
      const entity = this.entityOf(f, document);
      this.vault.count(entity, document);
      return { ...f, entity };
    });
  }

  mask(
    text: string,
    document = "(texto)",
  ): { text: string; findings: Array<Finding & { entity: Entity }> } {
    const findings = this.analyze(text, document);
    return {
      text: applyReplacements(
        text,
        findings.map((f) => [f.start, f.end, f.entity.marker]),
      ),
      findings,
    };
  }

  /**
   * Replacements for one piece of a file. With `header` (a table cell), the column name types the
   * whole cell: under "Nombre", "Torres" is a person even though nothing else would say so.
   */
  replacements(text: string, document: string, header?: string): Replacement[] {
    const findings = this.analyze(text, document);
    const type = typeFromHeader(header);
    const value = text.trim();
    const never = this.neverSet();
    if (
      type &&
      this.types.has(type) &&
      value &&
      !EMPTY_CELLS.has(normalize(value)) &&
      !never.has(normalize(value))
    ) {
      const covered = findings.reduce((n, f) => n + f.end - f.start, 0);
      if (covered < 0.6 * value.length && (type !== "PERSONA" || /\p{L}{2}/u.test(value))) {
        const start = text.indexOf(value);
        const e = this.vault.register(type, value, document, "columna");
        this.vault.count(e, document);
        return [[start, start + value.length, e.marker]];
      }
    }
    return findings.map((f) => [f.start, f.end, f.entity.marker]);
  }
}
