// Which handler each file type goes to, and where its output is written.

import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { promisify } from "node:util";
import type { Mode } from "../vault/markers.ts";
import { applyReplacements } from "../vault/vault.ts";
import { processCsv } from "./csv.ts";
import { processJson } from "./json.ts";
import { processOffice, type Replace } from "./office.ts";
import { processXlsx } from "./xlsx.ts";

const PROSE = new Set([".txt", ".md", ".markdown", ".log", ".eml", ".rst", ".tex", ".srt", ".vtt"]);
const MARKUP = new Set([".html", ".htm", ".xml", ".svg"]);
const JSON_LIKE = new Set([".json", ".jsonl", ".geojson", ".ipynb"]);
const SQL = new Set([".sql"]);
const CODE = new Set(
  `.py .js .mjs .cjs .ts .tsx .jsx .java .kt .go .rs .rb .php .cs .c .h .cpp .hpp .swift .sh .bash
  .ps1 .r .scala .lua .dart .vue .svelte .css .scss .yaml .yml .toml .ini .cfg .conf .properties
  .gradle .tf`.split(/\s+/u),
);
const TABLE = new Set([".csv", ".tsv"]);
const OFFICE = new Set([".docx", ".docm", ".pptx"]);
const EXCEL = new Set([".xlsx", ".xlsm"]);
export const SUPPORTED: ReadonlySet<string> = new Set([
  ...PROSE,
  ...MARKUP,
  ...JSON_LIKE,
  ...SQL,
  ...CODE,
  ...TABLE,
  ...OFFICE,
  ...EXCEL,
  ".pdf",
]);

/** How markers are written back into a kind of file: see vault/markers.ts. */
export function modeOf(path: string): Mode {
  const ext = extname(path).toLowerCase();
  if (MARKUP.has(ext)) return "markup";
  if (SQL.has(ext)) return "sql";
  return CODE.has(ext) || JSON_LIKE.has(ext) ? "code" : "prose";
}

/** A masked PDF is plain text: its output name ends in .txt. */
export function outputName(name: string): string {
  return extname(name).toLowerCase() === ".pdf" ? `${name.slice(0, -4)}.txt` : name;
}

/** "contrato.docx" → "<dir>/contrato.antifaz.docx"; PDFs come out as text. */
export function outputPath(input: string, dir: string, suffix: string): string {
  const ext = extname(input);
  return join(dir, outputName(`${basename(input, ext)}${suffix}${ext}`));
}

function decode(buf: Buffer): string {
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  try {
    return utf8.decode(buf).replace(/^﻿/u, "");
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

/** PDF text through poppler's `pdftotext`, so antifaz itself needs no PDF library. */
async function pdfText(path: string): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)(
      "pdftotext",
      ["-layout", "-enc", "UTF-8", path, "-"],
      { maxBuffer: 256 * 1024 * 1024 },
    );
    if (stdout.trim().length < 20)
      throw new Error(
        `${basename(path)} has no text layer (scanned?). Run OCR first, e.g. ocrmypdf -l spa in.pdf out.pdf`,
      );
    return stdout;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(
        "PDF needs poppler's pdftotext: brew install poppler · apt install poppler-utils · choco install poppler",
      );
    }
    throw e;
  }
}

/** The converted content of a file: masked, or restored, depending on `replace`. */
export async function convertFile(input: string, replace: Replace): Promise<Buffer | string> {
  const ext = extname(input).toLowerCase();
  if (!SUPPORTED.has(ext))
    throw new Error(`Unsupported format: ${ext} (supported: ${[...SUPPORTED].join(" ")})`);
  if (ext === ".pdf") {
    const text = await pdfText(input);
    return applyReplacements(text, replace(text));
  }
  const data = await readFile(input);
  if (OFFICE.has(ext)) return processOffice(data, replace);
  if (EXCEL.has(ext)) return processXlsx(data, replace);
  if (TABLE.has(ext)) return processCsv(decode(data), replace);
  const text = decode(data);
  if (JSON_LIKE.has(ext)) return processJson(text, replace);
  return applyReplacements(text, replace(text));
}

export async function processFile(input: string, output: string, replace: Replace): Promise<void> {
  await writeFile(output, await convertFile(input, replace));
}
