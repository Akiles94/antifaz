// Local web interface for people who do not use a terminal. Listens on 127.0.0.1 only, and every
// request must carry a random token and a local Host header (no access from other sites or from
// DNS rebinding).

import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { Masker } from "../engine/masker.ts";
import { outputPath, processFile, SUPPORTED } from "../formats/files.ts";
import { rows } from "../table/export.ts";
import { type Restored, restoredName, restoreFile } from "../workspace/tree.ts";
import { page } from "./page.ts";

type Body = Record<string, string>;

async function readBody(req: IncomingMessage): Promise<Body> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Body;
}

/** What a person needs to know about a restored file, in the words of the page. */
function describe(r: Restored): string {
  const parts = [`${r.restored} marcadores restaurados`];
  if (r.copied) parts[0] = `copiado tal cual (${r.copied})`;
  if (r.unknown.length > 0) parts.push(`⚠ no están en la bóveda: ${r.unknown.join(" ")}`);
  if (r.missing.length > 0) parts.push(`⚠ la IA dejó huecos: ${r.missing.join(" ")}`);
  return parts.join(" · ");
}

async function convertFile(masker: Masker, body: Body): Promise<Body> {
  const name = basename(body.name ?? "archivo.txt");
  const dir = await mkdtemp(join(tmpdir(), "antifaz-"));
  try {
    const input = join(dir, name);
    await writeFile(input, Buffer.from(body.data ?? "", "base64"));
    await mkdir(join(dir, "out"));
    let output: string;
    let summary: string;
    if (body.mode === "mask") {
      output = outputPath(input, join(dir, "out"), ".antifaz");
      let count = 0;
      await processFile(input, output, (text, header) => {
        const reps = masker.replacements(text, name, header);
        count += reps.length;
        return reps;
      });
      summary = `${count} sustituciones`;
    } else {
      output = join(dir, "out", restoredName(masker.vault, input));
      summary = describe(await restoreFile(masker.vault, input, output));
    }
    await masker.vault.save();
    return { name: basename(output), data: (await readFile(output)).toString("base64"), summary };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function api(masker: Masker, route: string, body: Body): Promise<unknown> {
  const { vault } = masker;
  switch (route) {
    case "/api/mask": {
      const { text, findings } = masker.mask(body.text ?? "", body.document || "(pegado)");
      await vault.save();
      return { text, count: findings.length };
    }
    case "/api/unmask": {
      return vault.restore(body.text ?? "");
    }
    case "/api/table":
      return { rows: rows(vault) };
    case "/api/exclude":
      vault.exclude(body.marker ?? "");
      await vault.save();
      return { ok: true };
    case "/api/file":
      return convertFile(masker, body);
    default:
      throw new Error("Unknown route");
  }
}

export function serve(masker: Masker, port: number): Promise<void> {
  const token = randomBytes(16).toString("base64url");
  const html = page(token, [...SUPPORTED].join(" "));
  let queue = Promise.resolve();
  const send = (res: ServerResponse, code: number, type: string, data: string): void => {
    res.writeHead(code, {
      "Content-Type": type,
      "Content-Security-Policy": "default-src 'self' 'unsafe-inline' data:; connect-src 'self'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    res.end(data);
  };
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const host = (req.headers.host ?? "").replace(/:\d+$/u, "");
    if (!["127.0.0.1", "localhost"].includes(host) || url.searchParams.get("t") !== token) {
      send(res, 403, "text/plain", "Forbidden");
      return;
    }
    if (req.method === "GET") {
      send(res, 200, "text/html; charset=utf-8", html);
      return;
    }
    // One request at a time: the vault is shared state.
    queue = queue.then(async () => {
      try {
        send(
          res,
          200,
          "application/json",
          JSON.stringify(await api(masker, url.pathname, await readBody(req))),
        );
      } catch (e) {
        send(res, 400, "application/json", JSON.stringify({ error: (e as Error).message }));
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      const real = typeof address === "object" && address ? address.port : port;
      process.stdout.write(
        `antifaz UI on this machine only: http://127.0.0.1:${real}/?t=${token}\n(Ctrl+C to stop)\n`,
      );
    });
    server.on("close", resolve);
  });
}
