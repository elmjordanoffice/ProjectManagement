import { isolate } from '../format';
import type { HeadlineAt, Headlines, HeadlineSum } from '../headlines';

/**
 * A few fillings of every form that takes values, for its test and for the sheet that shows them all. A form added
 * without one doesn't compile. The figures are the demo project's own.
 */
type Values<F> = F extends (at: HeadlineAt, values: infer V) => unknown ? V : never;
type Taking<P> = { [K in keyof P as unknown extends Values<P[K]> ? never : K]: Values<P[K]> };
type Examples = { [P in keyof Headlines as keyof Taking<Headlines[P]> extends never ? never : P]: { [K in keyof Taking<Headlines[P]>]: readonly [Taking<Headlines[P]>[K], ...Taking<Headlines[P]>[K][]] } };

const sar = (units: number): HeadlineSum => ({ minor: String(units * 100), digits: 2, currency: 'SAR' });

export const headlineExamples: Examples = {
  today: { waits: [{ held: 19, late: 2 }], late: [{ n: 3 }], due: [{ n: 5 }, { n: 0 }], facts: [{ n: 33 }], met: [{ early: 7 }, { early: 0 }], open: [{ n: 3 }] },
  matters: { questions: [{ n: 4, who: 'Salma' }, { n: 3, who: null }, { n: 2, who: 'Abdulrahman-Muhammad' }], moves: [{ n: 8 }], nobody: [{ n: 3 }], past: [{ n: 2 }, { n: 1 }] },
  call: { open: [{ n: 4 }] },
  meeting: { both: [{ we: 7, they: 2 }], we: [{ n: 7 }], they: [{ n: 2 }], team: [{ n: 5, by: '2027-03-24' }], teamFree: [{ by: '2027-03-24' }] },
  plan: {
    pace: [{ on: '2027-12-08', late: 99 }, { on: '2027-12-08', late: 99, tried: true }],
    early: [{ on: '2027-08-24', early: 7 }],
    holds: [{ on: '2027-08-31' }],
    asked: [{ on: '2027-08-31' }],
  },
  run: { late: [{ n: 5 }], unheard: [{ n: 3 }], kept: [{ n: 4 }], first: [{ on: '2027-01-17' }] },
  report: { sees: [{ status: 'risk' }, { status: 'off' }] },
  rehearsal: { ways: [{ n: 4 }], signs: [{ n: 21 }], earlier: [{ on: '2027-03-03' }] },
  risks: {
    over: [{ n: 3 }],
    left: [{ n: 5 }],
    reviewLeft: [{ n: 5 }],
    reviewOver: [{ n: 3 }],
    checkLeft: [{ n: 5 }],
    checkOver: [{ n: 59 }],
    needLeft: [{ n: 5 }],
    needOver: [{ n: 44 }],
    giveLeft: [{ n: 5 }],
    giveOver: [{ n: 3 }],
    many: [{ n: 5 }],
  },
  contract: { facts: [{ n: 33 }], ask: [{ n: 3 }], settle: [{ n: 4 }], names: [{ n: 10 }], partly: [{ n: 33 }], kept: [{ n: 4 }], date: [{ n: 1 }, { n: 13 }] },
  scope: { lack: [{ n: 5 }], accepted: [{ n: 2 }], found: [{ n: 5 }], checks: [{ n: 0, passed: 0 }, { n: 1, passed: 1 }, { n: 5, passed: 2 }, { n: 5, passed: 1 }, { n: 12, passed: 0 }, { n: 2, passed: 0 }, { n: 2, passed: 2 }, { n: 4, passed: 4 }, { n: 30, passed: 12 }] },
  changes: { answer: [{ n: 1 }] },
  change: { yours: [{ by: '2027-03-24' }], past: [{ n: 3 }], signed: [{ on: '2027-03-09' }], declined: [{ on: '2027-03-09' }], withdrawn: [{ on: '2027-03-09' }] },
  budget: { over: [{ sum: sar(3_908_654), by: sar(308_654) }], inside: [{ sum: sar(3_540_000), by: sar(60_000) }, { sum: sar(840_000), by: sar(9_500) }], unspent: [{ sum: sar(3_600_000) }], even: [{ sum: sar(3_600_000) }], early: [{ sum: sar(118_500) }] },
  decisions: { past: [{ n: 3 }], due: [{ n: 2, by: '2027-03-24' }], back: [{ n: 1 }], waiting: [{ n: 2 }], better: [{ better: true }, { better: false }] },
  decision: {
    closed: [{ on: '2027-03-10' }],
    waits: [{ n: 5 }],
    past: [{ n: 3 }],
    yours: [{ by: '2027-03-15' }],
    decided: [{ on: '2027-03-09' }],
    approved: [{ on: '2027-03-10' }],
    declined: [{ on: '2027-03-10' }],
    turned: [{ how: 'better' }, { how: 'expected' }, { how: 'worse' }, { how: 'mixed' }],
  },
  plans: { unapproved: [{ n: 7 }], unwritten: [{ n: 7 }], newer: [{ n: 1 }, { n: 2 }], open: [{ n: 1 }, { n: 3 }] },
  team: { empty: [{ n: 3 }], shut: [{ n: 1 }, { n: 5 }], over: [{ n: 1 }, { n: 2 }], who: [{ people: 11, parties: 3 }] },
  duties: { lack: [{ n: 5 }], several: [{ n: 1 }, { n: 2 }], named: [{ n: 1 }, { n: 5 }] },
  stakeholders: { unreached: [{ n: 2 }], people: [{ n: 1 }, { n: 3 }, { n: 12 }], messages: [{ n: 1 }, { n: 2 }, { n: 4 }] },
  party: { both: [{ theirs: 2, ours: 7 }], ours: [{ ours: 7 }], theirs: [{ theirs: 2 }] },
  documents: { missing: [{ n: 1, file: 'Annex\u00a0A' }, { n: 1, file: null }, { n: 2, file: null }, { n: 12, file: null }], full: [{ n: 17 }], read: [{ n: 10 }], open: [{ n: 9 }] },
  stages: {
    open: [{ stage: 'initiating', n: 3 }, { stage: 'planning', n: 3 }, { stage: 'executing', n: 3 }, { stage: 'closing', n: 3 }, { stage: 'monitoring', n: 3 }],
    complete: [{ stage: 'planning' }, { stage: 'initiating' }, { stage: 'executing' }, { stage: 'closing' }, { stage: 'monitoring' }],
    first: [{ n: 5 }],
    stands: [{ stage: 'initiating' }, { stage: 'executing' }],
  },
  health: { some: [{ n: 3, of: 7 }], most: [{ n: 5, of: 7 }] },
  closure: { held: [{ n: 2 }] },
  invitation: { several: [{ n: 2 }, { n: 5 }] },
  sponsor: { decide: [{ n: 2 }], status: [{ status: 'risk' }, { status: 'off' }], began: [{ on: '2027-01-10' }] },
  mine: { past: [{ n: 1 }], first: [{ on: '2027-03-21' }] },
  client: { answer: [{ n: 1 }], ours: [{ n: 2 }], first: [{ on: '2027-02-28' }], next: [{ on: '2027-05-23' }] },
  unheard: { silent: [{ days: 21 }], waits: [{ n: 2 }], waitsMore: [{ n: 2, more: 1 }, { n: 1, more: 4 }], none: [{ on: '2027-01-17' }] },
  benefits: { short: [{ n: 1 }], met: [{ n: 2 }], missed: [{ n: 1 }], awaited: [{ n: 1 }, { n: 2 }], notRealised: [{ n: 1 }], adds: [{ n: 2 }], differs: [{ n: 1 }, { n: 2 }] },
  benefit: { short: [{ left: '850', by: '2027-04-30' }, { left: isolate('12.5%'), by: '2027-04-30' }], no: [{ left: '850' }, { left: isolate('12.5%') }], met: [{ on: '2026-12-31' }], early: [{ n: 2 }, { n: 1 }, { n: 3 }], open: [{ left: '850' }], awaited: [{ left: '850', when: 'in February' }], missed: [{ left: '850', by: '2027-04-30' }], realised: [{ on: '2027-02-08' }], stopped: [{ on: '2027-02-08' }], starts: [{ on: '2027-05-01' }] },
  knowledge: { fit: [{ n: 3 }], toAnswer: [{ n: 1 }, { n: 3 }], used: [{ n: 2 }], clear: [{ n: 42 }], toConfirm: [{ n: 1 }, { n: 3 }], kept: [{ n: 1 }, { n: 4 }], own: [{ n: 3 }] },
  portfolio: { risk: [{ n: 1 }], late: [{ n: 1 }, { n: 2 }, { n: 4 }], unsaid: [{ n: 1 }], shownOn: [{ n: 1 }], shownDone: [{ n: 1 }] },
  all: { needs: [{ n: 6, on: 2 }], partial: [{ n: 4 }], first: [{ n: 2 }] },
  archived: { some: [{ n: 2 }] },
  project: { status: [{ status: 'risk', on: '2027-03-08' }, { status: 'off', on: '2027-03-08' }], track: [{ on: '2027-01-10' }], live: [{ on: '2026-10-28' }], goLive: [{ on: '2027-08-31' }], delivered: [{ on: '2027-08-20' }] },
  review: { passed: [{ n: 3 }], late: [{ n: 6 }], early: [{ n: 3 }] },
};
