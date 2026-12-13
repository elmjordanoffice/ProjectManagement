/**
 * Scores a reading against the hand-written expectations: per item kind, precision and recall of
 * the items (matched on their fields), and citation accuracy (the item cites an expected passage;
 * items rejected for an unverifiable quote count against it).
 */
import { CONTRACT_ITEM_KINDS, type ContractItemKind } from '@almodeer/domain';
import { foldPlain } from '@almodeer/documents';
import type { Rejection, VerifiedFinding, VerifiedItem } from '@almodeer/ai';
import type { CiteTarget, ExpectedFinding, ExpectedItem } from './types';

/** A passage of the contract as the scorer needs it. */
export interface ScoredPassage {
  id: string;
  clauseRef: string | null;
  text: string;
}

const TEXT_MATCH = 0.5;

/** Words that carry meaning, folded, for comparing short texts written in different words. */
export function words(text: string): string[] {
  return foldPlain(text)
    .toLowerCase()
    .replace(/[ً-ْٰ]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => (w.length > 4 && w.startsWith('ال') ? w.slice(2) : w))
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'shall', 'that', 'this', 'any', 'each', 'all', 'its', 'are', 'which', 'within', 'into', 'than', 'such']);

/** The share of the expected words that the reading uses. */
export function textScore(expected: string, got: string): number {
  const want = new Set(words(expected));
  if (want.size === 0) return 1;
  const have = new Set(words(got));
  let hit = 0;
  for (const w of want) if (have.has(w) || [...have].some((h) => h.length >= 5 && (h.startsWith(w) || w.startsWith(h)))) hit++;
  return hit / want.size;
}

/** How well a reading's fields agree with the expected fields: 0 when any checked field disagrees. */
export function fieldScore(expected: Record<string, unknown>, got: Record<string, unknown>): number {
  let total = 0;
  let n = 0;
  for (const [key, want] of Object.entries(expected)) {
    const have = got[key];
    if (want === null || want === undefined) {
      if (have !== null && have !== undefined && have !== '') return 0;
      continue;
    }
    if (typeof want === 'number') {
      if (typeof have !== 'number' || Math.abs(have - want) > 1e-9) return 0;
    } else if (typeof want === 'boolean') {
      if (have !== want) return 0;
    } else if (typeof want === 'string') {
      if (typeof have !== 'string') return 0;
      if (/^\d{4}-\d{2}-\d{2}$/.test(want) || key === 'currency' || ['owedBy', 'kind', 'boundary', 'ratePer', 'side'].includes(key)) {
        if (have.trim().toUpperCase() !== want.toUpperCase()) return 0;
      } else {
        const s = textScore(want, have);
        if (s < TEXT_MATCH) return 0;
        total += s;
        n++;
      }
    }
  }
  return n === 0 ? 1 : total / n;
}

export function resolveCites(targets: CiteTarget[], passages: ScoredPassage[]): Set<string> {
  const ids = new Set<string>();
  for (const t of targets) {
    if (t.startsWith('~')) {
      const phrase = foldPlain(t.slice(1));
      for (const p of passages) if (foldPlain(p.text).includes(phrase)) ids.add(p.id);
    } else for (const p of passages) if (p.clauseRef === t) ids.add(p.id);
  }
  return ids;
}

export interface KindScore {
  expected: number;
  found: number;
  matched: number;
}

export interface ContractScore {
  kinds: Record<ContractItemKind, KindScore>;
  /** Matched items that cite an expected passage. */
  citedCorrectly: number;
  /** Items the model gave whose quotes could not be verified: never shown, counted against citations. */
  rejectedItems: number;
  findings: { expected: number; matched: number; found: number };
  missed: { kind: string; fields: unknown }[];
  extra: { kind: string; fields: unknown }[];
  missedFindings: string[];
}

export function scoreContract(
  expected: { items: ExpectedItem[]; findings: ExpectedFinding[] },
  reading: { items: VerifiedItem[]; findings: VerifiedFinding[]; rejected: Rejection[] },
  passages: ScoredPassage[],
): ContractScore {
  const kinds = Object.fromEntries(CONTRACT_ITEM_KINDS.map((k) => [k, { expected: 0, found: 0, matched: 0 }])) as Record<ContractItemKind, KindScore>;
  const used = new Set<number>();
  const optionalHits = new Set<number>();
  const missed: ContractScore['missed'] = [];
  let citedCorrectly = 0;

  // Required items first, so an optional item never takes a reading a required one needs.
  const order = expected.items.map((e, i) => [e, i] as const).sort(([a], [b]) => Number(Boolean(a.optional)) - Number(Boolean(b.optional)));
  for (const [exp] of order) {
    if (!exp.optional) kinds[exp.kind].expected++;
    let best = -1;
    let bestScore = 0;
    reading.items.forEach((got, i) => {
      if (used.has(i) || got.kind !== exp.kind) return;
      const s = fieldScore(exp.fields as Record<string, unknown>, got.fields as Record<string, unknown>);
      if (s > bestScore) {
        best = i;
        bestScore = s;
      }
    });
    if (best < 0) {
      if (!exp.optional) missed.push({ kind: exp.kind, fields: exp.fields });
      continue;
    }
    used.add(best);
    if (exp.optional) {
      optionalHits.add(best);
      continue;
    }
    kinds[exp.kind].matched++;
    const allowed = resolveCites(exp.cites, passages);
    if (reading.items[best]!.citations.some((c) => allowed.has(c.passageId))) citedCorrectly++;
  }

  const extra: ContractScore['extra'] = [];
  reading.items.forEach((got, i) => {
    if (optionalHits.has(i)) return;
    kinds[got.kind].found++;
    if (!used.has(i)) extra.push({ kind: got.kind, fields: got.fields });
  });

  const rejectedItems = reading.rejected.filter((r) => (CONTRACT_ITEM_KINDS as readonly string[]).includes(r.subject)).length;

  const findingsUsed = new Set<number>();
  const missedFindings: string[] = [];
  let findingsMatched = 0;
  let findingsExpected = 0;
  for (const exp of expected.findings) {
    if (!exp.optional) findingsExpected++;
    const groups = exp.cites.map((t) => resolveCites([t], passages));
    const hit = reading.findings.findIndex((f, i) => {
      if (findingsUsed.has(i) || f.kind !== exp.kind) return false;
      const cited = new Set(f.citations.map((c) => c.passageId));
      const covers = (g: Set<string>) => [...g].some((id) => cited.has(id));
      return exp.kind === 'contradiction' ? groups.every(covers) : groups.some(covers);
    });
    if (hit >= 0) {
      findingsUsed.add(hit);
      if (!exp.optional) findingsMatched++;
    } else if (!exp.optional) missedFindings.push(exp.about);
  }

  return {
    kinds,
    citedCorrectly,
    rejectedItems,
    findings: { expected: findingsExpected, matched: findingsMatched, found: reading.findings.length },
    missed,
    extra,
    missedFindings,
  };
}

export interface SetScore {
  precision: number;
  recall: number;
  citationAccuracy: number;
  findingRecall: number;
  kinds: Record<ContractItemKind, { precision: number; recall: number; expected: number }>;
}

const ratio = (a: number, b: number) => (b === 0 ? 1 : a / b);

/** Totals over the whole set (micro-averaged), so a long contract weighs more than a short one. */
export function summarise(scores: ContractScore[]): SetScore {
  const kinds = Object.fromEntries(
    CONTRACT_ITEM_KINDS.map((k) => {
      const e = scores.reduce((n, s) => n + s.kinds[k].expected, 0);
      const f = scores.reduce((n, s) => n + s.kinds[k].found, 0);
      const m = scores.reduce((n, s) => n + s.kinds[k].matched, 0);
      return [k, { precision: ratio(m, f), recall: ratio(m, e), expected: e }];
    }),
  ) as SetScore['kinds'];
  const sum = (f: (s: ContractScore) => number) => scores.reduce((n, s) => n + f(s), 0);
  const matched = sum((s) => CONTRACT_ITEM_KINDS.reduce((n, k) => n + s.kinds[k].matched, 0));
  const found = sum((s) => CONTRACT_ITEM_KINDS.reduce((n, k) => n + s.kinds[k].found, 0));
  const expectedItems = sum((s) => CONTRACT_ITEM_KINDS.reduce((n, k) => n + s.kinds[k].expected, 0));
  return {
    precision: ratio(matched, found),
    recall: ratio(matched, expectedItems),
    citationAccuracy: ratio(sum((s) => s.citedCorrectly), matched + sum((s) => s.rejectedItems)),
    findingRecall: ratio(sum((s) => s.findings.matched), sum((s) => s.findings.expected)),
    kinds,
  };
}

export interface Thresholds {
  precision: number;
  recall: number;
  citationAccuracy: number;
  findingRecall: number;
  /** Recall per kind, for kinds with at least `minExpectedForKind` expected items in the set. */
  kindRecall: number;
  minExpectedForKind: number;
}

/** The ways a set score falls short of the thresholds, in words. Empty when it passes. */
export function shortfalls(score: SetScore, t: Thresholds, baseline?: SetScore): string[] {
  const out: string[] = [];
  const check = (name: string, value: number, min: number) => {
    if (value + 1e-9 < min) out.push(`${name} ${value.toFixed(3)} is below the threshold ${min.toFixed(3)}`);
  };
  check('precision', score.precision, t.precision);
  check('recall', score.recall, t.recall);
  check('citation accuracy', score.citationAccuracy, t.citationAccuracy);
  check('finding recall', score.findingRecall, t.findingRecall);
  for (const k of CONTRACT_ITEM_KINDS) if (score.kinds[k].expected >= t.minExpectedForKind) check(`${k} recall`, score.kinds[k].recall, t.kindRecall);
  if (baseline) {
    for (const name of ['precision', 'recall', 'citationAccuracy', 'findingRecall'] as const) {
      if (score[name] + 1e-9 < baseline[name]) out.push(`${name} fell from ${baseline[name].toFixed(3)} to ${score[name].toFixed(3)}`);
    }
  }
  return out;
}
