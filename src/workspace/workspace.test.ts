import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Masker } from "../engine/masker.ts";
import { docxOf } from "../formats/testing/fixtures.ts";
import { readZip } from "../formats/zip.ts";
import { Vault } from "../vault/vault.ts";
import { GUIDE_MARK, guideText, guideVaultId } from "./guide.ts";
import {
  collectJobs,
  type Io,
  maskJobs,
  reportRestored,
  restoredName,
  restoreFile,
  restoreFolder,
  WrongVaultError,
  walk,
} from "./tree.ts";

const root = await mkdtemp(join(tmpdir(), "antifaz-ws-"));
afterAll(() => rm(root, { recursive: true, force: true }));

const lines: string[] = [];
const io: Io = { log: (l) => void lines.push(l), warn: (l) => void lines.push(`! ${l}`) };
const text = (...p: string[]) => readFile(join(root, ...p), "utf8");
const put = async (rel: string, data: string | Buffer) => {
  await mkdir(join(root, rel, ".."), { recursive: true });
  await writeFile(join(root, rel), data);
};

async function list(dir: string): Promise<string[]> {
  return (await walk(join(root, dir))).map((p) => p.split(/[\\/]/u).join("/"));
}

describe("walk", () => {
  it("lists files sorted, without dependency folders or the excluded output", async () => {
    await put("w/b.txt", "b");
    await put("w/a/c.txt", "c");
    await put("w/node_modules/x/y.js", "y");
    await put("w/.git/config", "z");
    await put("w/out/m.txt", "m");
    expect(
      (await walk(join(root, "w"), [join(root, "w", "out")])).map((p) => p.replaceAll("\\", "/")),
    ).toEqual(["a/c.txt", "b.txt"]);
  });
});

describe("masking a folder", () => {
  const vault = new Vault();
  const masker = new Masker(vault);
  const out = join(root, "caso-ia");

  it("keeps the structure, masks names and contents, and leaves out what it cannot mask", async () => {
    await put("caso/contrato.txt", "Firma: Marta Gil Ruiz, DNI 12345678Z. Marta confirmó la cita.");
    await put(
      "caso/anexos/notas_Ioana_Popescu.md",
      "Hola Marta, ¿qué tal?\nIoana Popescu llamó al 612 345 678.",
    );
    await put("caso/anexos/Ioana Popescu.md", "otra nota de Ioana Popescu");
    await put("caso/foto.png", "binario");
    await put("caso/datos.json", '{"Ioana Popescu": "612 345 678"}');
    await put("caso/ANTIFAZ.md", "no se enmascara");
    const found = await collectJobs([join(root, "caso")], out, "ANTIFAZ.md", io);
    expect(found.folders).toBe(1);
    expect(found.skipped.get(".png")).toBe(1);
    expect(found.jobs.map((j) => j.document)).toEqual([
      "anexos/Ioana Popescu.md",
      "anexos/notas_Ioana_Popescu.md",
      "contrato.txt",
      "datos.json",
    ]);

    const summary = await maskJobs(masker, found.jobs, out, io);
    expect(summary).toMatchObject({ done: 4, failed: 0 });
    expect(await list("caso-ia")).toEqual([
      "anexos/notas_PERSONA_1.md",
      "anexos/PERSONA_1.md",
      "contrato.txt",
      "datos.json",
    ]);
    expect(await text("caso-ia", "datos.json")).toBe('{"[PERSONA_1]": "[TELEFONO_1]"}');
    const contrato = await text("caso-ia", "contrato.txt");
    expect(contrato).toBe("Firma: [PERSONA_3], DNI [DNI_1]. [PERSONA_3] confirmó la cita.");
    expect(await text("caso-ia", "anexos", "notas_PERSONA_1.md")).toContain("Hola [PERSONA_2]");
  });

  it("names the guide for the AI without real data", async () => {
    const guide = guideText(vault, new Set(["contrato.txt", "anexos/notas_Ioana_Popescu.md"]));
    expect(guide.startsWith(GUIDE_MARK)).toBe(true);
    expect(guide).toContain("PERSONA ×3");
    expect(guide).toContain("[FALTA: qué dato]");
    for (const real of ["Marta", "Ioana", "Popescu", "12345678Z", "612"])
      expect(guide).not.toContain(real);
    expect(guideText(vault, new Set())).toContain("Marcadores en esta carpeta: ninguno.");
  });

  it("avoids two masked files with the same name", async () => {
    const v = new Vault();
    const m = new Masker(v);
    await put("dup/Ioana Popescu.txt", "x");
    await put("dup/Ioana_Popescu.txt", "y");
    const found = await collectJobs([join(root, "dup")], join(root, "dup-ia"), "ANTIFAZ.md", io);
    await maskJobs(m, found.jobs, join(root, "dup-ia"), io);
    expect(await list("dup-ia")).toEqual(["PERSONA_1 (2).txt", "PERSONA_1.txt"]);
  });

  it("gives each folder its own name when there are several, and single files a suffix", async () => {
    await put("f1/informe.txt", "uno");
    await put("f2/informe.txt", "dos");
    await put("suelto.txt", "tres");
    const found = await collectJobs(
      [join(root, "f1"), join(root, "f2"), join(root, "suelto.txt")],
      join(root, "multi"),
      "ANTIFAZ.md",
      io,
    );
    await maskJobs(new Masker(new Vault()), found.jobs, join(root, "multi"), io);
    expect(await list("multi")).toEqual(["f1/informe.txt", "f2/informe.txt", "suelto.antifaz.txt"]);
  });

  it("reports a missing path and a file that cannot be masked", async () => {
    lines.length = 0;
    const found = await collectJobs([join(root, "no-existe")], join(root, "x"), "ANTIFAZ.md", io);
    expect(found.jobs).toEqual([]);
    expect(lines.join("\n")).toContain("not found");
    await put("bad/a.pdf", "not a pdf at all");
    const bad = await collectJobs([join(root, "bad")], join(root, "bad-ia"), "ANTIFAZ.md", io);
    const summary = await maskJobs(new Masker(new Vault()), bad.jobs, join(root, "bad-ia"), io);
    expect(summary.failed).toBe(1);
  });
});

describe("restoring a folder", () => {
  const vault = new Vault();
  const masker = new Masker(vault);
  const ia = join(root, "r-ia");
  const final = join(root, "r-final");

  it("brings back structure, names and contents of what the AI made", async () => {
    await put("r/contrato.txt", "Firma: Marta Gil Ruiz, DNI 12345678Z. Teléfono 612 345 678.");
    const found = await collectJobs([join(root, "r")], ia, "ANTIFAZ.md", io);
    await maskJobs(masker, found.jobs, ia, io);
    await writeFile(join(ia, "ANTIFAZ.md"), guideText(vault, new Set(["contrato.txt"])));

    await put(
      "r-ia/informe_PERSONA_1.md",
      "Para \\[PERSONA_1\\] (persona_1, PERSONA\\_1). Falta [PERSONA_9].\n[FALTA: la dirección]",
    );
    await put("r-ia/entregables/script.py", "cliente = 'PERSONA_1'\npersona_1 = \"[DNI_1]\"\n");
    await put("r-ia/entregables/datos.json", '{"[PERSONA_1]": "[TELEFONO_1]"}');
    await put("r-ia/entregables/query.sql", "SELECT * FROM t WHERE dni = '[DNI_1]';");
    await put("r-ia/entregables/figura.svg", "<text>[PERSONA_1] &amp; [DNI_1]</text>");
    await put("r-ia/entregables/grafico.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 255]));
    await put("r-ia/entregables/plan.pdf", "%PDF-1.4 [PERSONA_1]");
    await put(
      "r-ia/entregables/informe_PERSONA_1.docx",
      docxOf(["Contrato de [PERSONA_1] con DNI [DNI_1]."]),
    );
    await put("r-ia/clave.vault", "no");

    lines.length = 0;
    const results = await restoreFolder(vault, ia, final, io);

    expect(await list("r-final")).toEqual([
      "contrato.txt",
      "entregables/datos.json",
      "entregables/figura.svg",
      "entregables/grafico.png",
      "entregables/informe_Marta Gil Ruiz.docx",
      "entregables/plan.pdf",
      "entregables/query.sql",
      "entregables/script.py",
      "informe_Marta Gil Ruiz.md",
    ]);
    expect(await text("r-final", "informe_Marta Gil Ruiz.md")).toBe(
      "Para Marta Gil Ruiz (Marta Gil Ruiz, Marta Gil Ruiz). Falta [PERSONA_9].\n[FALTA: la dirección]",
    );
    expect(await text("r-final", "entregables", "script.py")).toBe(
      "cliente = 'Marta Gil Ruiz'\npersona_1 = \"12345678Z\"\n",
    );
    expect(await text("r-final", "entregables", "datos.json")).toBe(
      '{"Marta Gil Ruiz": "612 345 678"}',
    );
    expect(await text("r-final", "entregables", "query.sql")).toBe(
      "SELECT * FROM t WHERE dni = '12345678Z';",
    );
    expect(await text("r-final", "entregables", "figura.svg")).toBe(
      "<text>Marta Gil Ruiz &amp; 12345678Z</text>",
    );
    const png = await readFile(join(final, "entregables", "grafico.png"));
    expect([...png]).toEqual([0x89, 0x50, 0x4e, 0x47, 0, 255]);
    expect(await text("r-final", "entregables", "plan.pdf")).toBe("%PDF-1.4 [PERSONA_1]");
    const word = readZip(await readFile(join(final, "entregables", "informe_Marta Gil Ruiz.docx")));
    const xml = word.find((e) => e.name === "word/document.xml")?.data.toString() ?? "";
    expect(xml.replace(/<[^>]+>/gu, "")).toBe("Contrato de Marta Gil Ruiz con DNI 12345678Z.");

    const byName = new Map(
      results.map((r) => [r.source.replaceAll("\\", "/").split("r-ia/")[1], r]),
    );
    expect(byName.get("informe_PERSONA_1.md")).toMatchObject({
      restored: 3,
      unknown: ["[PERSONA_9]"],
      missing: ["[FALTA: la dirección]"],
    });
    expect(byName.get("entregables/plan.pdf")?.copied).toContain("PDF");
    expect(byName.get("entregables/grafico.png")?.copied).toBe("not text");
    expect(
      results.some((r) => r.source.endsWith("ANTIFAZ.md") || r.source.endsWith(".vault")),
    ).toBe(false);
  });

  it("reports what needs a person", async () => {
    lines.length = 0;
    const results = await restoreFolder(vault, ia, join(root, "r-final-2"), io);
    lines.length = 0;
    reportRestored(results, io);
    const out = lines.join("\n");
    expect(out).toContain("[PERSONA_9] is not in the vault");
    expect(out).toContain("[FALTA: la dirección]");
    expect(out).toContain("copied as it is: PDF text cannot be restored");
    expect(out).toMatch(/\d+ files, \d+ markers restored\./u);
    expect(out).toContain("1 gaps the AI could not fill");
  });

  it("restores a single file and restores the folder names too", async () => {
    await put("s/informe_PERSONA_1.antifaz.md", "[PERSONA_1]");
    const name = restoredName(vault, "s/informe_PERSONA_1.antifaz.md");
    expect(name).toBe("informe_Marta Gil Ruiz.restored.md");
    const r = await restoreFile(
      vault,
      join(root, "s", "informe_PERSONA_1.antifaz.md"),
      join(root, "s-out", name),
    );
    expect(r.restored).toBe(1);
    expect(await readdir(join(root, "s-out"))).toEqual([name]);
    await put("r-ia/PERSONA_1 caso/a.txt", "[PERSONA_1]");
    const again = await restoreFolder(vault, ia, join(root, "r-final-3"), io);
    expect(again.some((x) => x.target.includes("Marta Gil Ruiz caso"))).toBe(true);
  });
});

describe("restoring with a vault that did not mask the folder", () => {
  it("stops unless forced, and has nothing to compare in guides from before ids", async () => {
    const masking = new Vault();
    masking.register("PERSONA", "Ioana Popescu");
    const other = new Vault();
    other.register("PERSONA", "Marta Gil Ruiz");
    await put("wv/ANTIFAZ.md", guideText(masking, new Set()));
    await put("wv/nota.txt", "Para [PERSONA_1].");
    const from = join(root, "wv");
    expect(guideVaultId(guideText(masking, new Set()))).toBe(masking.id);

    await expect(restoreFolder(other, from, join(root, "wv-out"), io)).rejects.toThrow(
      WrongVaultError,
    );
    await expect(readFile(join(root, "wv-out", "nota.txt"))).rejects.toThrow();

    lines.length = 0;
    await restoreFolder(other, from, join(root, "wv-force"), io, true);
    expect(lines.join("\n")).toContain("another vault");
    expect(await text("wv-force", "nota.txt")).toBe("Para Marta Gil Ruiz.");

    await restoreFolder(masking, from, join(root, "wv-ok"), io);
    expect(await text("wv-ok", "nota.txt")).toBe("Para Ioana Popescu.");

    await put("old/ANTIFAZ.md", `${GUIDE_MARK}\n# Cómo trabajar\n`);
    await put("old/nota.txt", "Para [PERSONA_1].");
    await restoreFolder(other, join(root, "old"), join(root, "old-out"), io);
    expect(await text("old-out", "nota.txt")).toBe("Para Marta Gil Ruiz.");
  });
});

describe("restored names stay inside the output folder", () => {
  it("skips a file whose restored name would climb out", async () => {
    const v = new Vault();
    v.register("EMAIL", "..");
    await put("esc/EMAIL_1/a.txt", "x");
    await put("esc/ok.txt", "y");
    lines.length = 0;
    const results = await restoreFolder(v, join(root, "esc"), join(root, "esc-out"), io);
    expect(results.map((r) => r.target)).toEqual([join(root, "esc-out", "ok.txt")]);
    expect(lines.join("\n")).toContain("would leave");
  });
});
