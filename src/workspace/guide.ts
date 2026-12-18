// The instructions antifaz leaves in a masked folder for the AI that will work in it. They hold no
// real data: only how many markers of each type there are, so the AI knows what exists.

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Vault } from "../vault/vault.ts";

/** First line of the guide: how a restore recognises it and does not copy it into the result. */
export const GUIDE_MARK = "<!-- antifaz:guide -->";

/** The vault that masked this folder, as a comment: a restore checks it is the same vault. */
const VAULT_LINE = /^<!-- antifaz:vault ([0-9a-f]+) -->$/mu;

/** The vault id a guide carries, or null in guides from before ids existed. */
export function guideVaultId(text: string): string | null {
  return VAULT_LINE.exec(text)?.[1] ?? null;
}

/** "PERSONA ×7, DNI ×3": the markers that appear in these documents, by type. */
function inventory(vault: Vault, documents: ReadonlySet<string>): string {
  const byType = new Map<string, number>();
  for (const e of vault.entities) {
    if (Object.entries(e.documents).some(([d, n]) => n > 0 && documents.has(d)))
      byType.set(e.type, (byType.get(e.type) ?? 0) + 1);
  }
  return [...byType].map(([type, n]) => `${type} ×${n}`).join(", ") || "ninguno";
}

export function guideText(vault: Vault, documents: ReadonlySet<string>): string {
  return `${GUIDE_MARK}
<!-- antifaz:vault ${vault.id} -->
# Cómo trabajar con esta carpeta (antifaz)

Los documentos de esta carpeta están **seudonimizados**: los datos personales se han sustituido por
marcadores con tipo, como \`[PERSONA_1]\`, \`[DNI_1]\` o \`[IBAN_2]\`. Un mismo marcador es siempre la
misma persona o el mismo dato, en todos los archivos. Quien te ha dado la carpeta pondrá los datos
reales en su equipo, con \`antifaz restaurar\`, sobre todo lo que produzcas.

Marcadores en esta carpeta: ${inventory(vault, documents)}.

## Reglas

1. Usa los marcadores **tal cual**, con corchetes y en mayúsculas (\`[PERSONA_1]\`), cada vez que te
   refieras a esa persona o dato. No los traduzcas, no los abrevies y no los conviertas en nombres
   de variable.
2. **No inventes** datos reales ni marcadores nuevos. Si te falta un dato, escribe
   \`[FALTA: qué dato]\` y dilo en tu respuesta.
3. No supongas el género ni el número de quien esconde un marcador: usa el tratamiento que ya
   aparezca (Sr., Dña.) o fórmulas neutras («la parte demandante»), porque el marcador se sustituirá
   por un nombre real.
4. En código, usa los marcadores solo dentro de cadenas de texto o comentarios, nunca como
   identificadores.
5. Genera archivos que se puedan restaurar: Markdown, texto, Word (.docx), Excel (.xlsx),
   PowerPoint (.pptx), CSV, HTML, JSON o código. No generes PDF ni imágenes con texto: los
   marcadores de dentro no se pueden restaurar.
6. Puedes usar marcadores en los nombres de archivo y de carpeta (\`informe_PERSONA_1.docx\`).
7. Crea los archivos nuevos dentro de esta carpeta, con la estructura que quieras.
`;
}

/** Writes the guide into the masked folder (input files with its name are never masked into it). */
export async function writeGuide(
  vault: Vault,
  folder: string,
  name: string,
  documents: ReadonlySet<string>,
): Promise<void> {
  await writeFile(join(folder, name), guideText(vault, documents), "utf8");
}
