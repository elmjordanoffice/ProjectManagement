/**
 * How the work runs (docs/delivery-and-agile.md sections 3, 4.4 and 5; decisions E45, E46 and E49).
 * The database keeps `predictive`, `agile` and `hybrid`; the interface says Step by step, Sprints and
 * Mixed. Until the project manager chooses, a project reads as Step by step: no sprint page shows,
 * and nothing is lost by waiting. The approach changes which sub-pages exist, never whether a space
 * opens. With Deputy off, code lists the contract's passages that use the words of a fixed list, and
 * suggests nothing.
 */
import type { DeliveryApproach } from '../path';
import type { ProjectRole } from '../roles';
import type { ItemKind } from './model';

/** The approaches as the interface names them; Continuous flow (3f-b) is agile work with no sprints. */
export const APPROACH_CHOICES = ['step_by_step', 'sprints', 'mixed', 'flow'] as const;
export type ApproachChoice = (typeof APPROACH_CHOICES)[number];

/** How agile work runs: in sprints, or as continuous flow with no sprints. */
export type Cadence = 'sprints' | 'flow';

/** How each choice is stored. */
export const APPROACH_STORED: Readonly<Record<ApproachChoice, { approach: DeliveryApproach; cadence: Cadence | null }>> = {
  step_by_step: { approach: 'predictive', cadence: null },
  sprints: { approach: 'agile', cadence: 'sprints' },
  mixed: { approach: 'hybrid', cadence: 'sprints' },
  flow: { approach: 'agile', cadence: 'flow' },
};

/**
 * How a project's work runs as it reads now: the stored approach once chosen, Step by step until then
 * (E45). Agile work with the cadence `flow` is Continuous flow; with no cadence given, it is Sprints.
 */
export function approachOf(project: { approach: DeliveryApproach; chosenAt: string | null; cadence?: Cadence | null }): { choice: ApproachChoice; chosen: boolean } {
  if (project.chosenAt === null) return { choice: 'step_by_step', chosen: false };
  if (project.approach === 'agile') return { choice: project.cadence === 'flow' ? 'flow' : 'sprints', chosen: true };
  return { choice: project.approach === 'hybrid' ? 'mixed' : 'step_by_step', chosen: true };
}

/** What the approach changes (section 5.2). */
export interface ProjectShape {
  /** What the Schedule holds: phases and milestones; milestones, releases and the sprint lane; both, with the sprint lane inside the phases that run in sprints; or, in continuous flow, milestones and releases with no dates for items. */
  schedule: 'phases' | 'releases_and_sprints' | 'phases_and_sprints' | 'releases';
  /** Where the work is planned. */
  planned: 'schedule' | 'backlog' | 'both';
  /** Which board the work moves on: Run → Tasks, Run → Sprint, each for its own work, or Run → Flow. */
  board: 'tasks' | 'sprint' | 'both' | 'flow';
  /** How the finish is forecast: step 3c's; by release from the points done per sprint; step 3c's for the Schedule with each release's milestone held to its release; or by release from the items finished per week. */
  forecast: 'step_by_step' | 'releases' | 'mixed' | 'releases_by_week';
  /** The ceremonies: none; planning, the stand-up, the review and the retrospective; or, in continuous flow, the stand-up and the retrospective. */
  ceremonies: false | 'sprint' | 'flow';
  /** The status rule's version. */
  ruleVersion: 1 | 2;
}

export function projectShape(choice: ApproachChoice): ProjectShape {
  switch (choice) {
    case 'step_by_step':
      return { schedule: 'phases', planned: 'schedule', board: 'tasks', forecast: 'step_by_step', ceremonies: false, ruleVersion: 1 };
    case 'sprints':
      return { schedule: 'releases_and_sprints', planned: 'backlog', board: 'sprint', forecast: 'releases', ceremonies: 'sprint', ruleVersion: 2 };
    case 'mixed':
      return { schedule: 'phases_and_sprints', planned: 'both', board: 'both', forecast: 'mixed', ceremonies: 'sprint', ruleVersion: 2 };
    case 'flow':
      return { schedule: 'releases', planned: 'backlog', board: 'flow', forecast: 'releases_by_week', ceremonies: 'flow', ruleVersion: 2 };
  }
}

/** The views of Plan → Backlog and Run → Sprint (section 3.1). */
export const BACKLOG_VIEWS = ['backlog', 'epics', 'releases'] as const;
export type BacklogView = (typeof BACKLOG_VIEWS)[number];
export const SPRINT_VIEWS = ['sprint', 'board', 'standup'] as const;
export type SprintView = (typeof SPRINT_VIEWS)[number];
/** The views of Run → Flow (section 14.1). */
export const FLOW_VIEWS = ['board', 'over-time', 'age'] as const;
export type FlowView = (typeof FLOW_VIEWS)[number];

/** What one person is offered of the backlog and the sprint (section 3.4), and how Run → Tasks and the Schedule change. */
export interface AgileNav {
  /** Plan → Backlog, null when not offered. */
  backlog: {
    views: BacklogView[];
    /** Only the items shared with their party: a client or vendor representative. */
    sharedOnly: boolean;
    estimates: boolean;
    order: boolean;
    add: Exclude<ItemKind, 'epic'>[];
    share: boolean;
  } | null;
  /** Run → Sprint, null when not offered. */
  sprint: {
    views: SprintView[];
    /** Plan, start and close sprints, set the columns, record stand-ups for others, reviews and retrospectives. */
    runs: boolean;
    move: 'any' | 'own' | 'none';
    review: 'record' | 'read';
    retrospective: boolean;
    accept: boolean;
  } | null;
  /** Run → Flow, null when not offered: a project in continuous flow, as Run → Sprint is offered on one in sprints. */
  flow: {
    views: FlowView[];
    /** Set the columns and their limits, record stand-ups for others, start a retrospective. */
    runs: boolean;
    move: 'any' | 'own' | 'none';
    /** The stand-up and the retrospective: the team's own, never the sponsor's. */
    standup: boolean;
    retrospective: boolean;
  } | null;
  /** Run → Tasks keeps its own Board: Step by step and Mixed. */
  tasksBoard: boolean;
  /** The Schedule's lane of sprints. */
  sprintLane: boolean;
}

/** A person's responsibilities on top of their role (E49), and what the backlog holds for their party. */
export interface AgileWho {
  role: ProjectRole | null;
  teamLead: boolean;
  productOwner: boolean;
  /** For a client or vendor representative: an item is shared with their party. */
  sharedWithParty: boolean;
}

/**
 * Navigation by approach (sections 3.3 and 3.4): on a Step by step project, or one whose approach is
 * not chosen, no role is offered a backlog, a sprint or any sprint word. On a Mixed project, Run →
 * Sprint is offered once a phase runs in sprints.
 */
export function agileNav(choice: ApproachChoice, who: AgileWho, opts: { phaseInSprints: boolean }): AgileNav {
  const none: AgileNav = { backlog: null, sprint: null, flow: null, tasksBoard: true, sprintLane: false };
  if (choice === 'step_by_step') return none;
  const { role, teamLead, productOwner } = who;
  const manager = role === 'manager' || role === 'co_manager';
  const team = role === 'team';
  const representative = role === 'client_rep' || role === 'vendor_rep';
  const sprintsOffered = choice === 'sprints' || (choice === 'mixed' && opts.phaseInSprints);
  const base = { ...none, tasksBoard: choice === 'mixed', sprintLane: choice !== 'flow' };
  if (representative) {
    if (!who.sharedWithParty) return base;
    const po = role === 'client_rep' && productOwner;
    return { ...base, backlog: { views: ['backlog', 'releases'], sharedOnly: true, estimates: po, order: po, add: [], share: false } };
  }
  if (!(manager || team || role === 'sponsor')) return base;
  const leads = manager || teamLead;
  const backlog: NonNullable<AgileNav['backlog']> = {
    views: [...BACKLOG_VIEWS],
    sharedOnly: false,
    estimates: true,
    order: leads || productOwner,
    add: leads || productOwner ? ['story', 'bug', 'task'] : team ? ['bug'] : [],
    share: role === 'manager',
  };
  if (choice === 'flow') {
    const flow: NonNullable<AgileNav['flow']> =
      role === 'sponsor'
        ? { views: [...FLOW_VIEWS], runs: false, move: 'none', standup: false, retrospective: false }
        : { views: [...FLOW_VIEWS], runs: leads, move: leads ? 'any' : 'own', standup: true, retrospective: true };
    return { ...base, backlog, flow };
  }
  if (!sprintsOffered) return { ...base, backlog };
  const sprint: NonNullable<AgileNav['sprint']> =
    role === 'sponsor'
      ? { views: ['sprint', 'board'], runs: false, move: 'none', review: 'read', retrospective: false, accept: false }
      : {
          views: [...SPRINT_VIEWS],
          runs: leads,
          move: leads ? 'any' : 'own',
          review: leads ? 'record' : 'read',
          retrospective: true,
          accept: productOwner,
        };
  return { ...base, backlog, sprint };
}

// ---------------------------------------------------------------------------------------------
// The suggested approach, with Deputy off
// ---------------------------------------------------------------------------------------------

/**
 * The fixed list of words that bear on how the work runs (section 4.4), in either language. Code only
 * finds them: it suggests nothing, so a choice is never made for the project manager.
 */
export const APPROACH_WORDS = {
  en: ['sprint', 'sprints', 'iteration', 'iterations', 'increment', 'increments', 'backlog', 'product owner', 'release', 'releases', 'agile', 'scrum', 'kanban'],
  ar: ['دورة', 'دورات', 'تكرار', 'تكرارات', 'إصدار', 'إصدارات', 'مالك المنتج', 'قائمة العمل', 'سكرم', 'كانبان'],
} as const;

/** Arabic text compared without its short vowels, tatweel or the forms of alef and taa marbuta, as people write them freely. */
function foldArabic(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EN_WORDS = new RegExp(`(?<![A-Za-z])(${[...APPROACH_WORDS.en].sort((a, b) => b.length - a.length).map((w) => escape(w).replace(/ /g, '\\s+')).join('|')})(?![A-Za-z])`, 'gi');
/** An Arabic word may carry the joined prefixes of a conjunction (و، ف) and a preposition or the article (ب، ل، ك، ال، بال، لل); a letter after it makes another word. */
const AR_WORDS = new RegExp(`(?<![\\u0621-\\u064A])(?:[وف])?(?:بال|كال|لل|ال|ب|ل|ك)?(${[...APPROACH_WORDS.ar].map((w) => escape(foldArabic(w)).replace(/ /g, '\\s+')).join('|')})(?![\\u0621-\\u064A])`, 'g');

/** A contract passage as the reading split it. */
export interface ApproachPassage {
  id: string;
  clause: string | null;
  text: string;
}

/** The passages that use a word of the list, in the contract's order, each with the words found in it (lower case English, folded Arabic) and the first of them as the passage writes it. */
export function approachPassages(passages: readonly ApproachPassage[]): { passage: ApproachPassage; words: string[]; quote: string }[] {
  return passages.flatMap((passage) => {
    const english = [...passage.text.matchAll(EN_WORDS)].map((m) => m[1]!);
    const arabic = [...foldArabic(passage.text).matchAll(AR_WORDS)].map((m) => m[1]!.replace(/\s+/g, ' '));
    const words = [...new Set([...english.map((w) => w.toLowerCase().replace(/\s+/g, ' ')), ...arabic])];
    if (words.length === 0) return [];
    return [{ passage, words, quote: english[0] ?? asWritten(passage.text, arabic[0]!) }];
  });
}

/** Folding takes marks out of an Arabic word, so where it stands is found again: from the first of its words to the last, as they are written. */
function asWritten(text: string, folded: string): string {
  const parts = folded.split(' ');
  const written = [...text.matchAll(/\S+/g)].map((m) => ({ from: m.index, word: m[0].replace(/[،؛.:؟!»)]+$/, '') }));
  const at = written.findIndex((_, i) => parts.every((part, n) => foldArabic(written[i + n]?.word ?? '').includes(part)));
  const last = written[at + parts.length - 1];
  return last ? text.slice(written[at]!.from, last.from + last.word.length) : '';
}
