import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Masker } from "../engine/masker.ts";
import { readZip } from "../formats/zip.ts";
import { Vault } from "../vault/vault.ts";
import { exportTable, rows } from "./export.ts";

const dir = await mkdtemp(join(tmpdir(), "antifaz-table-"));
afterAll(() => rm(dir, { recursive: true, force: true }));

const vault = new Vault();
const m = new Masker(vault);
m.mask("Contrato de Javier Martínez Ruiz <javi@correo.es>", "contrato.docx");
m.mask("JAVIER MARTÍNEZ firma", "anexo.pdf");
m.vault.addAlways("<script>", "ORGANIZACION");
m.mask("ver <script>", "anexo.pdf");

describe("equivalence table", () => {
  it("lists every entity with its variants and documents", () => {
    const [person] = rows(vault);
    expect(person).toMatchObject({
      marker: "[PERSONA_1]",
      type: "PERSONA",
      value: "Javier Martínez Ruiz",
      occurrences: 2,
    });
    expect(person?.variants).toContain("JAVIER MARTÍNEZ");
    expect(person?.documents).toContain("anexo.pdf");
  });

  it.each(["csv", "md", "json", "html"])("exports %s", async (format) => {
    const out = await readFile(await exportTable(vault, join(dir, `t.${format}`)), "utf8");
    expect(out).toContain("[PERSONA_1]");
    expect(out).toContain("Javier Martínez Ruiz");
    if (format === "html") expect(out).toContain("&lt;script&gt;");
  });

  it("exports a real Excel file", async () => {
    const zip = readZip(await readFile(await exportTable(vault, join(dir, "t.xlsx"))));
    expect(zip.map((e) => e.name)).toContain("xl/worksheets/sheet1.xml");
  });

  it("rejects unknown formats", async () => {
    await expect(exportTable(vault, join(dir, "t.doc"))).rejects.toThrow(/Unknown table format/u);
  });
});
