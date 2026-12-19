// The evaluation cases as a regression test: nothing sensitive leaks, no context is lost, and
// masking an already masked text changes nothing.

import { describe, expect, it } from "vitest";
import { Masker } from "../src/engine/masker.ts";
import { Vault } from "../src/vault/vault.ts";
import { BLIND } from "./blind.ts";
import { DEV, HOLDOUT } from "./cases.ts";
import { CLEAN } from "./clean.ts";
import { LATAM, LATAM_CLEAN } from "./latam.ts";
import { scoreCase } from "./run.ts";

describe.each([
  ["dev", DEV],
  ["holdout", HOLDOUT],
  ["blind", BLIND],
  ["latam", LATAM],
])("%s cases", (_, cases) => {
  const masker = new Masker(new Vault());
  it.each(cases.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    const score = scoreCase(masker, c);
    expect(score.leaked).toEqual([]);
    expect(score.lostContext).toEqual([]);
    expect(masker.mask(score.output, c.name).text).toBe(score.output);
  });

  // What the AI hands back is restored completely: no marker is left unresolved.
  it.each(cases.map((c) => [c.name, c] as const))("%s restores completely", (_name, c) => {
    const { output } = scoreCase(masker, c);
    const restored = masker.vault.restore(output);
    expect(restored.unknown).toEqual([]);
    expect(restored.text).not.toMatch(/\[[A-Z_]+_\d+\]/u);
    expect(restored.count).toBeGreaterThan(0);
  });
});

describe("clean texts", () => {
  const masker = new Masker(new Vault());
  it.each([...CLEAN, ...LATAM_CLEAN].map((c) => [c.name, c] as const))(
    "%s has nothing to mask",
    (_name, c) => {
      expect(masker.mask(c.text, c.name).findings.map((f) => f.text)).toEqual([]);
    },
  );
});
