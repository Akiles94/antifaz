// Edits the text of Office XML without a parser: the XML is split into tags and text, the text of
// each paragraph is joined so a name split across formatting runs ("Ana " in bold, "Cordero" in
// italics) is still found, and each replacement goes back into the runs it came from.

import type { Replacement } from "../engine/masker.ts";
import { applyReplacements } from "../vault/vault.ts";

interface Tag {
  kind: "tag";
  raw: string;
  name: string;
  closing: boolean;
  selfClosing: boolean;
}
interface Text {
  kind: "text";
  raw: string;
}
type Token = Tag | Text;

export type Replacer = (text: string) => Replacement[];

const TOKEN =
  /<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([^\s/>!?]+)[^>]*?(\/?)>|[^<]+/gu;

function tokenize(xml: string): Token[] {
  const out: Token[] = [];
  for (const m of xml.matchAll(TOKEN)) {
    if (m[2])
      out.push({
        kind: "tag",
        raw: m[0],
        name: m[2],
        closing: m[1] === "/",
        selfClosing: m[3] === "/",
      });
    else if (m[0].startsWith("<"))
      out.push({ kind: "tag", raw: m[0], name: "", closing: false, selfClosing: true });
    else out.push({ kind: "text", raw: m[0] });
  }
  return out;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/giu, (whole, e: string) => {
    if (e.startsWith("#x") || e.startsWith("#X"))
      return String.fromCodePoint(Number.parseInt(e.slice(2), 16));
    if (e.startsWith("#")) return String.fromCodePoint(Number(e.slice(1)));
    return ENTITIES[e] ?? whole;
  });
}

export function encodeXml(s: string): string {
  return s.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
}

interface Piece {
  /** Index of the text token, or -1 for a separator (tab, line break) that is never edited. */
  token: number;
  text: string;
}

export interface ParagraphOptions {
  /** Paragraph element, e.g. "w:p" (Word), "a:p" (PowerPoint), "si" (Excel shared strings). */
  paragraph: string;
  /** Elements whose text is edited, e.g. ["w:t", "w:delText"]. */
  text: readonly string[];
  /** Elements read as a separator, e.g. { "w:tab": "\t", "w:br": "\n" }. */
  separators?: Readonly<Record<string, string>>;
  /** Called with the joined text of each paragraph; `index` counts paragraphs in document order. */
  replace: (text: string, index: number) => Replacement[];
}

/** Applies replacements to the pieces of one paragraph; a replacement goes in its first piece. */
function editPieces(pieces: Piece[], reps: Replacement[]): string[] {
  const out = pieces.map((p) => p.text);
  const offsets: number[] = [];
  let o = 0;
  for (const p of pieces) {
    offsets.push(o);
    o += p.text.length;
  }
  for (const [start, end, value] of [...reps].sort((a, b) => b[0] - a[0])) {
    const touched = pieces
      .map((_piece, i) => i)
      .filter((i) => {
        const s = offsets[i] ?? 0;
        return (
          (pieces[i]?.token ?? -1) >= 0 && s < end && start < s + (pieces[i]?.text.length ?? 0)
        );
      });
    for (const i of [...touched].reverse()) {
      const s = offsets[i] ?? 0;
      const a = Math.max(start, s) - s;
      const b = Math.min(end, s + (pieces[i]?.text.length ?? 0)) - s;
      const current = out[i] ?? "";
      out[i] = current.slice(0, a) + (i === touched[0] ? value : "") + current.slice(b);
    }
  }
  return out;
}

function withPreserve(raw: string): string {
  return raw.includes("xml:space") ? raw : raw.replace(/^<([^\s>/]+)/u, '<$1 xml:space="preserve"');
}

interface Paragraph {
  pieces: Piece[];
  position: number;
}

/** Walks the tokens and splits them into paragraphs (innermost first when text boxes nest them). */
class ParagraphWalker {
  private readonly stack: Piece[][] = [];
  private inText = 0;
  private position = 0;
  readonly found: Paragraph[] = [];
  private readonly textTags: ReadonlySet<string>;
  private readonly options: ParagraphOptions;

  constructor(options: ParagraphOptions) {
    this.options = options;
    this.textTags = new Set(options.text);
  }

  private get current(): Piece[] | undefined {
    return this.stack[this.stack.length - 1];
  }

  text(t: Text, index: number): void {
    if (this.inText > 0) this.current?.push({ token: index, text: decodeXml(t.raw) });
  }

  tag(t: Tag): void {
    const separator = this.options.separators?.[t.name];
    if (t.name === this.options.paragraph) this.paragraph(t);
    else if (this.textTags.has(t.name) && !t.selfClosing) this.inText += t.closing ? -1 : 1;
    else if (separator !== undefined && !t.closing)
      this.current?.push({ token: -1, text: separator });
  }

  private paragraph(t: Tag): void {
    if (t.closing) this.found.push({ pieces: this.stack.pop() ?? [], position: this.position++ });
    else if (!t.selfClosing) this.stack.push([]);
  }
}

function paragraphs(tokens: readonly Token[], options: ParagraphOptions): Paragraph[] {
  const walker = new ParagraphWalker(options);
  for (const [i, t] of tokens.entries()) {
    if (t.kind === "text") walker.text(t, i);
    else walker.tag(t);
  }
  return walker.found;
}

export function editParagraphs(xml: string, options: ParagraphOptions): string {
  const tokens = tokenize(xml);
  const wordml = options.paragraph.startsWith("w:");
  for (const { pieces, position } of paragraphs(tokens, options)) {
    const joined = pieces.map((p) => p.text).join("");
    const reps = joined.trim() ? options.replace(joined, position) : [];
    if (reps.length === 0) continue;
    const edited = editPieces(pieces, reps);
    pieces.forEach((p, k) => {
      if (p.token < 0 || edited[k] === p.text) return;
      tokens[p.token] = { kind: "text", raw: encodeXml(edited[k] ?? "") };
      const open = tokens[p.token - 1];
      // Word drops leading and trailing spaces of a run unless told to keep them.
      if (open?.kind === "tag" && wordml)
        tokens[p.token - 1] = { ...open, raw: withPreserve(open.raw) };
    });
  }
  return tokens.map((t) => t.raw).join("");
}

/** Edits the text inside every `element` on its own (field codes, cell values…). */
export function editElements(xml: string, element: string, replace: Replacer): string {
  const re = new RegExp(`(<${element}(?:\\s[^>]*)?>)([^<]*)(</${element}>)`, "gu");
  return xml.replace(re, (whole, open: string, body: string, close: string) => {
    const text = decodeXml(body);
    const reps = replace(text);
    if (reps.length === 0) return whole;
    return open + encodeXml(applyReplacements(text, reps)) + close;
  });
}

/** Edits the value of an attribute everywhere it appears. */
export function editAttribute(xml: string, attribute: string, replace: Replacer): string {
  const re = new RegExp(`(\\s${attribute}=")([^"]*)(")`, "gu");
  return xml.replace(re, (whole, a: string, value: string, c: string) => {
    const text = decodeXml(value);
    const reps = replace(text);
    return reps.length === 0
      ? whole
      : a + encodeXml(applyReplacements(text, reps)).replace(/"/gu, "&quot;") + c;
  });
}
