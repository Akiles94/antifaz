import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Masker } from "../engine/masker.ts";
import { Vault } from "../vault/vault.ts";
import { parseCsv, processCsv } from "./csv.ts";
import { modeOf, outputName, outputPath, processFile, SUPPORTED } from "./files.ts";
import { processJson } from "./json.ts";
import { processOffice } from "./office.ts";
import { docx, xlsx } from "./testing/fixtures.ts";
import { processXlsx } from "./xlsx.ts";
import { readZip, writeZip } from "./zip.ts";

const dir = await mkdtemp(join(tmpdir(), "antifaz-formats-"));
afterAll(() => rm(dir, { recursive: true, force: true }));

function setup() {
  const vault = new Vault();
  const masker = new Masker(vault);
  return {
    vault,
    replace: (text: string, header?: string) => masker.replacements(text, "doc", header),
  };
}

const part = (zip: Buffer, name: string) =>
  readZip(zip)
    .find((e) => e.name === name)
    ?.data.toString("utf8") ?? "";

describe("zip", () => {
  it("round-trips stored and deflated entries", () => {
    const big = Buffer.from("hola ".repeat(1000));
    const entries = readZip(
      writeZip([
        { name: "a.txt", data: big },
        { name: "dir/ñ.bin", data: Buffer.from([1, 2, 3]) },
      ]),
    );
    expect(entries.map((e) => e.name)).toEqual(["a.txt", "dir/ñ.bin"]);
    expect(entries[0]?.data.equals(big)).toBe(true);
    expect([...(entries[1]?.data ?? [])]).toEqual([1, 2, 3]);
  });
});

describe("docx", () => {
  it("masks names split across runs, headers, links and metadata, and keeps the formatting", () => {
    const { vault, replace } = setup();
    const out = processOffice(docx(), replace);
    const body = part(out, "word/document.xml");
    expect(body).not.toMatch(/Ana|Belén|Cordero|12345678Z|612 345 678/u);
    expect(body).toContain("<w:b/>");
    expect(body).toContain("[PERSONA_1]");
    expect(body).toContain("&amp; tel. [TELEFONO_1]");
    expect(body).toContain("Sin datos.");
    expect(part(out, "word/header1.xml")).toContain("Expediente de [PERSONA_1]");
    expect(part(out, "word/_rels/document.xml.rels")).toContain("mailto:[EMAIL_1]");
    const core = part(out, "docProps/core.xml");
    expect(core).not.toContain("Luis Ortega");
    expect(core).toContain("Informe de [PERSONA_1]");
    expect(vault.entities.find((e) => e.marker === "[PERSONA_1]")?.value).toBe(
      "Ana Belén Cordero Vélez",
    );
  });
});

describe("xlsx", () => {
  it("types cells by their column header and masks numbers under ID columns", () => {
    const { replace } = setup();
    const out = processXlsx(xlsx(), replace);
    const strings = part(out, "xl/sharedStrings.xml");
    const sheet = part(out, "xl/worksheets/sheet1.xml");
    expect(strings).toContain("<t>Nombre</t>");
    expect(strings).not.toMatch(/Torres|Pedro|Salazar/u);
    expect(strings).toContain("Madrid");
    expect(sheet).not.toMatch(/612345678|Lucía/u);
    expect(sheet).toContain("<v>1500</v>");
  });
});

describe("csv", () => {
  it("parses quoted fields with delimiters, quotes and line breaks", () => {
    expect(parseCsv('a;"b;c";"d ""e"""\r\n"f\ng";h\n', ";")).toEqual([
      ["a", "b;c", 'd "e"'],
      ["f\ng", "h"],
    ]);
  });

  it("masks each cell with its header as a hint", () => {
    const { replace } = setup();
    const out = processCsv(
      'Nombre;Ciudad;Notas\nTorres;Bilbao;"Habló con Pedro Salazar; ok"\n',
      replace,
    );
    expect(out).toBe('Nombre;Ciudad;Notas\n[PERSONA_1];Bilbao;"Habló con [PERSONA_2]; ok"\n');
  });
});

describe("files", () => {
  it("names outputs and routes text files", async () => {
    expect(outputPath("/x/contrato.DOCX", "out", ".antifaz")).toBe(
      join("out", "contrato.antifaz.DOCX"),
    );
    expect(outputPath("scan.pdf", "out", ".antifaz")).toBe(join("out", "scan.antifaz.txt"));
    const { replace } = setup();
    const input = join(dir, "nota.txt");
    await writeFile(input, Buffer.from("Hola Ramón Gómez, tu NIE X1234567L", "latin1"));
    await processFile(input, join(dir, "nota.out.txt"), replace);
    expect(await readFile(join(dir, "nota.out.txt"), "utf8")).toBe(
      "Hola [PERSONA_1], tu NIE [NIE_1]",
    );
    await expect(processFile(join(dir, "a.exe"), "x", replace)).rejects.toThrow(/Unsupported/u);
  });
});

describe("json", () => {
  it("masks strings and keys after decoding them, and writes valid JSON back", () => {
    const { vault, replace } = setup();
    const json = JSON.stringify({
      "Ioana Popescu": 1,
      nota: 'Hola\nIoana Popescu, tel. 612 345 678 y "O\'Brien"',
      img: "A".repeat(300),
      n: 5,
    });
    const masked = processJson(json, replace);
    expect(JSON.parse(masked)).toEqual({
      "[PERSONA_1]": 1,
      nota: 'Hola\n[PERSONA_1], tel. [TELEFONO_1] y "O\'Brien"',
      img: "A".repeat(300),
      n: 5,
    });
    const restored = processJson(masked, (text) => vault.restorations(text, "code"));
    expect(JSON.parse(restored)).toEqual(JSON.parse(json));
  });

  it("encodes restored values with quotes", () => {
    const vault = new Vault();
    vault.register("ORGANIZACION", 'Talleres "El Pino", S.L.');
    const out = processJson('{"a":"[ORGANIZACION_1]"}', (t) => vault.restorations(t, "code"));
    expect(JSON.parse(out)).toEqual({ a: 'Talleres "El Pino", S.L.' });
  });

  it("leaves text that is not JSON strings alone", () => {
    expect(processJson("no strings, only 612 345 678", () => [])).toBe(
      "no strings, only 612 345 678",
    );
    expect(processJson('"\\u12"', () => [[0, 1, "x"]])).toBe('"\\u12"');
  });
});

describe("kinds of file", () => {
  it("knows the formats an AI works with", () => {
    for (const ext of [".py", ".ts", ".sql", ".svg", ".ipynb", ".yaml", ".html", ".docx", ".md"])
      expect(SUPPORTED.has(ext)).toBe(true);
    expect(SUPPORTED.has(".png")).toBe(false);
  });

  it("writes markers back in the way each kind needs", () => {
    expect(modeOf("a.docx")).toBe("prose");
    expect(modeOf("a.MD")).toBe("prose");
    expect(modeOf("a.py")).toBe("code");
    expect(modeOf("a.ipynb")).toBe("code");
    expect(modeOf("a.sql")).toBe("sql");
    expect(modeOf("a.svg")).toBe("markup");
  });

  it("names a masked PDF as text", () => {
    expect(outputName("a.pdf")).toBe("a.txt");
    expect(outputName("a.PDF")).toBe("a.txt");
    expect(outputName("a.docx")).toBe("a.docx");
  });
});
