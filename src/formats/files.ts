// Which handler each file type goes to, and where its output is written.

import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { promisify } from "node:util";
import { applyReplacements } from "../vault/vault.ts";
import { processCsv } from "./csv.ts";
import { processOffice, type Replace } from "./office.ts";
import { processXlsx } from "./xlsx.ts";

const TEXT = new Set([
  ".txt",
  ".md",
  ".markdown",
  ".json",
  ".xml",
  ".html",
  ".htm",
  ".log",
  ".eml",
  ".yaml",
  ".yml",
  ".rst",
  ".tex",
  ".srt",
  ".vtt",
]);
const TABLE = new Set([".csv", ".tsv"]);
const OFFICE = new Set([".docx", ".docm", ".pptx"]);
const EXCEL = new Set([".xlsx", ".xlsm"]);
export const SUPPORTED: ReadonlySet<string> = new Set([
  ...TEXT,
  ...TABLE,
  ...OFFICE,
  ...EXCEL,
  ".pdf",
]);

/** "contrato.docx" → "<dir>/contrato.antifaz.docx"; PDFs come out as text. */
export function outputPath(input: string, dir: string, suffix: string): string {
  const ext = extname(input);
  const stem = basename(input, ext);
  return join(dir, `${stem}${suffix}${ext.toLowerCase() === ".pdf" ? ".txt" : ext}`);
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

export async function processFile(input: string, output: string, replace: Replace): Promise<void> {
  const ext = extname(input).toLowerCase();
  if (!SUPPORTED.has(ext))
    throw new Error(`Unsupported format: ${ext} (supported: ${[...SUPPORTED].join(" ")})`);
  if (ext === ".pdf") {
    const text = await pdfText(input);
    await writeFile(output, applyReplacements(text, replace(text)), "utf8");
    return;
  }
  const data = await readFile(input);
  if (OFFICE.has(ext)) await writeFile(output, processOffice(data, replace));
  else if (EXCEL.has(ext)) await writeFile(output, processXlsx(data, replace));
  else if (TABLE.has(ext)) await writeFile(output, processCsv(decode(data), replace), "utf8");
  else {
    const text = decode(data);
    await writeFile(output, applyReplacements(text, replace(text)), "utf8");
  }
}
