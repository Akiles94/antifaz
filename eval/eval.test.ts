// The evaluation cases as a regression test: nothing sensitive leaks, no context is lost, and
// masking an already masked text changes nothing.

import { describe, expect, it } from "vitest";
import { Masker } from "../src/engine/masker.ts";
import { Vault } from "../src/vault/vault.ts";
import { BLIND } from "./blind.ts";
import { DEV, HOLDOUT } from "./cases.ts";
import { CLEAN } from "./clean.ts";
import { scoreCase } from "./run.ts";

describe.each([
  ["dev", DEV],
  ["holdout", HOLDOUT],
  ["blind", BLIND],
])("%s cases", (_, cases) => {
  const masker = new Masker(new Vault());
  it.each(cases.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    const score = scoreCase(masker, c);
    expect(score.leaked).toEqual([]);
    expect(score.lostContext).toEqual([]);
    expect(masker.mask(score.output, c.name).text).toBe(score.output);
  });
});

describe("clean texts", () => {
  const masker = new Masker(new Vault());
  it.each(CLEAN.map((c) => [c.name, c] as const))("%s has nothing to mask", (_name, c) => {
    expect(masker.mask(c.text, c.name).findings.map((f) => f.text)).toEqual([]);
  });
});
