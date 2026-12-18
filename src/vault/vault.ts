// The vault: the equivalence table between real values and markers, kept across documents and
// sessions so the same person always gets the same marker, and stored encrypted.

import { randomBytes } from "node:crypto";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { ENTITY_TYPES } from "../detect/finding.ts";
import { normalize } from "../text.ts";
import { decrypt, encrypt, isEncrypted, VaultError } from "./crypto.ts";
import { derivedVariants, entityKey, nameTokens } from "./keys.ts";
import { escapeFor, findMarkers, type Mode } from "./markers.ts";

export interface Entity {
  id: number;
  type: string;
  marker: string;
  /** The most complete form seen: what a marker is restored to. */
  value: string;
  variants: string[];
  /** Document name → number of replacements in it. */
  documents: Record<string, number>;
  sources: string[];
  created: string;
  note?: string;
}

interface VaultData {
  version: 1;
  /** Random, tells vaults apart: masked folders carry it so a restore can spot the wrong vault. */
  id: string;
  counters: Record<string, number>;
  entities: Entity[];
  /** Terms the user marked as never sensitive. */
  never: string[];
  /** Type → terms the user wants always masked. */
  always: Record<string, string[]>;
}

const EXCLUDED = "excluida";

/**
 * How many name words two names share, when one is contained in the other ("María López" in
 * "María Fernanda López Torres"); 0 when neither contains the other.
 */
function sharedTokens(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  const contained = [...a].every((t) => b.has(t)) || [...b].every((t) => a.has(t));
  return contained ? [...a].filter((t) => b.has(t)).length : 0;
}

/** Too short to search, or a one-word name outside the documents where its person appeared. */
function worthSearching(
  e: { type: string; documents: Record<string, number> },
  term: string,
  document: string,
): boolean {
  const n = normalize(term);
  if (n.length < 3) return false;
  if (e.type !== "PERSONA" || nameTokens(term).length > 1) return true;
  return n.length >= 4 && document in e.documents;
}
const AMBIGUOUS = "ambigua: una sola palabra que coincide con varias personas";

export class Vault {
  private data: VaultData = {
    version: 1,
    id: randomBytes(6).toString("hex"),
    counters: {},
    entities: [],
    never: [],
    always: {},
  };
  private byKey = new Map<string, number>();
  private markers = new Map<string, Entity>();
  private indexed = -1;
  readonly path: string | null;
  private readonly passphrase: string | null;

  constructor(path: string | null = null, passphrase: string | null = null) {
    this.path = path;
    this.passphrase = passphrase;
  }

  /** Opens the vault at `path`, or starts an empty one if the file does not exist yet. */
  static async open(path: string, passphrase: string | null): Promise<Vault> {
    const vault = new Vault(path, passphrase);
    let raw: Buffer;
    try {
      raw = await readFile(path);
    } catch {
      return vault;
    }
    if (isEncrypted(raw)) {
      if (!passphrase) throw new VaultError("The vault is encrypted: a passphrase is needed.");
      raw = decrypt(raw, passphrase);
    }
    const stored = JSON.parse(raw.toString("utf8")) as Partial<VaultData>;
    vault.data = {
      version: 1,
      // Vaults from before ids existed get one now, saved with the next write.
      id: stored.id ?? vault.data.id,
      counters: stored.counters ?? {},
      entities: stored.entities ?? [],
      never: stored.never ?? [],
      always: stored.always ?? {},
    };
    vault.reindex();
    return vault;
  }

  /** Writes the vault atomically, readable only by its owner. */
  async save(): Promise<void> {
    if (!this.path) return;
    const plain = Buffer.from(JSON.stringify(this.data, null, 1));
    const body = this.passphrase ? encrypt(plain, this.passphrase) : plain;
    await mkdir(dirname(this.path), { recursive: true });
    const tmp = `${this.path}.${process.pid}.tmp`;
    await writeFile(tmp, body, { mode: 0o600 });
    await rename(tmp, this.path);
    await chmod(this.path, 0o600).catch(() => undefined);
  }

  get id(): string {
    return this.data.id;
  }
  get entities(): readonly Entity[] {
    return this.data.entities;
  }
  get never(): readonly string[] {
    return this.data.never;
  }
  get always(): Readonly<Record<string, readonly string[]>> {
    return this.data.always;
  }

  private reindex(): void {
    this.byKey.clear();
    for (const e of this.data.entities) {
      for (const v of [e.value, ...e.variants]) this.index(e, v);
    }
  }

  private index(e: Entity, value: string): void {
    const k = entityKey(e.type, value);
    if (k && !this.byKey.has(`${e.type}|${k}`)) this.byKey.set(`${e.type}|${k}`, e.id);
  }

  private create(type: string, value: string, source: string): Entity {
    const n = (this.data.counters[type] ?? 0) + 1;
    this.data.counters[type] = n;
    const e: Entity = {
      id: this.data.entities.length,
      type,
      marker: `[${type}_${n}]`,
      value,
      variants: [],
      documents: {},
      sources: source ? [source] : [],
      created: new Date().toISOString().slice(0, 19),
    };
    this.data.entities.push(e);
    return e;
  }

  /**
   * The person a new name refers to, if exactly one known person matches it: "María López" is
   * "María Fernanda López Torres". A single word ("López") is only linked within the same document,
   * because across documents it would be a guess; that holds when the single word is the one
   * already in the vault, too.
   */
  private linkPerson(value: string, document: string): Entity | undefined {
    const tokens = new Set(nameTokens(value));
    if (tokens.size === 0) return undefined;
    const scored = this.data.entities
      .filter((e) => e.type === "PERSONA" && e.note !== EXCLUDED)
      .map((e) => ({ e, known: new Set([e.value, ...e.variants].flatMap(nameTokens)) }))
      // Whichever of the two names has one word only is linked within a document, never across
      // documents, and whichever comes first: "Marta" and "Marta Gil Ruiz" may be two people.
      .filter(({ e, known }) => Math.min(tokens.size, known.size) > 1 || document in e.documents)
      .map(({ e, known }) => ({ e, score: sharedTokens(tokens, known) }))
      .filter((x) => x.score > 0);
    const best = Math.max(0, ...scored.map((x) => x.score));
    const top = scored.filter((x) => x.score === best);
    return top.length === 1 ? top[0]?.e : undefined;
  }

  /**
   * The entity already indexed under this value. A single word ("Marta") first means the person
   * with that word who appears in this same document; only then a namesake elsewhere, and never
   * "Marta Gil Ruiz" from another document.
   */
  private known(type: string, value: string, document: string): Entity | undefined {
    const id = this.byKey.get(`${type}|${entityKey(type, value)}`);
    const e = id === undefined ? undefined : this.data.entities[id];
    if (type !== "PERSONA" || nameTokens(value).length > 1) return e;
    const here = this.linkPerson(value, document);
    if (here) return here;
    if (!e || nameTokens(e.value).length === 1 || document in e.documents) return e;
    const key = entityKey(type, value);
    return this.data.entities.find(
      (o) =>
        o.type === type && nameTokens(o.value).length === 1 && entityKey(type, o.value) === key,
    );
  }

  /** The entity for a value: an existing one if it is the same entity, otherwise a new one. */
  register(type: string, rawValue: string, document = "", source = ""): Entity {
    const value = rawValue.split(/\s+/u).join(" ");
    let e = this.known(type, value, document);
    if (!e && type === "PERSONA") {
      e = this.linkPerson(value, document);
      if (e && nameTokens(value).length > nameTokens(e.value).length) {
        // The new form is more complete: it becomes the one markers are restored to.
        e.variants.push(e.value);
        e.value = value;
      }
    }
    if (!e) {
      e = this.create(type, value, source);
      if (type === "PERSONA" && nameTokens(value).length === 1 && this.isSharedWord(e))
        e.note = AMBIGUOUS;
    }
    this.addVariant(e, value);
    if (source && !e.sources.includes(source)) e.sources.push(source);
    if (document && !(document in e.documents)) e.documents[document] = 0;
    return e;
  }

  private isSharedWord(e: Entity): boolean {
    const [word] = nameTokens(e.value);
    return this.data.entities.some(
      (o) => o !== e && o.type === "PERSONA" && nameTokens(o.value).includes(word ?? ""),
    );
  }

  addVariant(e: Entity, rawValue: string): void {
    const value = rawValue.split(/\s+/u).join(" ");
    if (e.type === "PERSONA" && /\p{Ll}/u.test(value) && !/\p{Ll}/u.test(e.value)) {
      // Prefer "Pedro Salazar" over "PEDRO SALAZAR" when both are equally complete.
      if (nameTokens(value).length === nameTokens(e.value).length) {
        e.variants.push(e.value);
        e.value = value;
      }
    }
    const known = new Set([e.value, ...e.variants].map(normalize));
    if (!known.has(normalize(value))) e.variants.push(value);
    this.index(e, value);
  }

  count(e: Entity, document: string): void {
    e.documents[document] = (e.documents[document] ?? 0) + 1;
  }

  /**
   * Values that point to exactly one entity, to search for in every new text. A one-word name is
   * only searched in documents where its person already appeared.
   */
  searchable(document: string): Array<{ term: string; entity: Entity }> {
    const index = new Map<string, { term: string; ids: Set<number> }>();
    for (const e of this.data.entities) {
      if (e.note === EXCLUDED) continue;
      for (const term of new Set([e.value, ...e.variants, ...derivedVariants(e.type, e.value)])) {
        if (!worthSearching(e, term, document)) continue;
        const n = normalize(term);
        const slot = index.get(n) ?? { term, ids: new Set<number>() };
        slot.ids.add(e.id);
        index.set(n, slot);
      }
    }
    return [...index.values()]
      .filter((s) => s.ids.size === 1)
      .map((s) => ({ term: s.term, entity: this.data.entities[[...s.ids][0] ?? 0] as Entity }));
  }

  byMarker(marker: string): Entity | undefined {
    const m = marker
      .trim()
      .replace(/^\[|\]$/gu, "")
      .toUpperCase();
    return this.markerIndex().get(`[${m}]`);
  }

  /** Marker → entity, rebuilt only when entities were added. */
  private markerIndex(): Map<string, Entity> {
    if (this.indexed !== this.data.entities.length) {
      this.markers = new Map(this.data.entities.map((e) => [e.marker, e]));
      this.indexed = this.data.entities.length;
    }
    return this.markers;
  }

  /** Marks a false positive: its values are never masked again. */
  exclude(marker: string): Entity {
    const e = this.byMarker(marker);
    if (!e) throw new VaultError(`There is no marker ${marker} in this vault.`);
    e.note = EXCLUDED;
    for (const v of [e.value, ...e.variants])
      if (!this.data.never.includes(v)) this.data.never.push(v);
    return e;
  }

  addAlways(term: string, type: string): void {
    const list = this.data.always[type.toUpperCase()] ?? [];
    if (!list.includes(term)) list.push(term);
    this.data.always[type.toUpperCase()] = list;
  }

  /** Every marker type that can appear: the built-in ones and any the user added. */
  private markerTypes(): string[] {
    return [...new Set([...ENTITY_TYPES, ...this.data.entities.map((e) => e.type)])];
  }

  /**
   * The markers in `text`, as the real values they stand for, plus the markers that look like
   * ours but are not in this vault ("[PERSONA_9]": the AI made it up).
   */
  scan(
    text: string,
    mode: Mode = "prose",
  ): { reps: Array<[number, number, string]>; unknown: string[] } {
    const reps: Array<[number, number, string]> = [];
    const unknown = new Set<string>();
    for (const m of findMarkers(text, this.markerTypes(), mode)) {
      const e = this.markerIndex().get(m.marker);
      if (e) reps.push([m.start, m.end, escapeFor(mode, e.value, text, m.start)]);
      else unknown.add(m.marker);
    }
    return { reps, unknown: [...unknown] };
  }

  /** Positions of every marker in `text` and the real value each one stands for. */
  restorations(text: string, mode: Mode = "prose"): Array<[number, number, string]> {
    return this.scan(text, mode).reps;
  }

  /** The text with every marker replaced by its real value. */
  restore(text: string, mode: Mode = "prose"): { text: string; count: number; unknown: string[] } {
    const { reps, unknown } = this.scan(text, mode);
    return { text: applyReplacements(text, reps), count: reps.length, unknown };
  }

  /** A file or folder name with its markers replaced ("informe_PERSONA_1.docx"). */
  restoreName(name: string): string {
    return this.restore(name, "name").text;
  }

  /** How many times each entity was replaced in each document, to put back later. */
  snapshotCounts(): Array<Record<string, number>> {
    return this.data.entities.map((e) => ({ ...e.documents }));
  }

  /**
   * Back to the counts of a snapshot. An entity keeps the documents it appeared in (a one-word name
   * is only linked within them) but its counts start again: a first pass that only learns names
   * must not count twice.
   */
  resetCounts(snapshot: ReadonlyArray<Record<string, number>>): void {
    for (const e of this.data.entities) {
      for (const document of Object.keys(e.documents))
        e.documents[document] = snapshot[e.id]?.[document] ?? 0;
    }
  }
}

/** Applies non-overlapping [start, end, replacement] edits to a text. */
export function applyReplacements(
  text: string,
  reps: ReadonlyArray<readonly [number, number, string]>,
): string {
  let out = "";
  let pos = 0;
  for (const [start, end, value] of [...reps].sort((a, b) => a[0] - b[0])) {
    if (start < pos) continue;
    out += text.slice(pos, start) + value;
    pos = end;
  }
  return out + text.slice(pos);
}
