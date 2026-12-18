// Working on a folder with an AI. The folder is masked into a mirror with the same structure (and
// masked file names); the AI reads and writes there; the mirror is restored into a final folder
// with every marker back to its real value, in file contents and in file names.

import { copyFile, mkdir, readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import type { Masker } from "../engine/masker.ts";
import {
  convertFile,
  modeOf,
  outputName,
  outputPath,
  processFile,
  SUPPORTED,
} from "../formats/files.ts";
import { applyReplacements, type Vault } from "../vault/vault.ts";
import { GUIDE_MARK, guideVaultId } from "./guide.ts";

export interface Io {
  log(line: string): void;
  warn(line: string): void;
}

/** A file to mask. With `rel`, it comes from a folder and keeps its place in the mirror. */
export interface Job {
  path: string;
  document: string;
  rel?: string;
}

const SKIP_DIRS = new Set([".git", "node_modules", "__pycache__", ".venv"]);
const NAMES = "(nombres de archivo)";
const MISSING = /\[FALTA:[^\]\n]*\]/gu;

const byName = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name);

/** Every file under `root` (sorted, relative to it), but not dependency folders or `exclude`. */
export async function walk(root: string, exclude: readonly string[] = []): Promise<string[]> {
  const skip = new Set(exclude.map((p) => resolve(p)));
  const out: string[] = [];
  const visit = async (dir: string): Promise<void> => {
    for (const d of (await readdir(dir, { withFileTypes: true })).sort(byName)) {
      const full = join(dir, d.name);
      if (skip.has(resolve(full))) continue;
      if (d.isDirectory()) {
        if (!SKIP_DIRS.has(d.name)) await visit(full);
      } else if (d.isFile()) {
        out.push(relative(root, full));
      }
    }
  };
  await visit(root);
  return out;
}

export interface Collected {
  jobs: Job[];
  folders: number;
  /** Extension → how many files of that kind antifaz cannot mask and so did not copy. */
  skipped: Map<string, number>;
}

/** The files of one folder that can be masked; the others are counted in `skipped`. */
async function addFolder(
  found: Collected,
  root: string,
  out: string,
  guide: string,
  prefix: string,
): Promise<void> {
  for (const rel of await walk(root, [out])) {
    const ext = extname(rel).toLowerCase();
    if (basename(rel) === guide) continue;
    if (SUPPORTED.has(ext)) {
      const inMirror = join(prefix, rel);
      found.jobs.push({
        path: join(root, rel),
        rel: inMirror,
        document: inMirror.split(sep).join("/"),
      });
    } else {
      const kind = ext || "(no extension)";
      found.skipped.set(kind, (found.skipped.get(kind) ?? 0) + 1);
    }
  }
}

/** The files to mask: single files as they are, folders with their structure. */
export async function collectJobs(
  paths: string[],
  out: string,
  guide: string,
  io: Io,
): Promise<Collected> {
  const looked = await Promise.all(
    paths.map(async (path) => ({ path, info: await stat(path).catch(() => null) })),
  );
  const folders = looked.filter((l) => l.info?.isDirectory()).length;
  const found: Collected = { jobs: [], folders, skipped: new Map() };
  for (const { path, info } of looked) {
    if (!info) io.warn(`  ! not found: ${path}`);
    else if (info.isFile()) found.jobs.push({ path, document: basename(path) });
    // With several folders, each keeps its own name so equal file names do not collide.
    else await addFolder(found, path, out, guide, folders > 1 ? basename(resolve(path)) : "");
  }
  return found;
}

/** One path segment with its sensitive words replaced by markers without brackets. */
function maskSegment(masker: Masker, segment: string, isFile: boolean): string {
  const ext = isFile ? extname(segment) : "";
  const stem = ext ? segment.slice(0, -ext.length) : segment;
  // "Contrato_Ioana_Popescu": underscores read as spaces, same length, so positions still fit.
  const reps = masker.replacements(stem.replaceAll("_", " "), NAMES);
  const bare = reps.map(([start, end, marker]) => [start, end, marker.slice(1, -1)] as const);
  return applyReplacements(stem, bare) + ext;
}

/** The path of a file inside the mirror: every folder and file name masked, PDFs as .txt. */
function maskedPath(masker: Masker, rel: string, taken: Set<string>): string {
  const parts = rel.split(sep);
  const last = parts.pop() ?? "";
  const folders = parts.map((p) => maskSegment(masker, p, false));
  const ext = extname(last);
  const name = outputName(maskSegment(masker, last, true));
  let candidate = join(...folders, name);
  for (let n = 2; taken.has(candidate.toLowerCase()); n++)
    candidate = join(...folders, `${name.slice(0, name.length - ext.length)} (${n})${ext}`);
  taken.add(candidate.toLowerCase());
  return candidate;
}

/** "PERSONA 3, DNI 1": what a file added to the vault. */
function summarise(vault: Vault, before: Map<number, number>, document: string): string {
  const byType = new Map<string, number>();
  for (const e of vault.entities) {
    const n = (e.documents[document] ?? 0) - (before.get(e.id) ?? 0);
    if (n > 0) byType.set(e.type, (byType.get(e.type) ?? 0) + n);
  }
  return [...byType]
    .sort((a, b) => b[1] - a[1])
    .map(([type, n]) => `${type} ${n}`)
    .join(", ");
}

/**
 * First pass over every file, writing nothing: a name that is only recognisable in the third
 * document ("Arrendataria: Ioana Popescu") is then also masked in the first one.
 */
async function learn(masker: Masker, jobs: Job[]): Promise<void> {
  const snapshot = masker.vault.snapshotCounts();
  for (const job of jobs) {
    const replace = (text: string, header?: string) =>
      masker.replacements(text, job.document, header);
    await convertFile(job.path, replace).catch(() => undefined);
  }
  masker.vault.resetCounts(snapshot);
}

export interface MaskSummary {
  done: number;
  failed: number;
  /** The documents that were masked, to describe their markers in the guide. */
  documents: string[];
}

/** Masks every job into `out`: folders keep their structure, single files get ".antifaz". */
export async function maskJobs(
  masker: Masker,
  jobs: Job[],
  out: string,
  io: Io,
): Promise<MaskSummary> {
  const { vault } = masker;
  if (jobs.length > 1) await learn(masker, jobs);
  await mkdir(out, { recursive: true });
  const taken = new Set<string>();
  const summary: MaskSummary = { done: 0, failed: 0, documents: [] };
  for (const job of jobs) {
    const target =
      job.rel === undefined
        ? outputPath(job.path, out, ".antifaz")
        : join(out, maskedPath(masker, job.rel, taken));
    const before = new Map(vault.entities.map((e) => [e.id, e.documents[job.document] ?? 0]));
    try {
      await mkdir(dirname(target), { recursive: true });
      await processFile(job.path, target, (text, header) =>
        masker.replacements(text, job.document, header),
      );
      const found = summarise(vault, before, job.document) || "nothing sensitive found";
      io.log(`  ✓ ${job.path} → ${target}\n      ${found}`);
      summary.done++;
      summary.documents.push(job.document);
    } catch (e) {
      io.warn(`  ✗ ${job.path}: ${(e as Error).message}`);
      summary.failed++;
    }
  }
  return summary;
}

export interface Restored {
  source: string;
  target: string;
  /** Markers put back to their real value. */
  restored: number;
  /** Markers that look like ours but are not in the vault: the AI made them up. */
  unknown: string[];
  /** What the AI marked as missing, "[FALTA: la dirección]": data only the user can fill in. */
  missing: string[];
  /** Copied as it was, with the reason. */
  copied?: string;
}

/** "informe_PERSONA_1.antifaz.docx" → "informe_Ioana Popescu.restored.docx" */
export function restoredName(vault: Vault, file: string): string {
  const ext = extname(file);
  const stem = basename(file, ext).replace(/\.antifaz$/u, "");
  return `${vault.restoreName(stem)}.restored${ext}`;
}

/** The text of the guide antifaz wrote for the AI, or null if this file is not one. */
async function readGuide(path: string): Promise<string | null> {
  if (extname(path).toLowerCase() !== ".md") return null;
  const text = await readFile(path, "utf8").catch(() => "");
  return text.startsWith(GUIDE_MARK) ? text : null;
}

/** Restoring with a vault other than the one that masked the folder. */
export class WrongVaultError extends Error {}

/**
 * The guides in a masked folder say which vault masked it. Another vault would restore every
 * marker to somebody else, with no error, so that stops here unless the user insists.
 */
function checkVault(vault: Vault, ids: ReadonlySet<string>, force: boolean, io: Io): void {
  const others = [...ids].filter((id) => id !== vault.id);
  if (others.length === 0) return;
  const message =
    `This folder was masked with another vault (id ${others.join(", ")}); the one in use is ${vault.id}. ` +
    "With it, every marker would come back as somebody else. Use the vault you masked with (-v file)" +
    ", or --force to restore anyway.";
  if (!force) throw new WrongVaultError(message);
  io.warn(`  ! ${message} Restoring anyway (--force).`);
}

/** Restores one file to `target`; anything that is not text or Office is copied as it is. */
export async function restoreFile(vault: Vault, source: string, target: string): Promise<Restored> {
  await mkdir(dirname(target), { recursive: true });
  const ext = extname(source).toLowerCase();
  if (ext === ".pdf" || !SUPPORTED.has(ext)) {
    await copyFile(source, target);
    const note = ext === ".pdf" ? "PDF text cannot be restored: ask for .docx or .md" : "";
    return { source, target, restored: 0, unknown: [], missing: [], copied: note || "not text" };
  }
  const mode = modeOf(source);
  const unknown = new Set<string>();
  const missing = new Set<string>();
  let restored = 0;
  await processFile(source, target, (text) => {
    const found = vault.scan(text, mode);
    restored += found.reps.length;
    for (const marker of found.unknown) unknown.add(marker);
    for (const gap of text.matchAll(MISSING)) missing.add(gap[0]);
    return found.reps;
  });
  return { source, target, restored, unknown: [...unknown], missing: [...missing] };
}

/** The same folder structure, with real names back in folder and file names. */
export async function restoreFolder(
  vault: Vault,
  root: string,
  out: string,
  io: Io,
  force = false,
): Promise<Restored[]> {
  const results: Restored[] = [];
  const files = await walk(root, [out]);
  const guides = new Set<string>();
  const ids = new Set<string>();
  for (const rel of files) {
    const guide = await readGuide(join(root, rel));
    if (guide === null) continue;
    guides.add(rel);
    const id = guideVaultId(guide);
    if (id) ids.add(id);
  }
  checkVault(vault, ids, force, io);
  for (const rel of files) {
    const source = join(root, rel);
    if (extname(rel).toLowerCase() === ".vault" || guides.has(rel)) continue;
    const parts = rel.split(sep).map((p) => vault.restoreName(p));
    const last = (parts.pop() ?? "").replace(/\.antifaz(?=\.[^.]+$)/u, "");
    const target = join(out, ...parts, last);
    // A restored name such as ".." must never leave the folder the results go to.
    if (!resolve(target).startsWith(resolve(out) + sep)) {
      io.warn(`  ✗ ${source}: its restored name would leave ${out}`);
      continue;
    }
    try {
      results.push(await restoreFile(vault, source, target));
    } catch (e) {
      io.warn(`  ✗ ${source}: ${(e as Error).message}`);
    }
  }
  return results;
}

/** Prints what was restored per file, and warns about what still needs a person. */
export function reportRestored(results: Restored[], io: Io): void {
  const invented = new Set<string>();
  let gaps = 0;
  for (const r of results) {
    const how = r.copied ? `copied as it is: ${r.copied}` : `${r.restored} markers restored`;
    io.log(`  ✓ ${r.source} → ${r.target} (${how})`);
    for (const marker of r.unknown) {
      invented.add(marker);
      io.warn(`  ! ${r.source}: ${marker} is not in the vault (the AI made it up?)`);
    }
    for (const gap of r.missing) io.warn(`  ? ${r.source}: ${gap}`);
    gaps += r.missing.length;
  }
  const total = results.reduce((n, r) => n + r.restored, 0);
  io.log(`\n${results.length} files, ${total} markers restored.`);
  if (invented.size > 0)
    io.warn(`Markers that are not in the vault were left as they are: ${[...invented].join(" ")}`);
  if (gaps > 0) io.warn(`${gaps} gaps the AI could not fill (FALTA): complete them by hand.`);
}
