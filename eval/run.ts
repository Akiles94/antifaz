// Measures the engine on the evaluation cases: `npm run eval` (add `-- --show` to print the output).
//
// Coverage: share of sensitive strings that no longer appear in the masked text.
// Context kept: share of context strings that still appear verbatim.

import { Masker } from "../src/engine/masker.ts";
import { Vault } from "../src/vault/vault.ts";
import { BLIND } from "./blind.ts";
import { type Case, DEV, HOLDOUT } from "./cases.ts";
import { CLEAN } from "./clean.ts";
import { LATAM, LATAM_CLEAN } from "./latam.ts";

export interface Score {
  leaked: string[];
  lostContext: string[];
  output: string;
}

export function scoreCase(masker: Masker, c: Case): Score {
  const { text } = masker.mask(c.text, c.name);
  const lower = text.toLowerCase();
  return {
    leaked: c.sensitive.filter((s) => lower.includes(s.toLowerCase())),
    lostContext: c.context.filter((s) => !text.includes(s)),
    output: text,
  };
}

function report(title: string, cases: Case[], show: boolean): void {
  const masker = new Masker(new Vault());
  let sensitive = 0;
  let leaked = 0;
  let context = 0;
  let lost = 0;
  console.log(`\n## ${title}\n`);
  for (const c of cases) {
    const s = scoreCase(masker, c);
    sensitive += c.sensitive.length;
    leaked += s.leaked.length;
    context += c.context.length;
    lost += s.lostContext.length;
    const ok = s.leaked.length === 0 && s.lostContext.length === 0 ? "✓" : "✗";
    console.log(
      `${ok} ${c.name}: leaked ${JSON.stringify(s.leaked)}, context lost ${JSON.stringify(s.lostContext)}`,
    );
    if (show) console.log(`\n${s.output}\n`);
  }
  const pct = (a: number, b: number): string => `${((100 * a) / b).toFixed(1)} % (${a}/${b})`;
  console.log(`\nCoverage of sensitive data: ${pct(sensitive - leaked, sensitive)}`);
  console.log(`Context kept:               ${pct(context - lost, context)}`);
}

/** Texts with no personal data: everything masked there is a false positive. */
function falsePositives(title: string, texts: typeof CLEAN, show: boolean): void {
  const masker = new Masker(new Vault());
  let total = 0;
  let words = 0;
  console.log(`\n## ${title} (no personal data: every marker is a false positive)\n`);
  for (const c of texts) {
    const { findings } = masker.mask(c.text, c.name);
    total += findings.length;
    words += c.text.split(/\s+/u).length;
    console.log(
      `${findings.length === 0 ? "✓" : "✗"} ${c.name}: ${JSON.stringify(findings.map((f) => `${f.type}:${f.text}`))}`,
    );
    if (show) console.log();
  }
  console.log(`\nFalse positives: ${total} in ${words} words`);
}

if (import.meta.main) {
  const show = process.argv.includes("--show");
  report("Development cases (used to tune the rules)", DEV, show);
  report(
    "Holdout cases (written before tuning; bugs found on first run were fixed)",
    HOLDOUT,
    show,
  );
  report("Blind cases (written last, reported as first measured)", BLIND, show);
  report("Latin America: Ecuador, Colombia, Mexico and Argentina (development cases)", LATAM, show);
  falsePositives("Clean texts", CLEAN, show);
  falsePositives("Clean texts from Ecuador, Colombia, Mexico and Argentina", LATAM_CLEAN, show);
}
