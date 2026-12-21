// Every rule pack, and the lists the detectors read from them. To support a new country: write its
// pack (see ecuador.ts) and add it here.

import type { Pattern } from "../detect/pattern.ts";
import { argentina } from "./argentina.ts";
import { colombia } from "./colombia.ts";
import { ecuador } from "./ecuador.ts";
import { latam } from "./latam.ts";
import { mexico } from "./mexico.ts";
import type { AddressRule, RulePack } from "./pack.ts";

/** The shared Latin American rules first, then each country. */
export const PACKS: readonly RulePack[] = [latam, ecuador, colombia, mexico, argentina];

const all = <T>(pick: (pack: RulePack) => readonly T[] | undefined): T[] =>
  PACKS.flatMap((pack) => [...(pick(pack) ?? [])]);

const words = (pick: (pack: RulePack) => string | undefined): string =>
  PACKS.map((pack) => pick(pack) ?? "").join(" ");

export const PACK_PATTERNS: readonly Pattern[] = all((p) => p.patterns);
export const PACK_ADDRESSES: readonly AddressRule[] = all((p) => p.addresses);
export const PACK_ORG_SUFFIXES: readonly string[] = [...new Set(all((p) => p.orgSuffixes))];
export const PACK_ORG_SUFFIX_KEYS: readonly string[] = [...new Set(all((p) => p.orgSuffixKeys))];
export const PACK_ORG_KEYWORDS: readonly string[] = all((p) => p.orgKeywords);
export const PACK_TITLE_ABBREVIATIONS: readonly string[] = all((p) => p.titleAbbreviations);
export const PACK_TITLE_WORDS: readonly string[] = all((p) => p.titleWords);
export const PACK_PERSON_LABELS: readonly string[] = all((p) => p.personLabels);
export const PACK_PUBLIC_BODIES: readonly string[] = all((p) => p.publicBodies);
export const PACK_GIVEN: string = words((p) => p.given);
export const PACK_SURNAMES: string = words((p) => p.surnames);
export const PACK_AMBIGUOUS: string = words((p) => p.ambiguous);
export const PACK_PLACES: string = PACKS.map((p) => p.places ?? "").join(",");
