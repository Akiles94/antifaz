// A rule pack: everything antifaz knows about one country (or about the Spanish of a whole region),
// kept in one file. Adding a country means writing a pack and listing it in index.ts.

import type { Pattern } from "../detect/pattern.ts";

/** A rule that reports each match as a postal address. */
export interface AddressRule {
  regex: RegExp;
  score: number;
  source: string;
}

export interface RulePack {
  /** ISO 3166 code ("EC", "CO"), or "LATAM" for rules shared by several countries. */
  id: string;
  /** Identifiers, phones, plates, accounts, case numbers. */
  patterns?: readonly Pattern[];
  addresses?: readonly AddressRule[];
  /** RegExp sources of legal forms that end a company name: "S\\.\\s?A\\.\\s?S\\.?". */
  orgSuffixes?: readonly string[];
  /** The same legal forms in normalised form ("sas", "cia ltda"), to link "Acme" with "Acme S.A.S.". */
  orgSuffixKeys?: readonly string[];
  /** Words that start a company name without a legal form: "Distribuidora Andina". */
  orgKeywords?: readonly string[];
  /** Abbreviated titles, written with their dot: "Abg.", "Econ.". */
  titleAbbreviations?: readonly string[];
  /** Words that come before a name: "accionante", "economista". */
  titleWords?: readonly string[];
  /** Form labels followed by a name: "Apellidos y nombres: …". */
  personLabels?: readonly string[];
  /** Public bodies that give context and are kept ("servicio de rentas internas"). */
  publicBodies?: readonly string[];
  /** Whitespace-separated, lower case, no accents: given names, surnames, and given names that are also words. */
  given?: string;
  surnames?: string;
  ambiguous?: string;
  /** Comma-separated towns, provinces and regions that must not be taken for a person. */
  places?: string;
}
