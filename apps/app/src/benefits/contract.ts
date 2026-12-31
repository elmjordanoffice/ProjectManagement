import type { BenefitVerdictKey, MeasureChange, Sharing } from '@almodeer/domain';
import type { LiveBy } from '@almodeer/i18n';
import type { DismissedGap, Entry, OpenGap } from '../registers/data';
import type { ExportAsked } from '../registers/ExportPanel';
import type { KeptKey } from '../lib/local';
import type { ClauseAt } from '../registers/clauseAt';
import type { Back, Keep } from '../registers/useSaid';
import type { Asked } from '../ui/untilHere';
import type { BenefitItem, BenefitPage, ImportPreview, ImportsData } from './data';
import type { Kind } from './recording';

/** Benefits, one benefit and importing their values as they are handed what they show and what their buttons do, so that they can be looked at without a server. */

export type { Back };

/** Someone who may answer for a benefit, or be named in it. */
export interface Answerer {
  id: string;
  name: string;
  /** What they do here, and for whom. */
  role: string | null;
  party: string;
  /** The reader answers for it. */
  me: boolean;
}

/** A benefit with the deliverables it rests on, and where its words come from. */
export interface BenefitRow extends BenefitItem {
  restsOn: readonly string[];
  /** The clauses it is quoted from, by their numbers. For the managers. */
  clauses: readonly string[];
  /** The tasks and records it was drafted from. */
  refs: readonly string[];
}

/** A value to record or to correct. */
export interface ValueInput {
  kind: Kind;
  for: string;
  value: string;
  from: string | null;
  note: string | null;
  /** Why it changes, where it corrects one. */
  why: string | null;
}

/** The words of a benefit, as a person writes them. */
export interface BenefitInput {
  title: string;
  description: string | null;
  measure: string | null;
  startingValue: string | null;
  target: string | null;
  targetDate: string | null;
  ownerId: string | null;
  sharing: Sharing;
}

export interface BenefitsSeen {
  today: string;
  manages: boolean;
  /** Values and verdicts are still recorded then; nothing else changes. */
  archivedOn: string | null;
  benefits: readonly BenefitRow[];
  /** Those nobody has confirmed. For the managers. */
  drafts: readonly Entry[];
  /** What a benefit still lacks, with nobody having said that it is fine. For the managers. */
  gaps: readonly OpenGap[];
  answerers: readonly Answerer[];
  /** The day go-live is due or planned, while that is still to come. */
  liveBy: LiveBy | null;
}

export interface RecordActs {
  record: (benefit: Pick<BenefitItem, 'id'>, input: ValueInput) => Promise<void>;
}

export interface BenefitsActs extends RecordActs {
  did: Keep;
  add: (input: BenefitInput) => Promise<{ id: string; label: string }>;
  /** Its words, over the version it was written on; what they stand among stays as `entry` has it. */
  change: (entry: Entry, input: BenefitInput, version: number) => Promise<void>;
  confirm: (drafts: readonly Entry[]) => Promise<void>;
  setAside: (entry: Pick<Entry, 'id' | 'version'>, why: string | null) => Promise<void>;
  /** It is fine that the benefit lacks what the page asks about. */
  excuse: (gap: Pick<OpenGap, 'key'>, why: string) => Promise<Back>;
  exportLink: (asked: ExportAsked) => Promise<{ url: string }>;
}

export interface BenefitSeen extends Omit<BenefitPage, 'benefit'> {
  benefit: BenefitRow;
  /** Its record in the register: its description, who else is named, and its words to change. */
  entry: Entry | null;
  /** The record couldn't be read, so nothing of the benefit's words can be changed yet. */
  entryLost?: Asked | null;
  /** Where its words are written. */
  written: readonly ClauseAt[];
  owner: Answerer | null;
  answerers: readonly Answerer[];
  gap: OpenGap | null;
  /** Someone said that what it lacks is fine. */
  excused: DismissedGap | null;
  /** Where this device keeps that the letter to whoever answers for it went. */
  letterKept: KeptKey;
  /** The day go-live is due or planned, while that is still to come. */
  liveBy: LiveBy | null;
}

export interface BenefitActs extends RecordActs {
  did: Keep;
  setMeasure: (benefit: Pick<BenefitItem, 'id' | 'version'>, change: MeasureChange) => Promise<void>;
  /** Each can be taken back: a verdict that ends the measuring by measuring again. */
  judge: (benefit: Pick<BenefitItem, 'id'>, verdict: BenefitVerdictKey, why: string | null) => Promise<void>;
  change: BenefitsActs['change'];
  /** The benefit leaves the list, so its page is left too. */
  setAside: BenefitsActs['setAside'];
  excuse: BenefitsActs['excuse'];
  ask: (gap: Pick<DismissedGap, 'key'>) => Promise<void>;
}

export interface ImportSeen {
  today: string;
  /** Two of the project's own, for the example of what a file holds. */
  examples: readonly Pick<BenefitItem, 'label' | 'title' | 'latest' | 'measure'>[];
  past: ImportsData;
}

/** A file that was read, and what each of its rows would do. */
export interface ReadValues {
  name: string;
  preview: ImportPreview;
  /** Records its values, and corrects those that differ where a reason is given. */
  apply: (why: string | null) => Promise<{ id: string; kept: number }>;
}

export interface ImportActs {
  did: Keep;
  /** Asks for a file and reads it; null where none was chosen. A file that can't be read is an error whose message says why. */
  choose: () => Promise<ReadValues | null>;
  undo: (id: string) => Promise<void>;
}
