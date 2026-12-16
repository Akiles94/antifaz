// CSV and TSV: every cell masked on its own, with its column header as a hint.

import { applyReplacements } from "../vault/vault.ts";
import type { Replace } from "./office.ts";

function sniffDelimiter(text: string): string {
  const firstLine = text.slice(0, text.indexOf("\n") >>> 0 || text.length);
  const counts = [";", ",", "\t", "|"].map((d) => [d, firstLine.split(d).length] as const);
  return counts.reduce((best, c) => (c[1] > best[1] ? c : best))[0];
}

/** Reads a quoted field starting at the opening quote; returns its value and the next index. */
function readQuoted(text: string, open: number): [string, number] {
  let value = "";
  let j = open + 1;
  while (j < text.length) {
    if (text[j] === '"' && text[j + 1] === '"') {
      value += '"';
      j += 2;
    } else if (text[j] === '"') {
      return [value, j + 1];
    } else {
      value += text[j];
      j++;
    }
  }
  return [value, j];
}

/** RFC 4180 parser: quoted fields may hold delimiters, quotes ("") and line breaks. */
export function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let i = 0;
  while (i < text.length) {
    const c = text[i] ?? "";
    if (c === '"' && field === "") {
      [field, i] = readQuoted(text, i);
      continue;
    }
    i++;
    if (c !== delimiter && c !== "\n" && c !== "\r") {
      field += c;
      continue;
    }
    row.push(field);
    field = "";
    if (c === delimiter) continue;
    if (c === "\r" && text[i] === "\n") i++;
    rows.push(row);
    row = [];
  }
  if (field !== "" || row.length > 0) rows.push([...row, field]);
  return rows;
}

function quote(field: string, delimiter: string): string {
  return /["\n\r]/u.test(field) || field.includes(delimiter)
    ? `"${field.replace(/"/gu, '""')}"`
    : field;
}

export function processCsv(text: string, replace: Replace): string {
  const delimiter = sniffDelimiter(text);
  const [header = [], ...rows] = parseCsv(text.replace(/^﻿/u, ""), delimiter);
  const mask = (cell: string, h?: string): string => applyReplacements(cell, replace(cell, h));
  const out = [header.map((c) => mask(c)), ...rows.map((r) => r.map((c, j) => mask(c, header[j])))];
  return `${out.map((r) => r.map((c) => quote(c, delimiter)).join(delimiter)).join("\n")}\n`;
}
