import type { ImportActs, ImportSeen, ReadValues } from '@/benefits/contract';
import type { ImportRow } from '@/benefits/data';
import { ImportView, ImportWaiting } from '@/benefits/ImportView';
import { IMPORTS, THREE, TODAY } from '@/benefits/test/qamar';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** Importing values before a file is chosen, and what a chosen one would do. */

const facts = manager(() => ({ here: { space: 'plan', page: 'scope' } }));
const page = (behind: React.ReactNode) => whole({ facts, behind });
const SEEN: ImportSeen = { today: TODAY, examples: THREE, past: [...IMPORTS, { id: 'i0', fileName: 'values-january.csv', read: 3, kept: 3, on: '2027-02-04', by: 'Omar Saleh', undone: { on: '2027-02-05', by: 'Hana Aziz' } }] };
const none: ImportActs = { did: (_words, back) => () => void back(), choose: async () => null, undo: async () => {} };
const [calls, sooner, prints] = THREE as [(typeof THREE)[number], (typeof THREE)[number], (typeof THREE)[number]];

const row = (index: number, outcome: ImportRow['outcome'], of: (typeof THREE)[number] | null, on: string, value: string | null, more: object = {}) =>
  ({ index, row: index + 2, outcome, benefitId: of?.id ?? null, label: of?.label ?? null, title: of?.title ?? null, every: of?.measure.every ?? null, decimals: of?.measure.decimals ?? 0, benefitText: of?.label ?? 'B9', forText: on, for: /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : null, value, fromWords: 'Qamar’s call centre report', note: null, replaces: null, ...more }) as unknown as ImportRow;
const ADDS = [row(0, 'keep', calls, '2027-02-28', '2350'), row(1, 'keep', sooner, '2027-02-28', '1.7', { fromWords: null })];
const CHANGE = row(2, 'correct', prints, '2027-02-28', '7150', { replaces: { id: 'x', value: '7400.00' } });
const REFUSED = [row(3, 'unknownBenefit', null, '2027-02', '12', { fromWords: null }), row(4, 'notEnded', calls, '2027-03-31', '2100'), row(5, 'badPeriod', calls, 'February', '2350'), row(6, 'notNumber', sooner, '2027-02-28', null)];
const file = (rows: ImportRow[], before: ReadValues['preview']['alreadyImported'] = null): ReadValues => ({
  name: 'qlr-benefit-values.xlsx',
  preview: { rows, read: rows.length, keep: 0, correct: 0, alreadyImported: before },
  apply: async () => ({ id: 'i2', kept: 2 }),
});
const show = (first: ReadValues | null = null, more: Partial<ImportSeen> = {}) => page(<ImportView seen={{ ...SEEN, ...more }} acts={none} first={first} />);
const many = Array.from({ length: 60 }, (_, i) => row(i, 'keep', THREE[i % 3]!, '2027-02-28', String(2000 + i)));

const stories: Stories = {
  start: show(),
  fresh: show(null, { past: [], examples: [] }),
  file: show(file([...ADDS, CHANGE, ...REFUSED, row(7, 'same', calls, '2027-01-31', '2600')])),
  adds: show(file(ADDS)),
  differs: show(file([CHANGE], { on: '2027-03-04', by: 'Hana Aziz' })),
  nothing: show(file([row(0, 'same', calls, '2027-01-31', '2600'), REFUSED[0]!], { on: '2027-03-04', by: 'Hana Aziz' })),
  many: show(file(many)),
  loading: page(<ImportWaiting failed={null} onRetry={() => {}} />),
  failed: page(<ImportWaiting failed={new Error('offline')} onRetry={() => {}} />),
};
export default stories;
