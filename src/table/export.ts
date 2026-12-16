// The equivalence table: marker → real value, its variants and the documents it appears in.
// Exported as CSV, Markdown, JSON, a searchable HTML page or an Excel file.

import { chmod, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { encodeXml } from "../formats/xml.ts";
import { writeZip } from "../formats/zip.ts";
import type { Vault } from "../vault/vault.ts";

export interface Row {
  marker: string;
  type: string;
  value: string;
  variants: string;
  occurrences: number;
  documents: string;
  detectedBy: string;
  note: string;
}

const COLUMNS: ReadonlyArray<[keyof Row, string]> = [
  ["marker", "Marcador"],
  ["type", "Tipo"],
  ["value", "Valor real"],
  ["variants", "Variantes encontradas"],
  ["occurrences", "Apariciones"],
  ["documents", "Documentos"],
  ["detectedBy", "Detectado por"],
  ["note", "Nota"],
];

export function rows(vault: Vault): Row[] {
  return vault.entities.map((e) => ({
    marker: e.marker,
    type: e.type,
    value: e.value,
    variants: e.variants.filter((v) => v !== e.value).join(" | "),
    occurrences: Object.values(e.documents).reduce((a, b) => a + b, 0),
    documents: Object.entries(e.documents)
      .filter(([, n]) => n > 0)
      .map(([d, n]) => `${d} (${n})`)
      .join(" | "),
    detectedBy: e.sources.join(", "),
    note: e.note ?? "",
  }));
}

const csvField = (v: unknown): string => {
  const s = String(v);
  return /[";\n]/u.test(s) ? `"${s.replace(/"/gu, '""')}"` : s;
};

function toCsv(list: Row[]): string {
  // BOM and ";" so Excel in Spanish opens it with accents and columns right.
  const lines = [COLUMNS.map(([, t]) => t), ...list.map((r) => COLUMNS.map(([k]) => r[k]))];
  return `﻿${lines.map((l) => l.map(csvField).join(";")).join("\n")}\n`;
}

function toMarkdown(list: Row[]): string {
  const cell = (v: unknown): string => String(v).replace(/\|/gu, "\\|");
  return [
    `| ${COLUMNS.map(([, t]) => t).join(" | ")} |`,
    `|${COLUMNS.map(() => "---|").join("")}`,
    ...list.map((r) => `| ${COLUMNS.map(([k]) => cell(r[k])).join(" | ")} |`),
  ].join("\n");
}

const html = (s: unknown): string =>
  String(s)
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");

function toHtml(list: Row[]): string {
  const types = [...new Set(list.map((r) => r.type))].sort();
  const body = list
    .map((r) => `<tr>${COLUMNS.map(([k]) => `<td class="${k}">${html(r[k])}</td>`).join("")}</tr>`)
    .join("\n");
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>antifaz · tabla de equivalencias</title>
<style>
:root{color-scheme:light dark;--b:#8884;--a:#3b5b7a}body{font:14px/1.45 system-ui,sans-serif;margin:24px}
h1{font-size:20px;margin:0}.warn{background:#f9c74f33;border:1px solid #f9c74f;padding:8px 12px;border-radius:6px;margin:12px 0}
.bar{display:flex;gap:8px;margin:12px 0}input,select{font:inherit;padding:6px 8px;border:1px solid var(--b);border-radius:6px}input{flex:1}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid var(--b);padding:6px 8px;text-align:left;vertical-align:top}
th{position:sticky;top:0;background:Canvas}td.marker{font-family:ui-monospace,monospace;color:var(--a);white-space:nowrap}td.value{font-weight:600}
</style></head><body>
<h1>Tabla de equivalencias</h1><div>${list.length} entidades</div>
<div class="warn">⚠️ Contiene los datos reales. No la compartas ni la subas a ninguna IA.</div>
<div class="bar"><input id="q" placeholder="Buscar marcador, valor o documento…"><select id="t"><option value="">Todos los tipos</option>${types.map((t) => `<option>${html(t)}</option>`).join("")}</select></div>
<table><thead><tr>${COLUMNS.map(([, t]) => `<th>${t}</th>`).join("")}</tr></thead><tbody id="b">
${body}
</tbody></table>
<script>
const q=document.getElementById("q"),t=document.getElementById("t");
function f(){const s=q.value.toLowerCase(),ty=t.value;for(const tr of document.querySelectorAll("#b tr")){
tr.style.display=(!s||tr.textContent.toLowerCase().includes(s))&&(!ty||tr.children[1].textContent===ty)?"":"none"}}
q.oninput=f;t.onchange=f;
</script></body></html>
`;
}

/** A one-sheet .xlsx, written by hand: header row in bold, frozen, with an autofilter. */
function toXlsx(list: Row[]): Buffer {
  const col = (i: number): string => String.fromCharCode(65 + i);
  const cell = (v: unknown, ref: string, style = 0): string =>
    typeof v === "number"
      ? `<c r="${ref}" s="${style}"><v>${v}</v></c>`
      : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${encodeXml(String(v))}</t></is></c>`;
  const header = `<row r="1">${COLUMNS.map(([, t], i) => cell(t, `${col(i)}1`, 1)).join("")}</row>`;
  const data = list
    .map(
      (r, n) =>
        `<row r="${n + 2}">${COLUMNS.map(([k], i) => cell(r[k], `${col(i)}${n + 2}`)).join("")}</row>`,
    )
    .join("");
  const last = `${col(COLUMNS.length - 1)}${list.length + 1}`;
  const widths = [18, 18, 40, 45, 12, 45, 30, 25]
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const files: Record<string, string> = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${ns} xmlns:r="${rel}"><sheets><sheet name="Equivalencias" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ${ns}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${ns}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${header}${data}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`,
  };
  return writeZip(
    Object.entries(files).map(([name, xml]) => ({ name, data: Buffer.from(xml, "utf8") })),
  );
}

function render(vault: Vault, format: string): string | Buffer {
  const list = rows(vault);
  switch (format) {
    case "csv":
      return toCsv(list);
    case "md":
    case "markdown":
      return toMarkdown(list);
    case "json":
      return JSON.stringify(list, null, 2);
    case "html":
      return toHtml(list);
    case "xlsx":
      return toXlsx(list);
    default:
      throw new Error(`Unknown table format: ${format} (csv, xlsx, html, md, json)`);
  }
}

/** Writes the table; the format comes from the extension unless given. Readable only by its owner. */
export async function exportTable(vault: Vault, path: string, format?: string): Promise<string> {
  await writeFile(path, render(vault, (format ?? extname(path).slice(1)) || "html"), {
    mode: 0o600,
  });
  await chmod(path, 0o600).catch(() => undefined);
  return path;
}
