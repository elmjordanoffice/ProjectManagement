/**
 * Keeps the hand-written expectations honest: every contract's files are rendered from its current
 * definition, parse without refusal, and every expected item cites passages that exist and contain
 * the numbers and dates it states.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { dateAppears, numberAppears } from '@almodeer/documents';
import { valuesToCheck, type AnyItem } from '@almodeer/domain';
import { definitionHash } from './render';
import { FIXTURES, loadContracts, parseContract, type ParsedContract } from './run';
import { resolveCites } from './score';
import type { EvalContract } from './types';

let contracts: EvalContract[];
const parsed = new Map<string, ParsedContract>();

beforeAll(async () => {
  contracts = await loadContracts();
  for (const c of contracts) parsed.set(c.id, await parseContract(c));
}, 120_000);

describe('the evaluation set', () => {
  it('has ten or more fictional contracts besides the demo, in both languages, both formats and many sectors', () => {
    const set = contracts.filter((c) => c.id !== 'demo');
    expect(set.length).toBeGreaterThanOrEqual(10);
    expect(new Set(set.map((c) => c.language))).toEqual(new Set(['en', 'ar']));
    expect(new Set(set.flatMap((c) => c.documents.map((d) => d.format)))).toEqual(new Set(['pdf', 'docx']));
    expect(new Set(set.map((c) => c.sector)).size).toBeGreaterThanOrEqual(8);
    expect(new Set(contracts.map((c) => c.id)).size).toBe(contracts.length);
  });

  it('every contract has deliberate issues to find', () => {
    for (const c of contracts) expect([c.id, c.expected.findings.some((f) => f.kind === 'contradiction' || f.kind === 'gap')]).toEqual([c.id, true]);
  });
});

describe.each(await loadContracts())('$id', (contract) => {
  it('its files were rendered from its current definition', () => {
    const recorded = JSON.parse(readFileSync(path.join(FIXTURES, `${contract.id}.json`), 'utf8')) as { definition: string };
    expect(recorded.definition, 'run: pnpm --filter @almodeer/eval render').toBe(definitionHash(contract));
  });

  it('parses in the right language', () => {
    for (const d of parsed.get(contract.id)!.documents) expect([d.title, d.language]).toEqual([d.title, contract.language]);
  });

  it('every expected citation names passages in one document, and every number and date is in them', () => {
    const { passages } = parsed.get(contract.id)!;
    for (const item of contract.expected.items) {
      const ids = resolveCites(item.cites, passages);
      expect([item.kind, item.cites, ids.size > 0]).toEqual([item.kind, item.cites, true]);
      for (const target of item.cites) {
        const docs = new Set([...resolveCites([target], passages)].map((id) => id.split(':')[1]));
        expect([target, docs.size]).toEqual([target, 1]);
      }
      const texts = passages.filter((p) => ids.has(p.id)).map((p) => p.text);
      const full = { kind: item.kind, fields: { ...emptyFields, ...item.fields } } as AnyItem;
      const { numbers, dates } = valuesToCheck(full);
      for (const n of numbers) expect([item.kind, n, numberAppears(n, texts)]).toEqual([item.kind, n, true]);
      for (const d of dates) expect([item.kind, d, dateAppears(d, texts)]).toEqual([item.kind, d, true]);
    }
  });

  it('every expected finding names passages that exist; a contradiction names two', () => {
    const { passages } = parsed.get(contract.id)!;
    for (const f of contract.expected.findings) {
      for (const target of f.cites) expect([f.about, target, resolveCites([target], passages).size > 0]).toEqual([f.about, target, true]);
      if (f.kind === 'contradiction') expect(f.cites.length).toBeGreaterThanOrEqual(2);
    }
  });
});

/** Fields an expectation leaves out are not checked; valuesToCheck reads them as absent. */
const emptyFields = { dueDate: null, date: null, amount: null, percentage: null, daysToPay: null, ratePercent: null, capPercent: null, capAmount: null, noticeDays: null, startDate: null, finishDate: null };
