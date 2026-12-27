import type { PartyKind, QualityStatus } from '@almodeer/domain';
import type { HandActs } from '../../contract/byHand/useByHand';
import type { ChangeItem } from '../../money/data';
import type { Check } from '../data';
import type { ExportAsked } from '../ExportPanel';
import type { Back, Keep } from '../useSaid';
import type { ContractTest, ScopeDeliverable, ScopeEdge, ScopeSeen } from './compose';

/** Scope and quality as it is handed what it shows and what its buttons do, so that it can be looked at without a server. */

export type { ContractTest, ScopeDeliverable, ScopeEdge, ScopeSeen };
export type { Back };

/** What the deliverables' buttons do. Each is done when it resolves, with the page read again; one that can be taken back gives the way. */
export interface ScopeActs {
  did: Keep;
  /** Writes down a deliverable by hand. */
  add: HandActs['add'];
  /** Changes one that was added by hand, or takes it off the list. */
  change: HandActs['change'];
  takeOff: HandActs['takeOff'];
  /** Makes a milestone in the plan for a deliverable that has none, and links the two. */
  makeMilestone: (deliverable: ScopeDeliverable) => Promise<Back>;
  /** Sets the contract's own test on the deliverables that it is about. */
  useTest: (test: ContractTest) => Promise<Back>;
  /** Links each to the milestone suggested for it. */
  linkSuggested: (deliverables: readonly ScopeDeliverable[]) => Promise<Back>;
  link: (deliverable: ScopeDeliverable, workId: string) => Promise<Back>;
  unlink: (deliverable: ScopeDeliverable) => Promise<Back>;
  /** `testId` is the contract's criterion that the words come from. */
  addCheck: (input: { deliverableId: string; words: string; testId: string | null }) => Promise<Back>;
  record: (check: Check, input: { status: QualityStatus; on: string | null; evidence: string | null }) => Promise<void>;
  confirmDrafts: (drafts: readonly Check[]) => Promise<void>;
  setAsideDraft: (draft: Check) => Promise<void>;
  /** They need no criteria, or it is fine that they were accepted with a check open. */
  excuse: (kind: 'criteria' | 'openChecks', deliverables: readonly ScopeDeliverable[], reason: string) => Promise<Back>;
  unexcuse: (kind: 'criteria' | 'openChecks', deliverable: ScopeDeliverable) => Promise<void>;
  /** The milestone or the task, where its delivery and its acceptance are recorded. */
  openWork: (id: string) => void;
  exportLink: (asked: ExportAsked) => Promise<{ url: string }>;
}

export interface ChangesSeen {
  projectId: string;
  today: string;
  readOnly: boolean;
  /** The latest first. */
  log: readonly ChangeItem[];
  /** Those who may have asked. */
  askers: readonly Asker[];
  edge: ScopeEdge;
}

export interface RequestInput {
  words: string;
  receivedOn: string;
  origin: 'client' | 'our_side';
  fromPersonId: string | null;
}

export interface ChangesActs {
  record: (input: RequestInput) => Promise<{ id: string; label: string }>;
  /** At the version the person last saw: the server refuses an older one. */
  reword: (request: Pick<ChangeItem, 'id' | 'version'>, input: Omit<RequestInput, 'origin'>) => Promise<void>;
  setAssessBy: (request: ChangeItem, day: string) => Promise<void>;
  exportLink: (asked: ExportAsked) => Promise<{ url: string }>;
}

/** Someone who may have asked for a change. */
export interface Asker {
  id: string;
  name: string;
  party: string | null;
  /** Which side their party is on; null when it isn't known. */
  side: PartyKind | null;
}
