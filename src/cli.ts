#!/usr/bin/env node
// antifaz command line. Commands have Spanish aliases: anonimizar, restaurar, tabla, excluir, agregar.

import { readFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { Masker, type MaskOptions } from "./engine/masker.ts";
import { SUPPORTED } from "./formats/files.ts";
import { exportTable, rows } from "./table/export.ts";
import { VaultError } from "./vault/crypto.ts";
import { Vault } from "./vault/vault.ts";
import { serve } from "./web/server.ts";
import { writeGuide } from "./workspace/guide.ts";
import {
  collectJobs,
  type Io,
  maskJobs,
  type Restored,
  reportRestored,
  restoredName,
  restoreFile,
  restoreFolder,
} from "./workspace/tree.ts";

const VERSION = (
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
    version: string;
  }
).version;

const HELP = `antifaz ${VERSION} — put a mask on your documents before you give them to an AI

Usage:
  antifaz mask <files or folders…>   mask documents; a folder keeps its structure (alias: anonimizar)
  antifaz text                       mask stdin to stdout  (alias: texto)
  antifaz unmask <files, folders or -> put the real values back, in contents and names (alias: restaurar)
  antifaz table [-o file]            show or export the equivalence table (alias: tabla)
  antifaz exclude <MARKER…>          mark false positives, e.g. PERSONA_7 (alias: excluir)
  antifaz add <term…> --type T       always mask a term, e.g. a client or project (alias: agregar)
  antifaz ui                         local web interface on 127.0.0.1 (alias: web)

Options:
  -v, --vault <file>     vault file (default: antifaz.vault, or $ANTIFAZ_VAULT)
  -o, --out <path>       output folder (mask, unmask) or table file (table)
  -t, --table <file>     with mask: also export the table (.xlsx .csv .html .md .json)
  -c, --config <file>    JSON config (default: ./antifaz.json if present)
      --guide <name>     with mask on a folder: instructions for the AI (default ANTIFAZ.md)
      --no-guide         do not write them
      --force            with unmask on a folder: restore even if another vault masked it
      --type <TYPE>      with add: marker type (default ORGANIZACION)
      --no-encrypt       keep the vault in plain JSON (tests only)
      --port <n>         with ui (default 8765)
  -h, --help             this help

Work with an AI on a folder:
  antifaz mask ./case -o ./case-ai        masked copy, same structure; let the AI work in it
  antifaz unmask ./case-ai -o ./case-final   everything it made, with the real values back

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

const GUIDE_FILE = "ANTIFAZ.md";

const io: Io = {
  log: (line) => void process.stdout.write(`${line}\n`),
  warn: (line) => void process.stderr.write(`${line}\n`),
};

async function mask(paths: string[], flags: Flags): Promise<void> {
  const vault = await openVault(flags);
  const masker = new Masker(vault, await loadOptions(flags));
  const out = typeof flags.out === "string" ? flags.out : "masked";
  const guide = typeof flags.guide === "string" ? flags.guide : GUIDE_FILE;
  const { jobs, folders, skipped } = await collectJobs(paths, out, guide, io);
  if (jobs.length === 0) throw new Error("No supported files to mask.");
  const summary = await maskJobs(masker, jobs, out, io);
  if (folders > 0 && !flags["no-guide"])
    await writeGuide(vault, out, guide, new Set(summary.documents));
  await vault.save();
  if (skipped.size > 0)
    io.warn(
      `\nNot copied, antifaz cannot mask them: ${[...skipped].map(([e, n]) => `${e} ×${n}`).join(", ")}`,
    );
  io.log(`\nVault: ${vault.path} (${vault.entities.length} entities, id ${vault.id})`);
  if (typeof flags.table === "string") io.log(`Table: ${await exportTable(vault, flags.table)}`);
  if (folders > 0 && !flags["no-guide"])
    io.log(`Tell your AI tool to read ${join(out, guide)} first.`);
  io.log(
    "Review the table (antifaz table) before sharing; mark false positives with antifaz exclude.",
  );
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function unmask(paths: string[], flags: Flags): Promise<void> {
  const vault = await openVault(flags);
  if (paths.length === 0 || paths[0] === "-") {
    const { text, unknown } = vault.restore(await readStdin());
    process.stdout.write(text);
    if (unknown.length > 0)
      io.warn(`\n! Markers not in the vault, left as they are: ${unknown.join(" ")}`);
    return;
  }
  const out = typeof flags.out === "string" ? flags.out : "restored";
  const results: Restored[] = [];
  for (const path of paths) {
    const s = await stat(path).catch(() => null);
    if (!s) io.warn(`  ! not found: ${path}`);
    else if (s.isDirectory())
      results.push(...(await restoreFolder(vault, path, out, io, flags.force === true)));
    else results.push(await restoreFile(vault, path, join(out, restoredName(vault, path))));
  }
  reportRestored(results, io);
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
      guide: { type: "string" },
      "no-guide": { type: "boolean" },
      force: { type: "boolean" },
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
