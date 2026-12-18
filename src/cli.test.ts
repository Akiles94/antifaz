// End to end: the real CLI in a child process, on real files in a temporary folder.

import { execFile, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterAll, describe, expect, it } from "vitest";
import { docx } from "./formats/testing/fixtures.ts";
import { readZip } from "./formats/zip.ts";

const CLI = resolve(import.meta.dirname, "cli.ts");
const dir = await mkdtemp(join(tmpdir(), "antifaz-cli-"));
const env = { ...process.env, ANTIFAZ_PASSPHRASE: "una frase larga de prueba", ANTIFAZ_VAULT: "" };
afterAll(() => rm(dir, { recursive: true, force: true }));

async function antifaz(
  args: string[],
  input?: string,
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((done) => {
    const child = execFile(
      process.execPath,
      [CLI, ...args],
      { cwd: dir, env },
      (error, stdout, stderr) =>
        done({ stdout, stderr, code: error ? Number(error.code ?? 1) : 0 }),
    );
    child.stdin?.end(input ?? "");
  });
}

describe("antifaz CLI", () => {
  it("prints help and version", async () => {
    expect((await antifaz(["--help"])).stdout).toContain("antifaz mask");
    expect((await antifaz(["--version"])).stdout).toMatch(/^\d+\.\d+\.\d+/u);
    expect((await antifaz(["volar"])).stderr).toContain("Unknown command");
  });

  it("masks a folder, keeps one vault and restores the AI's answer", async () => {
    await mkdir(join(dir, "docs"));
    await writeFile(
      join(dir, "docs", "contrato.txt"),
      "Arrendataria: Ioana Popescu, NIE X1234567L, tel. 612 345 678.",
    );
    await writeFile(
      join(dir, "docs", "chat.md"),
      "Ioana Popescu dice que pagará. Llamar al 612-34-56-78.",
    );
    await writeFile(join(dir, "docs", "informe.docx"), docx());

    const run = await antifaz(["anonimizar", "docs", "-t", "tabla.csv"]);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Table: tabla.csv");
    const contrato = await readFile(join(dir, "masked", "contrato.txt"), "utf8");
    const chat = await readFile(join(dir, "masked", "chat.md"), "utf8");
    expect(contrato).toBe("Arrendataria: [PERSONA_1], NIE [NIE_1], tel. [TELEFONO_1].");
    expect(chat).toBe("[PERSONA_1] dice que pagará. Llamar al [TELEFONO_1].");
    const word = readZip(await readFile(join(dir, "masked", "informe.docx")));
    expect(word.find((e) => e.name === "word/document.xml")?.data.toString()).not.toContain(
      "Cordero",
    );

    const vault = await readFile(join(dir, "antifaz.vault"));
    expect(vault.toString("latin1")).not.toContain("Popescu");
    expect(await readFile(join(dir, "tabla.csv"), "utf8")).toContain("Ioana Popescu");

    const answer = await antifaz(["unmask"], "Recomiendo enviar burofax a [PERSONA_1] (NIE_1).");
    expect(answer.stdout).toBe("Recomiendo enviar burofax a Ioana Popescu (X1234567L).");

    await antifaz(["restaurar", join("masked", "chat.md")]);
    expect(await readFile(join(dir, "restored", "chat.restored.md"), "utf8")).toBe(
      "Ioana Popescu dice que pagará. Llamar al 612-34-56-78.",
    );
  });

  it("works with an AI on a folder: mask, let it create files, restore everything", async () => {
    const vault = join(dir, "flujo.vault");
    await mkdir(join(dir, "caso", "anexos"), { recursive: true });
    await writeFile(
      join(dir, "caso", "contrato.txt"),
      "Arrendataria: Ioana Popescu, NIE X1234567L, tel. 612 345 678. Ioana firmó ayer.",
    );
    await writeFile(join(dir, "caso", "anexos", "Ioana Popescu.md"), "Nota sobre Ioana Popescu.");
    await writeFile(join(dir, "caso", "foto.png"), Buffer.from([1, 2, 3]));

    const masked = await antifaz(["anonimizar", "caso", "-o", "caso-ia", "-v", vault]);
    expect(masked.code).toBe(0);
    expect(masked.stderr).toContain(".png ×1");
    expect(masked.stdout).toContain(join("caso-ia", "ANTIFAZ.md"));
    expect(await readFile(join(dir, "caso-ia", "contrato.txt"), "utf8")).toBe(
      "Arrendataria: [PERSONA_1], NIE [NIE_1], tel. [TELEFONO_1]. [PERSONA_1] firmó ayer.",
    );
    expect(await readFile(join(dir, "caso-ia", "anexos", "PERSONA_1.md"), "utf8")).toBe(
      "Nota sobre [PERSONA_1].",
    );
    const guide = await readFile(join(dir, "caso-ia", "ANTIFAZ.md"), "utf8");
    expect(guide).toContain("PERSONA ×1");
    expect(guide).not.toContain("Popescu");

    // The AI works in the masked folder: new files, in several formats, with sloppy markers.
    await mkdir(join(dir, "caso-ia", "entregables"));
    await writeFile(
      join(dir, "caso-ia", "entregables", "burofax_PERSONA_1.md"),
      "Estimada \\[PERSONA_1\\]: ...\nNIE_1, tel. [TELEFONO_1]. Cc: [PERSONA_4]\n[FALTA: el importe]",
    );
    await writeFile(join(dir, "caso-ia", "entregables", "grafico.png"), Buffer.from([9, 8, 7]));

    const restored = await antifaz(["restaurar", "caso-ia", "-o", "caso-final", "-v", vault]);
    expect(restored.code).toBe(0);
    expect(restored.stdout).toMatch(/\d+ files, 8 markers restored\./u);
    expect(restored.stderr).toContain("[PERSONA_4] is not in the vault");
    expect(restored.stderr).toContain("[FALTA: el importe]");
    expect(await readFile(join(dir, "caso-final", "contrato.txt"), "utf8")).toBe(
      "Arrendataria: Ioana Popescu, NIE X1234567L, tel. 612 345 678. Ioana Popescu firmó ayer.",
    );
    expect(await readFile(join(dir, "caso-final", "anexos", "Ioana Popescu.md"), "utf8")).toBe(
      "Nota sobre Ioana Popescu.",
    );
    expect(
      await readFile(join(dir, "caso-final", "entregables", "burofax_Ioana Popescu.md"), "utf8"),
    ).toBe(
      "Estimada Ioana Popescu: ...\nX1234567L, tel. 612 345 678. Cc: [PERSONA_4]\n[FALTA: el importe]",
    );
    expect([...(await readFile(join(dir, "caso-final", "entregables", "grafico.png")))]).toEqual([
      9, 8, 7,
    ]);
    await expect(readFile(join(dir, "caso-final", "ANTIFAZ.md"))).rejects.toThrow();

    // Same masked folder again with --no-guide: nothing new is written.
    await rm(join(dir, "caso-ia", "ANTIFAZ.md"));
    await antifaz(["anonimizar", "caso", "-o", "caso-ia", "-v", vault, "--no-guide"]);
    await expect(readFile(join(dir, "caso-ia", "ANTIFAZ.md"))).rejects.toThrow();
  });

  it("refuses to restore a folder with another vault unless --force", async () => {
    await mkdir(join(dir, "wv"));
    await writeFile(join(dir, "wv", "a.txt"), "Escribe a Ioana Popescu.");
    const first = await antifaz(["anonimizar", "wv", "-o", "wv-ia", "-v", "uno.vault"]);
    expect(first.stdout).toMatch(/id [0-9a-f]{12}/u);
    await writeFile(join(dir, "otra.txt"), "Escribe a Marta Gil Ruiz.");
    await antifaz(["anonimizar", "otra.txt", "-o", "otra-ia", "-v", "dos.vault"]);

    const wrong = await antifaz(["restaurar", "wv-ia", "-o", "wv-out", "-v", "dos.vault"]);
    expect(wrong.code).toBe(1);
    expect(wrong.stderr).toContain("another vault");
    await expect(readFile(join(dir, "wv-out", "a.txt"))).rejects.toThrow();

    const forced = await antifaz(["unmask", "wv-ia", "-o", "wv-out", "-v", "dos.vault", "--force"]);
    expect(forced.code).toBe(0);
    expect(await readFile(join(dir, "wv-out", "a.txt"), "utf8")).toBe("Escribe a Marta Gil Ruiz.");

    await antifaz(["restaurar", "wv-ia", "-o", "wv-ok", "-v", "uno.vault"]);
    expect(await readFile(join(dir, "wv-ok", "a.txt"), "utf8")).toBe("Escribe a Ioana Popescu.");
  });

  it("masks stdin, adds terms, excludes false positives and lists the table", async () => {
    await antifaz(["add", "Operación Tritón", "--type", "proyecto"]);
    const masked = await antifaz(["texto"], "La Operación Tritón la lleva Ioana Popescu.");
    expect(masked.stdout).toBe("La [PROYECTO_1] la lleva [PERSONA_1].");
    expect((await antifaz(["exclude", "PROYECTO_1"])).stdout).toContain("[PROYECTO_1]");
    expect((await antifaz(["text"], "La Operación Tritón sigue.")).stdout).toBe(
      "La Operación Tritón sigue.",
    );
    const table = (await antifaz(["tabla"])).stdout;
    expect(table).toMatch(/\[PERSONA_1\]\s+PERSONA\s+Ioana Popescu/u);
  });

  it("refuses a wrong passphrase", async () => {
    const child = promisify(execFile)(process.execPath, [CLI, "table"], {
      cwd: dir,
      env: { ...env, ANTIFAZ_PASSPHRASE: "otra" },
    });
    await expect(child).rejects.toMatchObject({ stderr: expect.stringMatching(/^Error: /u) });
  });

  it("serves the web UI on localhost only, behind a token", async () => {
    const child = spawn(process.execPath, [CLI, "ui", "--port", "0"], { cwd: dir, env });
    try {
      const url = await new Promise<string>((ok, fail) => {
        child.stdout.on("data", (d: Buffer) => {
          const m = /http:\/\/\S+/u.exec(d.toString());
          if (m) ok(m[0]);
        });
        child.on("exit", () => fail(new Error("ui exited")));
      });
      const page = await fetch(url);
      expect(page.headers.get("content-security-policy")).toContain("default-src 'self'");
      expect(await page.text()).toContain("<html");
      expect((await fetch(url.replace(/\?t=.*/u, "?t=nope"))).status).toBe(403);
      // biome-ignore lint/suspicious/noExplicitAny: test reads loosely shaped JSON answers
      type Json = any;
      const api = (path: string, body: object): Promise<Json> =>
        fetch(url.replace("/?", `${path}?`), { method: "POST", body: JSON.stringify(body) }).then(
          (r) => r.json(),
        );
      const masked = await api("/api/mask", { text: "Escribe a Ioana Popescu" });
      expect(masked.text).toBe("Escribe a [PERSONA_1]");
      expect((await api("/api/unmask", { text: masked.text })).text).toBe(
        "Escribe a Ioana Popescu",
      );
      expect((await api("/api/table", {})).rows.length).toBeGreaterThan(0);
      const file = await api("/api/file", {
        name: "nota.txt",
        mode: "mask",
        data: Buffer.from("DNI 12345678Z").toString("base64"),
      });
      expect(Buffer.from(file.data, "base64").toString()).toBe("DNI [DNI_1]");
      const answer = await api("/api/unmask", { text: "[PERSONA_1] y [PERSONA_9]" });
      expect(answer.text).toBe("Ioana Popescu y [PERSONA_9]");
      expect(answer.unknown).toEqual(["[PERSONA_9]"]);
      const back = await api("/api/file", {
        name: "informe_PERSONA_1.antifaz.md",
        mode: "unmask",
        data: Buffer.from("Para [PERSONA_1] y [PERSONA_9]").toString("base64"),
      });
      expect(back.name).toBe("informe_Ioana Popescu.restored.md");
      expect(Buffer.from(back.data, "base64").toString()).toBe("Para Ioana Popescu y [PERSONA_9]");
      expect(back.summary).toContain("[PERSONA_9]");
      expect((await api("/api/nada", {})).error).toBeTruthy();
    } finally {
      child.kill();
    }
  });
});
