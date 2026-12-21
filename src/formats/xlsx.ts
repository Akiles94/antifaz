// Excel (.xlsx): shared strings, inline strings, comments and sheet names are masked; a column
// whose header says "Nombre", "DNI" or "Teléfono" is masked whole, numbers included.

import { typeFromHeader } from "../engine/headers.ts";
import { applyReplacements } from "../vault/vault.ts";
import { maskProperties, type Replace } from "./office.ts";
import { decodeXml, editAttribute, editParagraphs, encodeXml } from "./xml.ts";
import { readZip, writeZip, type ZipEntry } from "./zip.ts";

const SHEET = /^xl\/worksheets\/sheet\d+\.xml$/u;
const ROW = /<row\b[^>]*>([\s\S]*?)<\/row>/gu;
const CELL = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gu;
/** Numbers in these columns are identifiers, not amounts. */
const NUMERIC_IDS = new Set([
  "DNI",
  "TELEFONO",
  "NSS",
  "IBAN",
  "CIF",
  "CEDULA",
  "RUC",
  "NIT",
  "CUIT",
  "CUENTA",
  "MATRICULA",
]);

interface Cell {
  raw: string;
  column: string;
  type: string;
  body: string;
}

function cells(rowXml: string): Cell[] {
  return [...rowXml.matchAll(CELL)].map((m) => {
    const attrs = m[1] ?? "";
    return {
      raw: m[0],
      column: /\br="([A-Z]+)\d+"/u.exec(attrs)?.[1] ?? "",
      type: /\bt="(\w+)"/u.exec(attrs)?.[1] ?? "n",
      body: m[2] ?? "",
    };
  });
}

function sharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/gu)].map((m) =>
    [...(m[1] ?? "").matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/gu)]
      .map((t) => decodeXml(t[1] ?? ""))
      .join(""),
  );
}

function cellText(c: Cell, shared: readonly string[]): string | undefined {
  if (c.type === "s") return shared[Number(/<v>(\d+)<\/v>/u.exec(c.body)?.[1] ?? -1)];
  if (c.type === "inlineStr")
    return decodeXml(/<t(?:\s[^>]*)?>([^<]*)<\/t>/u.exec(c.body)?.[1] ?? "");
  return undefined;
}

/** The text a non-shared cell would be masked as: an inline string, or a number under an ID header. */
function editableText(
  c: Cell,
  header: string | undefined,
  shared: readonly string[],
): string | undefined {
  if (c.type === "inlineStr") return cellText(c, shared);
  const isId =
    c.type === "n" && !c.body.includes("<f") && NUMERIC_IDS.has(typeFromHeader(header) ?? "");
  return isId ? /<v>([^<]*)<\/v>/u.exec(c.body)?.[1] : undefined;
}

/** The cell rewritten as an inline string holding `text`. */
function inlineCell(c: Cell, text: string): string {
  const attrs = c.raw.replace(/^<c\b([^>]*?)\/?>[\s\S]*$/u, "$1").replace(/\st="\w+"/u, "");
  return `<c${attrs} t="inlineStr"><is><t xml:space="preserve">${encodeXml(text)}</t></is></c>`;
}

interface SheetState {
  shared: readonly string[];
  headerOfShared: Map<number, string>;
  replace: Replace;
  headers?: Map<string, string>;
}

/** The header row is the first with two texts or more. Returns true when `list` is that row. */
function takeHeaders(list: Cell[], state: SheetState): boolean {
  if (state.headers) return false;
  const texts = list.filter((c) => cellText(c, state.shared)?.trim());
  if (texts.length < 2) return false;
  state.headers = new Map(texts.map((c) => [c.column, cellText(c, state.shared) ?? ""]));
  return true;
}

function maskRow(row: string, inner: string, state: SheetState): string {
  const list = cells(inner);
  if (takeHeaders(list, state)) return row;
  let out = row;
  for (const c of list) {
    const header = state.headers?.get(c.column);
    if (c.type === "s") {
      // Shared strings are masked later, all at once; remember which column each one sits in.
      const index = Number(/<v>(\d+)<\/v>/u.exec(c.body)?.[1] ?? -1);
      if (header && !state.headerOfShared.has(index)) state.headerOfShared.set(index, header);
      continue;
    }
    const text = editableText(c, header, state.shared);
    const reps = text ? state.replace(text, header) : [];
    if (text && reps.length > 0)
      out = out.replace(c.raw, inlineCell(c, applyReplacements(text, reps)));
  }
  return out;
}

export function processXlsx(input: Buffer, replace: Replace): Buffer {
  const entries = readZip(input);
  const find = (name: string): ZipEntry | undefined => entries.find((e) => e.name === name);
  const sharedEntry = find("xl/sharedStrings.xml");
  const shared = sharedEntry ? sharedStrings(sharedEntry.data.toString("utf8")) : [];
  const headerOfShared = new Map<number, string>();
  const out = entries.map((e): ZipEntry => {
    const xml = e.data.toString("utf8");
    let edited = xml;
    if (SHEET.test(e.name)) {
      const state: SheetState = { shared, headerOfShared, replace };
      edited = xml.replace(ROW, (row: string, inner: string) => maskRow(row, inner, state));
    } else if (e.name === "xl/workbook.xml") edited = editAttribute(xml, "name", replace);
    else if (/^xl\/comments\d*\.xml$/u.test(e.name)) {
      edited = editParagraphs(xml, { paragraph: "text", text: ["t"], replace: (t) => replace(t) });
      edited = edited.replace(/<author>[^<]*<\/author>/gu, "<author>Autor</author>");
    } else edited = maskProperties(e.name, xml, replace) ?? xml;
    return edited === xml ? e : { name: e.name, data: Buffer.from(edited, "utf8") };
  });
  // Shared strings last: by now every sheet has said which header each string sits under.
  return writeZip(
    out.map((e): ZipEntry => {
      if (e.name !== "xl/sharedStrings.xml") return e;
      const xml = e.data.toString("utf8");
      const edited = editParagraphs(xml, {
        paragraph: "si",
        text: ["t"],
        replace: (t, i) => replace(t, headerOfShared.get(i)),
      });
      return { name: e.name, data: Buffer.from(edited, "utf8") };
    }),
  );
}
