/**
 * What Ask's evaluation searches (docs/knowledge-and-archive.md section 18.7): five of the evaluation
 * contracts, clause by clause, and the demo's records as the fixtures leave them, written out here by
 * hand. Each item says who reads it: everyone on the project, or its managers alone (a risk another
 * person owns, a lesson kept to its project), so a reader-limited question can be asked of a reader
 * who may not read the item that would answer it.
 *
 * The asker's own search is stood in for by a search over these items in code: every word of a term
 * found at the start of a word of the item, Arabic folded as packages/db folds it (hamza forms, ta
 * marbuta, alef maqsura and the article), best by reciprocal rank across the question's words and its
 * terms, as apps/server/src/ask/evidence.ts ranks them. It only ever returns what the reader reads.
 */
import { fitItems, type AskItem } from '@almodeer/ai';
import { asciiDigits } from '@almodeer/documents';
import { contract as arMaintenance } from '../src/contracts/ar-01-maintenance';
import { contract as arTraining } from '../src/contracts/ar-02-training';
import { contract as enHosting } from '../src/contracts/en-01-hosting';
import { contract as enFacilities } from '../src/contracts/en-03-facilities';
import { contract as enMedical } from '../src/contracts/en-05-medical-supply';
import type { EvalContract } from '../src/types';

export type Reader = 'manager' | 'team';

export interface CorpusItem {
  /** "en-01-hosting:2.3", "demo:L1". */
  key: string;
  kind: string;
  project: string;
  title: string;
  clause: string | null;
  date: string | null;
  text: string;
  /** Who reads it: everyone on the project, or its managers alone. */
  readers: Reader[];
}

export const CONTRACTS: readonly EvalContract[] = [enHosting, enFacilities, enMedical, arMaintenance, arTraining];

function contractItems(c: EvalContract): CorpusItem[] {
  return c.documents.flatMap((doc) =>
    doc.blocks.flatMap((b) =>
      'clause' in b ? [{ key: `${c.id}:${b.ref}`, kind: `${doc.kind} passage`, project: c.sector, title: doc.title, clause: b.ref, date: null, text: b.clause, readers: ['manager', 'team'] as Reader[] }] : [],
    ),
  );
}

const ALL: Reader[] = ['manager', 'team'];
const MANAGERS: Reader[] = ['manager'];
const QLR = 'Qamar lab results app';
const QPP = 'Qamar patient portal';
const qlrClause = (ref: string, text: string): CorpusItem => ({ key: `demo:qlr-${ref}`, kind: 'contract passage', project: QLR, title: 'qamar-lab-contract', clause: ref, date: null, text, readers: ALL });

/** The demo's records, as the seed and the fixtures leave them. Written by us, fictional. */
export const DEMO_ITEMS: CorpusItem[] = [
  qlrClause('2.1', 'The Agreement starts on 1 March 2026.'),
  qlrClause('3.1', "The Supplier shall deliver a lab results app through which Qamar's patients see their results."),
  qlrClause('4.1', "The Customer shall approve the hosting environment within ten working days of the Supplier's request."),
  qlrClause('4.2', 'The Supplier shall train the clinic staff who release results before the app goes live.'),
  qlrClause('4.3', "The Supplier shall deliver the lab results app to Qamar's patients by 30 September 2026."),
  qlrClause('6.2', 'The Customer shall return the signed acceptance certificate within ten working days of each delivery.'),
  qlrClause('8.1', 'The Customer shall pay the fee of SAR 1,200,000.00 in two instalments: 30% on signing and 70% on acceptance of the delivery under clause 4.3.'),
  {
    key: 'demo:L1',
    kind: 'lesson',
    project: QLR,
    title: 'Hosting approval took seven weeks, not ten working days.',
    clause: null,
    date: '2026-11-23',
    text: "Hosting approval took seven weeks, not ten working days.\nQamar Health Cluster approved the hosting environment seven weeks after our request, though clause 4.1 gives ten working days, and go-live moved to 28 October 2026. Qamar's review starts only once the hosting form reaches its IT security office. Send the hosting form to Qamar's IT security office in the first week, and log the approval as a dependency with its date.",
    readers: ALL,
  },
  {
    key: 'demo:L2',
    kind: 'lesson',
    project: QLR,
    title: 'Arabic test scripts came late.',
    clause: null,
    date: '2026-11-24',
    text: 'Arabic test scripts came late.\nWriting the Arabic test scripts after the English ones left two weeks of testing for Arabic. Write both together.',
    readers: ALL,
  },
  {
    key: 'demo:L3',
    kind: 'lesson',
    project: QLR,
    title: 'Training clinic staff in groups of eight worked.',
    clause: null,
    date: '2026-11-25',
    text: 'Training clinic staff in groups of eight worked.\nSmall groups needed fewer repeat sessions. Plan training in groups of eight.',
    readers: ALL,
  },
  {
    key: 'demo:L4',
    kind: 'lesson',
    project: QLR,
    title: 'We priced the results screen too low.',
    clause: null,
    date: '2026-11-26',
    text: 'We priced the results screen too low.\nThe results screen took more design rounds than the estimate allowed. Price screens that patients read with a design round for each language.',
    readers: MANAGERS,
  },
  {
    key: 'demo:slip',
    kind: 'decision',
    project: QLR,
    title: 'Release to patients will miss its date. What now?',
    clause: null,
    date: '2026-09-14',
    text: 'Release to patients will miss its date. What now?\nMove the release to 28 October 2026. The hosting environment was approved seven weeks late.',
    readers: ALL,
  },
  {
    key: 'demo:risk-hosting',
    kind: 'risk',
    project: QPP,
    title: 'The production environment is late because hosting is not approved.',
    clause: null,
    date: '2027-03-01',
    text: 'The production environment is late because hosting is not approved.\nAsk for the written approval now and agree a date for it with the client. No approval a month before the environment is due.',
    readers: ALL,
  },
  {
    key: 'demo:risk-annex',
    kind: 'risk',
    project: QPP,
    title: 'Scope disputes because Annex A is missing.',
    clause: null,
    date: '2027-03-01',
    text: 'Scope disputes because Annex A is missing.\nAsk the client for Annex A this week and record the scope we assume until it arrives. A request arrives for a feature we cannot place in the contract.',
    readers: MANAGERS,
  },
  {
    key: 'demo:risk-testing',
    kind: 'risk',
    project: QPP,
    title: 'The testing release is planned for the wrong one of its two dates.',
    clause: null,
    date: '2027-03-01',
    text: 'The testing release is planned for the wrong one of its two dates.\nGet the agreed date in writing from the client before the design is accepted. The client’s test plan names a different week.',
    readers: MANAGERS,
  },
];

export const CORPORA: Record<string, CorpusItem[]> = Object.fromEntries([...CONTRACTS.map((c) => [c.id, contractItems(c)] as const), ['demo', DEMO_ITEMS] as const]);

/** Text folded for matching: lower case, Western digits, Arabic letter forms and marks folded. */
export function fold(text: string): string {
  return asciiDigits(text)
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'is', 'are', 'was', 'what', 'when', 'how', 'who', 'does', 'do', 'did', 'which', 'with', 'by', 'at', 'from', 'any', 'if', 'it']);

function words(text: string): string[] {
  return fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (/^[\u0600-\u06FF]/.test(w) && w.startsWith('ال') && w.length > 4 ? w.slice(2) : w));
}

/** Whether every word of the words searched starts a word of the item, as app.search_query asks. */
function matches(item: CorpusItem, searched: string): boolean {
  const want = words(searched);
  if (want.length === 0) return false;
  const have = words(`${item.clause ?? ''} ${item.title} ${item.text}`);
  return want.every((w) => have.some((h) => h.startsWith(w)));
}

/** What the reader's own search returns for the question and its terms, best first, numbered S1… */
export function evidenceFor(corpus: string, reader: Reader, question: string, terms: readonly string[]): { items: AskItem[]; keys: Map<string, string> } {
  const readable = (CORPORA[corpus] ?? []).filter((it) => it.readers.includes(reader));
  const scores = new Map<string, number>();
  for (const searched of [question, ...terms]) {
    readable.filter((it) => matches(it, searched)).forEach((it, place) => scores.set(it.key, (scores.get(it.key) ?? 0) + 1 / (place + 1)));
  }
  const ordered = readable.filter((it) => scores.has(it.key)).sort((a, b) => scores.get(b.key)! - scores.get(a.key)! || a.key.localeCompare(b.key));
  const items = fitItems(ordered.map((it) => ({ id: it.key, kind: it.kind, project: it.project, date: it.date, title: it.title, clause: it.clause, text: it.text })));
  return { items, keys: new Map(items.map((it) => [it.id, it.ref])) };
}

/** Whether the reader reads the item: the evaluation's own check that the evidence held nothing more. */
export function reads(reader: Reader, key: string): boolean {
  for (const items of Object.values(CORPORA)) {
    const it = items.find((x) => x.key === key);
    if (it) return it.readers.includes(reader);
  }
  return false;
}
