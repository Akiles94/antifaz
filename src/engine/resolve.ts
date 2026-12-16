// When two findings cover the same characters, decide which one stays.

import { type Finding, length, overlaps } from "../detect/finding.ts";

const GROWABLE = new Set(["PERSONA", "ORGANIZACION", "DIRECCION"]);
const EDGE_NOISE =
  /^(?:[\s,.;:()-]|(?:de|del|la|las|los|y|e|en)(?=\s))+|(?:[\s,.;:()-]|\s(?:de|del|la|las|los|y|e|en))+$/giu;

/**
 * A longer finding of the same type that contains accepted ones replaces them: "Juan Pérez García"
 * wins over "Juan Pérez", so no part of a name is left visible.
 */
function grow(accepted: Finding[], rejected: Finding[]): void {
  for (const r of [...rejected].sort((a, b) => length(b) - length(a))) {
    if (!GROWABLE.has(r.type)) continue;
    const hits = accepted.filter((a) => overlaps(r, a));
    if (hits.length === 0) continue;
    const contains = hits.every((a) => r.start <= a.start && a.end <= r.end);
    const compatible = hits.every((a) => a.type === r.type);
    if (!contains || !compatible || !hits.some((a) => length(a) < length(r))) continue;
    const known = hits.find((a) => a.entityId !== undefined);
    for (const a of hits) accepted.splice(accepted.indexOf(a), 1);
    if (known?.entityId !== undefined && r.entityId === undefined) r.entityId = known.entityId;
    accepted.push(r);
  }
}

/** The part of `r` that no accepted finding covers (its largest free stretch). */
function freeStretch(r: Finding, accepted: readonly Finding[]): [number, number] | null {
  let free: Array<[number, number]> = [[r.start, r.end]];
  for (const a of accepted) {
    free = free.flatMap(([s, e]): Array<[number, number]> => {
      if (a.end <= s || a.start >= e) return [[s, e]];
      const parts: Array<[number, number]> = [];
      if (a.start > s) parts.push([s, a.start]);
      if (a.end < e) parts.push([a.end, e]);
      return parts;
    });
  }
  if (
    free.length === 0 ||
    (free.length === 1 && free[0]?.[0] === r.start && free[0]?.[1] === r.end)
  )
    return null;
  return free.reduce((best, f) => (f[1] - f[0] > best[1] - best[0] ? f : best));
}

/**
 * A name that loses against a finding that only covers part of it keeps the rest:
 * "Ing. Mario Vera de Pronaca S.L." → PERSONA "Mario Vera" + ORGANIZACION "Pronaca S.L.".
 */
function keepRemainders(accepted: Finding[], rejected: readonly Finding[]): void {
  for (const r of rejected) {
    if (!GROWABLE.has(r.type) || accepted.includes(r)) continue;
    const stretch = freeStretch(r, accepted);
    if (!stretch) continue;
    const raw = r.text.slice(stretch[0] - r.start, stretch[1] - r.start);
    const lead =
      raw.length - raw.replace(/^(?:[\s,.;:()-]|(?:de|del|la|las|los|y|e|en)\s)+/iu, "").length;
    const text = raw.replace(EDGE_NOISE, "");
    const start = stretch[0] + lead;
    const words = text.split(/\s+/u).filter(Boolean);
    if (text.length < 3 || !/\p{Lu}/u.test(text) || words.length < 2) continue;
    const f: Finding = {
      ...r,
      start,
      end: start + text.length,
      text,
      source: `${r.source}+recorte`,
    };
    delete f.entityId;
    if (r.text.slice(start - r.start, start - r.start + text.length) !== text) continue;
    if (!accepted.some((a) => overlaps(a, f))) accepted.push(f);
  }
}

export function resolveOverlaps(findings: readonly Finding[]): Finding[] {
  const order = [...findings].sort(
    (a, b) => b.score - a.score || length(b) - length(a) || a.start - b.start,
  );
  const accepted: Finding[] = [];
  const rejected: Finding[] = [];
  for (const f of order) {
    if (accepted.some((a) => overlaps(a, f))) rejected.push(f);
    else accepted.push(f);
  }
  grow(accepted, rejected);
  keepRemainders(accepted, rejected);
  return accepted.sort((a, b) => a.start - b.start);
}
