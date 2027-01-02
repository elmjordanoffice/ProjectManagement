/**
 * Everything that is written in the app and not yet sent, by its kind: what it belongs to, and whether this device may keep
 * it. A draft is named by the person, the organisation, the project, its kind and the record it is about, so it is never
 * offered to somebody else, in another project, or for another record.
 */
import { DRAFT, keptKey } from '../lib/kept';
import type { KeptKey } from '../lib/local';

const inProject = { of: 'project', on: 'device' } as const;
const inOrganisation = { of: 'organisation', on: 'device' } as const;
/**
 * Never written on the device: a person's private review, how sure somebody is of their work, and the words that go with that;
 * and a message's own words, which whoever wrote them may still take away.
 * It stays in the tab's memory, so it is there again when a panel is, and gone when the app is loaded again.
 */
const inMemory = { of: 'project', on: 'memory' } as const;

export const DRAFTS = {
  /** A task's own. */
  comment: inProject,
  taskName: inProject,
  /** The short form of a new task: its name, its phase, who does it and when it is due. */
  newTask: inProject,
  taskNote: inProject,
  /** What was said about anything else, under its record. */
  thread: inProject,
  message: inProject,
  /** The day the contract gives a task, a second one, and where it gives them. */
  contractDate: inProject,
  /** An item for the backlog with its conditions, and what a project is kept as for the next ones. */
  newItem: inProject,
  template: inProject,
  /** The day a share of the fee fell due, and what happened on it. */
  contractEvent: inProject,
  /** What a paper that couldn't be read is kept as. */
  keptInstead: inProject,
  /** Whom a meeting to prepare for is with, its day and its name. */
  meeting: inProject,
  outbox: inProject,
  entry: inProject,
  entryAside: inProject,
  lesson: inProject,
  /** What may happen here, as a lesson of another project is made into a risk: by the project and the lesson. */
  lessonRisk: inProject,
  plannedMessage: inProject,
  stakeholder: inProject,
  /** Somebody who is being added, by the side they come from where the page has said it; and what is corrected of a person or a company. */
  newPerson: inProject,
  person: inProject,
  company: inProject,
  draftWords: inProject,
  request: inProject,
  requestReason: inProject,
  /** The words of a change request's own paper. */
  changePaper: inProject,
  excuse: inProject,
  agreedChange: inProject,
  /** What a benefit is, and how it is measured: by the benefit and which of the two. */
  benefit: inProject,
  benefitReason: inProject,
  /** A value of a benefit that is being recorded or corrected. */
  benefitValue: inProject,
  /** The dates and words of a milestone's delivery and the client's answer, by which of the two is written. */
  delivery: inProject,
  /** When a sprint's review was held, who took part and what comes next. */
  reviewRecord: inProject,
  /** What an item of a sprint is returned with, and what was answered for the client. */
  itemAnswer: inProject,
  /** Why a check of a stage is ready or left out. */
  stageCheck: inProject,
  /** Why a check of the archive stays open, and the words a project is archived or restored with. */
  archiveReason: inProject,
  /** The answer to a way to fail, by the way or the sign it is given to. */
  wayAnswer: inProject,
  entryNote: inProject,
  /** What was said when word came on something that was waited for, and the day it came. */
  heard: inProject,
  /** A test for a deliverable, and what a check of one found. */
  newCheck: inProject,
  checkResult: inProject,
  question: inProject,
  decisionReason: inProject,
  decisionOption: inProject,
  decisionOutcome: inProject,
  /** The sponsor's answer to what they were asked, on their Today and on the decision's page. */
  sponsorAnswer: inProject,
  clientAnswer: inProject,
  /** The client's answer to a delivery, on their Today: accepted or not, and the words that go with it. */
  deliveryAnswer: inProject,
  /** A fact that is being added by hand, by its kind. */
  newFact: inProject,
  factChange: inProject,
  factAside: inProject,
  contractTerms: inProject,
  packAnswer: inProject,
  packWords: inProject,
  /** Why what a closure pack hands over came late. */
  packLate: inProject,
  reportWords: inProject,
  reportFigure: inProject,
  savedReport: inProject,
  reportQuery: inProject,
  /** When the reports of one line of the communication plan are due. */
  reportDays: inProject,
  /** What is written on a paper that goes out: by the paper and what of it. */
  paper: inProject,
  /** What is said of a file: by the file and what of it. */
  file: inProject,
  budgetLine: inProject,
  cost: inProject,
  sprintItem: inProject,
  sprintGoal: inProject,
  sprintDays: inProject,
  boardColumns: inProject,
  release: inProject,
  /** What of a plan or a kick-off paper isn't with the server, by its kind. */
  planWords: inProject,
  kickoffWords: inProject,
  statusNote: inProject,
  /** The rule that dates a promise, by the rule, or by the fact or the clause that a new one is for. */
  dueRule: inProject,
  /** What fills a gap of a plan or answers a point of the second opinion in the plan's own words, by the point's card. */
  planPoint: inProject,
  /** The day an answer to a pack is asked by. */
  answerBy: inProject,
  /** Lines typed one after another, by what they are added to: the next one, and those that are on their way or were refused. */
  typedLine: inProject,
  libraryItem: inOrganisation,
  /** A project that is being started: all of it but its files. */
  newProject: inOrganisation,
  /** Why an archived project of the organisation's is brought back, from the page of all of them. */
  restoreReason: inOrganisation,
  review: inMemory,
  /** What a message is being turned into. It begins with somebody else's words, which go when they remove them. */
  fromMessage: inMemory,
  /** The answer on My day to when a piece will be done, or how sure its owner is, with what would help. */
  ownAnswer: inMemory,
  habit: inMemory,
  checkIn: inMemory,
  landing: inMemory,
} as const;

export type DraftKind = keyof typeof DRAFTS;

/** Who writes, and where. */
export interface Whose {
  person: string;
  organisation: string;
  project: string | null;
}

/** The record of something that has none yet. */
export const NEW = 'new';

/** What a draft is called. One that the device may not keep, or that is nobody's, has a name that isn't one of the device's. */
export type DraftName = KeptKey | `memory.${string}`;
export function draftName(kind: DraftKind, record: string, whose: Whose | null): DraftName {
  const { of, on } = DRAFTS[kind];
  const name = `${DRAFT}.${kind}.${record}`;
  if (!whose) return `memory.${name}`;
  const where = `${whose.organisation}.${of === 'project' ? (whose.project ?? 'none') : 'all'}`;
  return on === 'device' ? keptKey(whose.person, where, name) : `memory.${whose.person}.${where}.${name}`;
}
