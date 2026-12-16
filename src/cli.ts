#!/usr/bin/env node
// antifaz command line. Commands have Spanish aliases: anonimizar, restaurar, tabla, excluir, agregar.

import { readFileSync } from "node:fs";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { parseArgs } from "node:util";
import { Masker, type MaskOptions } from "./engine/masker.ts";
import { outputPath, processFile, SUPPORTED } from "./formats/files.ts";
import { exportTable, rows } from "./table/export.ts";
import { VaultError } from "./vault/crypto.ts";
import { Vault } from "./vault/vault.ts";
import { serve } from "./web/server.ts";

const VERSION = (
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
    version: string;
  }
).version;

const HELP = `antifaz ${VERSION} — put a mask on your documents before you give them to an AI

Usage:
  antifaz mask <files or folders…>   mask documents        (alias: anonimizar)
  antifaz text                       mask stdin to stdout  (alias: texto)
  antifaz unmask <files…|->          put the real values back into an AI answer (alias: restaurar)
  antifaz table [-o file]            show or export the equivalence table (alias: tabla)
  antifaz exclude <MARKER…>          mark false positives, e.g. PERSONA_7 (alias: excluir)
  antifaz add <term…> --type T       always mask a term, e.g. a client or project (alias: agregar)
  antifaz ui                         local web interface on 127.0.0.1 (alias: web)

Options:
  -v, --vault <file>     vault file (default: antifaz.vault, or $ANTIFAZ_VAULT)
  -o, --out <path>       output folder (mask, unmask) or table file (table)
  -t, --table <file>     with mask: also export the table (.xlsx .csv .html .md .json)
  -c, --config <file>    JSON config (default: ./antifaz.json if present)
      --type <TYPE>      with add: marker type (default ORGANIZACION)
      --no-encrypt       keep the vault in plain JSON (tests only)
      --port <n>         with ui (default 8765)
  -h, --help             this help

The vault passphrase is asked once, or read from $ANTIFAZ_PASSPHRASE.
Formats: ${[...SUPPORTED].join(" ")}`;

const ALIASES: Record<string, string> = {
  anonimizar: "mask",
  restaurar: "unmask",
  tabla: "table",
  excluir: "exclude",
  agregar: "add",
  texto: "text",
  web: "ui",
};

type Flags = Record<string, string | boolean | undefined>;

/** What one key does to a hidden answer: "done", "cancel", or the new value. */
function typeKey(value: string, ch: string): string | "done" | "cancel" {
  if (ch === "\r" || ch === "\n") return "done";
  if (ch === "\u0003") return "cancel";
  return ch === "\u007f" ? value.slice(0, -1) : value + ch;
}

async function askHidden(prompt: string): Promise<string> {
  const { stdin, stderr } = process;
  stderr.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  let value = "";
  return new Promise((resolve, reject) => {
    // Enter finishes, Ctrl+C cancels, Backspace deletes; nothing is echoed.
    const onData = (chunk: Buffer): void => {
      for (const ch of chunk.toString("utf8")) {
        const next = typeKey(value, ch);
        if (next !== "done" && next !== "cancel") {
          value = next;
          continue;
        }
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stderr.write("\n");
        if (next === "done") resolve(value);
        else reject(new Error("Cancelled."));
        return;
      }
    };
    stdin.on("data", onData);
  });
}

async function passphrase(flags: Flags, isNew: boolean): Promise<string | null> {
  if (flags["no-encrypt"]) return null;
  const env = process.env.ANTIFAZ_PASSPHRASE;
  if (env) return env;
  if (!process.stdin.isTTY)
    throw new VaultError("No passphrase: set ANTIFAZ_PASSPHRASE or run in a terminal.");
  if (!isNew) return askHidden("Vault passphrase: ");
  process.stderr.write(`Creating a new encrypted vault: ${flags.vault}\n`);
  const a = await askHidden("New passphrase: ");
  const b = await askHidden("Repeat it: ");
  if (!a || a !== b) throw new VaultError("The passphrases do not match.");
  return a;
}

async function openVault(flags: Flags): Promise<Vault> {
  const path = String(flags.vault);
  const exists = await stat(path).then(
    () => true,
    () => false,
  );
  return Vault.open(path, await passphrase(flags, !exists));
}

async function loadOptions(flags: Flags): Promise<MaskOptions> {
  const path = typeof flags.config === "string" ? flags.config : "antifaz.json";
  const raw = await readFile(path, "utf8").catch((e: NodeJS.ErrnoException) => {
    if (flags.config) throw e;
    return null;
  });
  return raw ? (JSON.parse(raw) as MaskOptions) : {};
}

async function expand(paths: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const p of paths) {
    const s = await stat(p).catch(() => null);
    if (!s) process.stderr.write(`  ! not found: ${p}\n`);
    else if (s.isFile()) out.push(p);
    else {
      for (const name of (await readdir(p, { recursive: true })).sort()) {
        const full = join(p, name);
        const isNew = /\.(antifaz|restaurado)\./u.test(name);
        if (!isNew && SUPPORTED.has(extname(name).toLowerCase()) && (await stat(full)).isFile())
          out.push(full);
      }
    }
  }
  return out;
}

/** Masks one file and returns what it replaced, e.g. "PERSONA 3, DNI 1". */
async function maskFile(masker: Masker, file: string, out: string): Promise<string> {
  const { vault } = masker;
  const doc = basename(file);
  const before = new Map(vault.entities.map((e) => [e.id, e.documents[doc] ?? 0]));
  await processFile(file, out, (text, header) => masker.replacements(text, doc, header));
  const byType = new Map<string, number>();
  for (const e of vault.entities) {
    const n = (e.documents[doc] ?? 0) - (before.get(e.id) ?? 0);
    if (n > 0) byType.set(e.type, (byType.get(e.type) ?? 0) + n);
  }
  return [...byType]
    .sort((a, b) => b[1] - a[1])
    .map(([t, n]) => `${t} ${n}`)
    .join(", ");
}

/**
 * First pass over every file, only to fill the vault: a name that is only recognisable in the
 * third document ("Arrendataria: Ioana Popescu") is then also masked in the first one.
 */
async function learn(masker: Masker, list: string[], dir: string): Promise<void> {
  const counts = masker.vault.entities.map((e) => ({ ...e.documents }));
  for (const file of list)
    await maskFile(masker, file, outputPath(file, dir, ".antifaz")).catch(() => undefined);
  for (const e of masker.vault.entities) {
    for (const file of list) e.documents[basename(file)] = counts[e.id]?.[basename(file)] ?? 0;
  }
}

async function mask(files: string[], flags: Flags): Promise<void> {
  const vault = await openVault(flags);
  const masker = new Masker(vault, await loadOptions(flags));
  const list = await expand(files);
  if (list.length === 0) throw new Error("No supported files to mask.");
  const dir = typeof flags.out === "string" ? flags.out : "enmascarados";
  await mkdir(dir, { recursive: true });
  if (list.length > 1) await learn(masker, list, dir);
  for (const file of list) {
    const out = outputPath(file, dir, ".antifaz");
    try {
      const summary = await maskFile(masker, file, out);
      process.stdout.write(`  ✓ ${file} → ${out}\n      ${summary || "nothing sensitive found"}\n`);
    } catch (e) {
      process.stderr.write(`  ✗ ${file}: ${(e as Error).message}\n`);
    }
  }
  await vault.save();
  process.stdout.write(`\nVault: ${vault.path} (${vault.entities.length} entities)\n`);
  if (typeof flags.table === "string")
    process.stdout.write(`Table: ${await exportTable(vault, flags.table)}\n`);
  process.stdout.write(
    "Review the table (antifaz table) before sharing; mark false positives with antifaz exclude.\n",
  );
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function unmask(files: string[], flags: Flags): Promise<void> {
  const vault = await openVault(flags);
  if (files.length === 0 || files[0] === "-") {
    process.stdout.write(vault.restore(await readStdin()).text);
    return;
  }
  const dir = typeof flags.out === "string" ? flags.out : "restaurados";
  await mkdir(dir, { recursive: true });
  for (const file of await expand(files)) {
    let count = 0;
    const out = outputPath(file.replace(".antifaz.", "."), dir, ".restaurado");
    await processFile(file, out, (text) => {
      const reps = vault.restorations(text);
      count += reps.length;
      return reps;
    });
    process.stdout.write(`  ✓ ${file} → ${out} (${count} markers restored)\n`);
  }
}

async function table(flags: Flags): Promise<void> {
  const vault = await openVault(flags);
  if (typeof flags.out === "string") {
    process.stdout.write(
      `Table: ${await exportTable(vault, flags.out)}\n⚠️  It holds the real values: keep it safe.\n`,
    );
    return;
  }
  for (const r of rows(vault)) {
    const extra = [r.variants && `also: ${r.variants}`, r.note && `[${r.note}]`]
      .filter(Boolean)
      .join("  ");
    process.stdout.write(`${r.marker.padEnd(24)} ${r.type.padEnd(18)} ${r.value}  ${extra}\n`);
  }
}

async function run(argv: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      vault: { type: "string", short: "v", default: process.env.ANTIFAZ_VAULT || "antifaz.vault" },
      out: { type: "string", short: "o" },
      table: { type: "string", short: "t" },
      config: { type: "string", short: "c" },
      type: { type: "string", default: "ORGANIZACION" },
      "no-encrypt": { type: "boolean" },
      port: { type: "string", default: "8765" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean" },
    },
  });
  const [rawCommand, ...args] = positionals;
  const command = ALIASES[rawCommand ?? ""] ?? rawCommand;
  const flags = values as Flags;
  if (values.version) return void process.stdout.write(`${VERSION}\n`);
  if (values.help || !command) return void process.stdout.write(`${HELP}\n`);
  switch (command) {
    case "mask":
      return mask(args, flags);
    case "text": {
      const vault = await openVault(flags);
      const masker = new Masker(vault, await loadOptions(flags));
      process.stdout.write(masker.mask(await readStdin(), "(texto)").text);
      return vault.save();
    }
    case "unmask":
      return unmask(args, flags);
    case "table":
      return table(flags);
    case "exclude": {
      const vault = await openVault(flags);
      for (const m of args)
        process.stdout.write(`  ✓ ${vault.exclude(m).marker} will not be masked again\n`);
      await vault.save();
      return void process.stdout.write("Run antifaz mask again to regenerate the documents.\n");
    }
    case "add": {
      const vault = await openVault(flags);
      for (const term of args) vault.addAlways(term, String(flags.type));
      await vault.save();
      return void process.stdout.write(
        `  ✓ always masked as ${String(flags.type).toUpperCase()}: ${args.join(", ")}\n`,
      );
    }
    case "ui": {
      const vault = await openVault(flags);
      return serve(new Masker(vault, await loadOptions(flags)), Number(flags.port));
    }
    default:
      throw new Error(`Unknown command: ${rawCommand}. Run antifaz --help.`);
  }
}

run(process.argv.slice(2)).catch((e: Error) => {
  process.stderr.write(`Error: ${e.message}\n`);
  process.exit(1);
});
