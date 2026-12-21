// Postal addresses and organisations, Spanish style.

import { PACK_ADDRESSES, PACK_ORG_KEYWORDS, PACK_ORG_SUFFIXES } from "../countries/index.ts";
import { PLACE_NAMES } from "../lexicon/places.ts";
import { END, LETTER, normalize, START, UPPER } from "../text.ts";
import type { Finding } from "./finding.ts";

const VIA =
  "(?:Gran V[ií]a|C/|(?<![aAdD]\\.[ \\t]?)C\\.|Calle|Cl\\.|Avda\\.?|Av\\.|Avenida|Avinguda|Etorbidea|P[ºo]\\.|P\\.º|Paseo|Passeig|Pg\\.|Pza\\.?|Plaza|Pl\\.|Plaça|Ctra\\.?|Carretera|Camino|Cno\\.|Ronda|Rda\\.|Traves[ií]a|Trav\\.|Glorieta|Gta\\.|Rambla|Bulevar|Urb\\.|Urbanizaci[oó]n|Pol[ií]gono|Pol\\.\\s?Ind\\.|Barrio|Bº|Callej[oó]n|Cuesta|Pasaje|Pje\\.|Carrer|R[uú]a|Kalea|Lugar|Lg\\.|Partida|Plazuela|Costanilla|Carrera)";
const NAME_TOKEN = `(?:[${UPPER}0-9][\\p{L}\\p{N}'’.\\-]*|de|del|la|las|los|el|y|i|d'|l'|dels|da|do)`;
const NUMBER =
  "(?:,?\\s*(?:parcela|nave|km\\.?|kil[oó]metro)\\s*\\d+(?:[.,]\\d+)?|,?\\s*(?:n[º°o]\\.?|núm\\.?|num\\.?|#)?\\s*\\d+(?![º°ª\\d])(?:\\s?(?![yeou](?![\\p{L}]))[A-Za-z](?![\\p{L}]))?(?:\\s?(?:-|y|al)\\s?\\d+)?|,?\\s*s/n)";
const EXTRA =
  "(?:,?\\s*(?:\\d{1,2}\\s?\\.?[º°ª](?:\\s?[A-Z](?![\\p{L}]))?|(?:piso|planta|puerta|pta\\.|escalera|esc\\.|portal|bloque|blq\\.|local|bajo|entresuelo|entlo\\.|[aá]tico|izda\\.?|izq\\.?|izquierda|dcha\\.?|derecha|ctro\\.?|centro|esq\\.?|esquerra|esquerda|dta\\.?|dreta|dereita|baixos?|[aà]tic)(?:\\s?[\\p{L}\\p{N}º°ª]{1,3}(?![\\p{L}]))?))";
const POSTAL =
  "(?:,?\\s*(?:C\\.?P\\.?\\s*)?(?:0[1-9]|[1-4]\\d|5[0-2])\\d{3}(?=\\s+\\p{Lu}|\\s*[,.\\n]|$))";

const ADDRESS = new RegExp(
  `${START}(?i:${VIA})\\s+(?![yie][ \\t])(?:${NAME_TOKEN}(?:[ \\t]+${NAME_TOKEN}){0,8}?)?${NUMBER}(?i:${EXTRA})*${POSTAL}?`,
  "gmu",
);
/** "15702 Santiago de Compostela", "46988 Paterna (Valencia)": a postal code before its town. */
const POSTAL_TOWN = new RegExp(
  `(?<![\\p{L}\\p{N}.,])((?:0[1-9]|[1-4]\\d|5[0-2])\\d{3})[ \\t]+(${UPPER}[\\p{L}'’-]+(?:[ \\t]+(?:(?:de|del|la|el|les|d['’])[ \\t]*)?${UPPER}[\\p{L}'’-]+){0,3})([ \\t]*\\()?`,
  "dgu",
);
const POSTAL_LABEL = /(?<![\p{L}\p{N}])(?:C\.?P\.?|c[oó]digo postal)\s*[:#]?\s*(\d{5,6})(?!\d)/dgiu;

/** Whether the words start with a known town or province ("Santiago de Compostela", "Madrid"). */
function isTown(words: string): boolean {
  const parts = normalize(words).split(/\s+/u);
  return parts.some((_, i) => PLACE_NAMES.has(parts.slice(0, i + 1).join(" ")));
}

/**
 * Streets named by a number, as in Bogotá or Medellín: "Calle 72", "la Carrera 7 Sur y la Avenida 68".
 * With no house number ("# 10-34") that is a street, not someone's address.
 */
const ONLY_STREETS =
  /^(?:(?:Calle|Cl|Carrera|Cra|Kra|Avenida|Av(?:da?)?|Diagonal|Transversal|Autopista|sur|norte|este|oeste|y|con|la|el|los|las|de|\d{1,3}[A-Za-z]?)(?![\p{L}\p{N}])\.?\s*)+$/iu;

function address(start: number, raw: string, score: number, source: string): Finding {
  const value = raw.replace(/[\s,.]+$/u, "");
  return { start, end: start + value.length, type: "DIRECCION", text: value, score, source };
}

/** A postal code in the first group of a match, as an address finding. */
function postalCode(m: RegExpMatchArray, score: number): Finding | null {
  const at = m.indices?.[1];
  if (!at || !m[1]) return null;
  const source = "patron:codigo_postal";
  return { start: at[0], end: at[1], type: "DIRECCION", text: m[1], score, source };
}

/** Streets with their number: the rules of every country pack, then the Spanish ones. */
function streets(text: string): Finding[] {
  const out: Finding[] = [];
  for (const rule of PACK_ADDRESSES) {
    for (const m of text.matchAll(rule.regex)) {
      out.push(address(m.index ?? 0, m[0], rule.score, rule.source));
    }
  }
  for (const m of text.matchAll(ADDRESS)) {
    const found = address(m.index ?? 0, m[0], 0.85, "patron:direccion");
    if (!ONLY_STREETS.test(found.text)) out.push(found);
  }
  return out;
}

/** Postal codes, before a known town or after their label ("C.P.", "código postal"). */
function postalCodes(text: string): Finding[] {
  const towns = [...text.matchAll(POSTAL_TOWN)]
    .filter((m) => m[3] || isTown(m[2] ?? ""))
    .map((m) => postalCode(m, 0.75));
  const labelled = [...text.matchAll(POSTAL_LABEL)].map((m) => postalCode(m, 0.8));
  return [...towns, ...labelled].filter((f): f is Finding => f !== null);
}

export function detectAddresses(text: string): Finding[] {
  return [...streets(text), ...postalCodes(text)];
}

// ---------------------------------------------------------------------------------- organisations

const SPANISH_SUFFIX =
  "(?:S\\.\\s?L\\.\\s?U\\.?|S\\.\\s?L\\.\\s?L\\.?|S\\.\\s?L\\.\\s?P\\.?|S\\.\\s?L\\.?|S\\.\\s?A\\.\\s?U\\.?|S\\.\\s?A\\.?|SLU|SLL|SLP|SAU|SL|SA|S\\.\\s?Coop\\.?(?:\\s?And\\.?)?|S\\.\\s?C\\.\\s?P\\.?|S\\.\\s?C\\.?|C\\.\\s?B\\.?|A\\.\\s?I\\.\\s?E\\.?|Sociedad\\s+(?:Limitada|An[oó]nima|Cooperativa)(?:\\s+(?:Unipersonal|Laboral|Profesional))?|Inc\\.?|Ltd\\.?|LLC|GmbH|B\\.\\s?V\\.?|S\\.\\s?p\\.\\s?A\\.?|S\\.\\s?r\\.\\s?l\\.?)";
/**
 * The legal forms of every country pack, then the Spanish ones. The packs go first: "S.A.S." must not
 * be read as "S.A" (its dot is optional) with ".S." left over.
 */
const SUFFIX = `(?:${[...PACK_ORG_SUFFIXES, SPANISH_SUFFIX].join("|")})`;
// A number that ends a sentence ("…teléfono 5123-4567. Acme S.A.") is not the first word of a company.
const ORG_TOKEN = `(?!\\d[\\d\\-]*\\.(?:[ \\t]|$))[${UPPER}0-9][\\p{L}\\p{N}&'’.\\-]*`;
// "Casa Hogar A.C. y Servicios Integrales S.L." are two companies: a name cannot go through a legal form.
const ORG_WORD = `(?!${SUFFIX}(?![${LETTER}]))${ORG_TOKEN}`;
const ORG_WITH_SUFFIX = new RegExp(
  `${START}(${ORG_TOKEN}(?:[ \\t]+(?:de|del|la|las|los|y|i|e|&|${ORG_WORD})){0,7}),?[ \\t]+${SUFFIX}(?![${LETTER}])`,
  "gu",
);
const SPANISH_KEYWORDS =
  "(?:Grupo|Fundaci[oó]n|Asociaci[oó]n|Despacho|Bufete|Cl[ií]nica|Consultora|Asesor[ií]a|Gestor[ií]a|Inmobiliaria|Construcciones|Constructora|Transportes|Talleres|Distribuciones|Instalaciones|Reformas|Comercial|Industrias|Laboratorios?|Farmacia|[OÓ]ptica|Academia|Restaurante|Hotel|Hostal|Cooperativa|Mutua|Corporaci[oó]n|Compañ[ií]a|Empresa|Editorial|Agencia|Estudio)";
const ORG_KEYWORD = `(?:${[SPANISH_KEYWORDS, ...PACK_ORG_KEYWORDS].join("|")})`;
// "Centro Comercial El Poblado" is a place, not a company called "Comercial El Poblado".
const NOT_AFTER = "(?<!(?:Centro|Zona|Parque|[ÁA]rea)[ \\t]+)";
const ORG_WITH_PREFIX = new RegExp(
  `${START}${NOT_AFTER}${ORG_KEYWORD}(?:[ \\t]+(?:de|del|la|las|los|y|e|i|&|${ORG_TOKEN})){1,6}`,
  "gu",
);
const ORG_WITH_TAIL = new RegExp(
  `${START}${ORG_TOKEN}(?:[ \\t]+(?:${ORG_TOKEN}|&|y)){0,3}[ \\t]+(?:Abogados|Asesores|Consultores|Asociados|Arquitectos|Ingenieros|Auditores|Hermanos|Hnos\\.)${END}`,
  "gu",
);
// After "y" or "&" a keyword is part of the name ("Hermanos Ruiz y Compañía, S.L."), not where it starts.
const ORG_KEYWORD_INSIDE = new RegExp(
  `${START}(?<!(?:y|e|i|&)[ \\t]+)(?i:${ORG_KEYWORD})(?![${LETTER}])`,
  "u",
);
// Words the suffix rule may have taken from the sentence: "contra la empresa X S.L." → "empresa X S.L.".
const LEADING_NOISE =
  /^(?:(?:El|La|Los|Las|Del|De|Y|En|Con|Por|Para|A|Al|Que|Contra|Entre|Según|Sobre|Mercantil|Entidad|Sociedad|Empresa|CONTRA|LA|EL|DE|DEL|ENTRE)\s+)+/u;
const TRAILING_PARTICLES = /(?:[\s,]+(?:de|del|la|las|los|y|e|i|en))+$/iu;

function push(out: Finding[], start: number, value: string, score: number, source: string): void {
  if (value.split(/\s+/u).length < 2 || value.length < 5) return;
  out.push({ start, end: start + value.length, type: "ORGANIZACION", text: value, score, source });
}

export function detectOrganizations(text: string): Finding[] {
  const out: Finding[] = [];
  for (const m of text.matchAll(ORG_WITH_SUFFIX)) {
    let value = m[0];
    let start = m.index ?? 0;
    // "QUIENES INTERVIENEN EN NOMBRE DE CONSTRUCCIONES CANO, S.L." → from the keyword on.
    const keyword = ORG_KEYWORD_INSIDE.exec(value);
    const noise = LEADING_NOISE.exec(value);
    const cut = keyword && keyword.index > 0 ? keyword.index : (noise?.[0].length ?? 0);
    start += cut;
    value = value.slice(cut);
    push(out, start, value, 0.9, "patron:org_sufijo");
  }
  for (const m of text.matchAll(ORG_WITH_PREFIX)) {
    // A sentence's full stop is not part of the name ("…la Agencia Tributaria."); "Hnos." is.
    const value = m[0].replace(TRAILING_PARTICLES, "").replace(/(?<=\p{L}{4})\.$/u, "");
    if (!/\s\p{Lu}/u.test(value)) continue; // "Grupo de trabajo" is not a company
    push(out, m.index ?? 0, value, 0.82, "patron:org_prefijo");
  }
  for (const m of text.matchAll(ORG_WITH_TAIL)) {
    push(out, m.index ?? 0, m[0], 0.82, "patron:org_profesional");
  }
  return out;
}
