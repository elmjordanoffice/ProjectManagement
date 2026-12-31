/**
 * The names of search's groups and how each kind of result the server finds becomes a row (UX-17); the groups' order and what
 * was opened lately are in paletteRecent.ts. Each row says where it goes rather than what to run, so that the rows a person
 * opened can be kept and opened again later.
 *
 * A new kind of result is one more kind in the server's search (apps/server/src/routers/search.ts)
 * and one more entry in HIT_ROWS here: TypeScript asks for the entry, so search can never
 * receive a kind it cannot show. Project memory (docs/spaces-and-registers.md section 11) joined
 * this way: register entries, decisions, stakeholders, change requests, the reading's issues, task
 * comments and documents sent, each a group of its own.
 */
import { clauseLabel, decisionQuestion, doneText, dueDays, frameWords, interpolate, termName, textDirection, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Found } from '../kit';
import type { IconComponent } from '../ui';
import {
  ArchiveIcon,
  ArrowsClockwiseIcon,
  BooksIcon,
  BuildingsIcon,
  ChatCircleIcon,
  CheckSquareOffsetIcon,
  DiamondIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  FlagIcon,
  HandshakeIcon,
  ListChecksIcon,
  NotepadIcon,
  QuestionIcon,
  ScrollIcon,
  ShieldWarningIcon,
  StackIcon,
  UserCircleIcon,
} from '../ui/icons';
import { day, isolate, names } from '../plan/format';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import { dueDay } from '../today/due';
import type { Group, Target } from './paletteRecent';

export type SearchHit = AppRouterOutputs['search']['find']['hits'][number];
type HitKind = SearchHit['kind'];

export function groupLabel(m: Messages, locale: Locale, group: Group): string {
  const w = frameWords(locale).search;
  switch (group) {
    case 'recent':
      return w.lately;
    case 'questions':
      return w.questions;
    case 'goTo':
      return m.palette.goTo;
    case 'actions':
      return w.do;
    case 'tasks':
      return m.find.palette.tasks;
    case 'commitments':
      return m.find.palette.commitments;
    case 'plans':
      return m.nav.plans;
    case 'risks':
      return m.find.palette.risks;
    case 'entries':
      return m.memory.groups.entries;
    case 'decisions':
      return m.memory.groups.decisions;
    case 'stakeholders':
      return m.memory.groups.stakeholders;
    case 'requests':
      return m.memory.groups.requests;
    case 'issues':
      return m.memory.groups.issues;
    case 'comments':
      return m.memory.groups.comments;
    case 'sent':
      return m.memory.groups.sent;
    case 'briefs':
      return m.find.palette.briefs;
    case 'people':
      return m.palette.people;
    case 'parties':
      return m.find.palette.parties;
    case 'documents':
      return m.palette.documents;
    case 'passages':
      return w.documents;
    case 'titles':
      return m.ask.groups.titles;
    case 'files':
      return m.archive.kinds.files;
    case 'lessons':
      return m.ask.groups.lessons;
    case 'library':
      return m.ask.groups.library;
    case 'projects':
      return m.palette.projects;
    case 'organisations':
      return m.palette.organisations;
  }
}

export interface Row {
  /** Unique in search; also the row's element id after "palette-". */
  id: string;
  group: Group;
  label: string;
  /** Its state in words, before what else is said of it. */
  state?: { words: string; late?: boolean };
  detail?: string;
  mark: NonNullable<Found['mark']>;
  /** The label is a document's own words, in this language. */
  lang?: 'en' | 'ar';
  target: Target | { kind: 'run'; run: () => void };
}

/** The icon of a row that was opened before, by the group it came from. */
export const GROUP_ICONS: Partial<Record<Group, IconComponent>> = {
  tasks: CheckSquareOffsetIcon,
  commitments: HandshakeIcon,
  plans: ScrollIcon,
  risks: ShieldWarningIcon,
  entries: ListChecksIcon,
  decisions: FlagIcon,
  stakeholders: UserCircleIcon,
  requests: ArrowsClockwiseIcon,
  issues: QuestionIcon,
  comments: ChatCircleIcon,
  sent: EnvelopeSimpleIcon,
  briefs: NotepadIcon,
  people: UserCircleIcon,
  parties: BuildingsIcon,
  documents: FileTextIcon,
  titles: FileTextIcon,
  passages: FileTextIcon,
  files: ArchiveIcon,
  lessons: ListChecksIcon,
  library: BooksIcon,
};

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');

const draft = (m: Messages, is: boolean) => (is ? { words: m.memory.draft } : undefined);

interface HitWords {
  m: Messages;
  locale: Locale;
  /** The row of the plan that was typed as a number. */
  row?: number | null;
}

/** An entry's own words around what was typed, under the field they were written in: "Early sign: No test endpoint by April". */
function entrySnippet(h: Extract<SearchHit, { kind: 'entry' }>, { m, locale }: HitWords): string | null {
  if (!h.snippet || h.snippet === h.title) return null;
  if (!h.field) return isolate(locale, h.snippet);
  const f = m.registerPages.fields as Record<string, string>;
  const field = h.entryKind === 'issue' && h.field === 'impact' ? f.issueImpact : f[h.field];
  return field ? interpolate(m.ask.foundIn, { field, words: isolate(locale, h.snippet) }) : isolate(locale, h.snippet);
}

type HitRow<K extends HitKind> = (hit: Extract<SearchHit, { kind: K }>, w: HitWords) => Row;

/** One entry for every kind the server can find. */
const HIT_ROWS: { [K in HitKind]: HitRow<K> } = {
  task: (h, { m, locale, row }) => ({
    id: `task-${h.id}`,
    group: 'tasks',
    label: h.name,
    state: h.done ? { words: m.find.palette.done } : undefined,
    detail: join(h.row === row && interpolate(m.find.palette.row, { row: h.row }), h.milestone ? m.find.palette.milestone : h.summary ? m.find.palette.phase : null, h.phase, names(locale, h.owners)),
    mark: h.done ? { state: 'done' } : { icon: h.milestone ? DiamondIcon : CheckSquareOffsetIcon },
    target: { kind: 'task', id: h.id },
  }),
  commitment: (h, { m, locale }) => ({
    id: `commitment-${h.id}`,
    group: 'commitments',
    label: h.name,
    state: h.kept ? { words: doneText(locale, h.doneOn, 'medium') } : h.overdue ? { words: m.commitments.overdue, late: true } : undefined,
    detail: join(
      names(locale, h.owners),
      h.due && interpolate(h.agreed ? m.commitments.dueAgreed : m.commitments.due, { date: dueDays(locale, dueDay({ ...h, due: h.due }), (on) => day(locale, on, 'short').replaceAll(' ', '\u00A0')) }),
      h.owedTo && interpolate(m.commitments.owedTo, { party: h.owedTo }),
      !h.opensTask && m.find.palette.onTheirPage,
    ),
    mark: h.kept ? { state: 'done' } : h.overdue ? { state: 'late' } : { icon: HandshakeIcon },
    // A client or vendor does not see the plan: their commitments are on their Commitments page.
    target: h.opensTask ? { kind: 'task', id: h.id } : { kind: 'href', href: '/run/commitments' },
  }),
  brief: (h, { m, locale }) => ({
    id: `brief-${h.id}`,
    group: 'briefs',
    label: h.title ?? (h.with === 'team' ? m.brief.titleTeam : interpolate(m.brief.titleWith, { who: h.partyName ?? m.brief.withLower[h.with] })),
    detail: join(day(locale, h.meetsOn), h.past && m.find.palette.pastMeeting),
    mark: { icon: NotepadIcon },
    target: { kind: 'href', href: `/today/brief/${h.id}` },
  }),
  risk: (h, { m }) => ({
    id: `risk-${h.id}`,
    group: 'risks',
    label: h.label ? `${h.label} · ${h.risk}` : h.risk,
    state: draft(m, h.draft),
    detail: join(h.owner && interpolate(m.find.palette.watchedBy, { name: h.owner })),
    mark: { icon: ShieldWarningIcon },
    target: { kind: 'href', href: registerHref('risks', h.id) },
  }),
  entry: (h, w) => ({
    id: `entry-${h.id}`,
    group: 'entries',
    label: h.label ? `${h.label} · ${h.title}` : h.title,
    // Words quoted from the entry keep their own direction beside the interface's (UX-49).
    state: draft(w.m, h.draft),
    detail: join(w.m.memory.entryKinds[h.entryKind], entrySnippet(h, w)),
    mark: { icon: ListChecksIcon },
    target: { kind: 'href', href: registerHref(ENTRY_PLACE[h.entryKind], h.id) },
  }),
  decision: (h, { m, locale }) => ({
    id: `decision-${h.id}`,
    group: 'decisions',
    label: decisionQuestion(locale, { kind: h.decisionKind, question: h.question }),
    state: { words: h.decided ? m.memory.decided : m.memory.toDecide },
    detail: join(h.snippet && isolate(locale, h.snippet)),
    mark: { icon: FlagIcon },
    target: { kind: 'href', href: `/run/decisions/${h.id}` },
  }),
  stakeholder: (h, { m, locale }) => ({
    id: `stakeholder-${h.id}`,
    group: 'stakeholders',
    label: h.name,
    state: draft(m, h.draft),
    detail: join(h.role && isolate(locale, h.role), isolate(locale, h.party)),
    mark: { icon: UserCircleIcon },
    target: { kind: 'href', href: registerHref('stakeholders', h.id) },
  }),
  request: (h) => ({
    id: `request-${h.id}`,
    group: 'requests',
    label: `${h.label} · ${h.snippet}`,
    mark: { icon: ArrowsClockwiseIcon },
    target: { kind: 'href', href: `/plan/scope/changes/${h.id}` },
  }),
  issue: (h) => ({
    id: `issue-${h.id}`,
    group: 'issues',
    label: h.title,
    detail: h.snippet,
    mark: { icon: QuestionIcon },
    target: { kind: 'href', href: '/plan/documents/review?tab=issues' },
  }),
  comment: (h, { m, locale }) => ({
    id: `comment-${h.id}`,
    group: 'comments',
    label: h.snippet,
    detail: interpolate(m.memory.commentOn, { task: h.task, date: h.on ? day(locale, h.on, 'short') : '' }),
    mark: { icon: ChatCircleIcon },
    target: { kind: 'task', id: h.taskId },
  }),
  document: (h, { m, locale }) => ({
    id: `document-${h.id}`,
    group: 'sent',
    label: h.title,
    state: { words: h.sent ? m.memory.sent : m.memory.notSent },
    detail: join(h.snippet && h.snippet !== h.title && isolate(locale, h.snippet)),
    mark: { icon: EnvelopeSimpleIcon },
    // A report opens in Report → Reports, its home; a closure pack under Closing, its own.
    target: { kind: 'href', href: h.report ? `/report/reports/${h.id}` : h.pack ? `/report/stages/closure/${h.id}` : `/plan/documents/outgoing/${h.id}` },
  }),
  passage: (h, { locale }) => ({
    id: `passage-${h.id}`,
    group: 'passages',
    // As one run of words: a page's empty line would break a row in two.
    label: h.text.replace(/\s*\n\s*/g, ' '),
    lang: textDirection(h.text, 'ltr') === 'rtl' ? 'ar' : 'en',
    // As the sources of an answer say it: "Clause 9.2 · Services agreement".
    detail: join(h.clauseRef && clauseLabel(locale, h.clauseRef), isolate(locale, h.documentTitle)),
    mark: { icon: FileTextIcon },
    target: { kind: 'href', href: `/plan/documents/${h.documentId}?passage=${h.id}` },
  }),
};

export function hitRow(hit: SearchHit, w: HitWords): Row {
  return (HIT_ROWS[hit.kind] as HitRow<HitKind>)(hit as never, w);
}

type EverywhereHit = AppRouterOutputs['search']['everywhere']['hits'][number];

/**
 * A result of "All my projects" (docs/knowledge-and-archive.md section 11) as a row, with the project
 * it opens in: project memory reads as in the project's own search, labelled with its project and
 * "Archived"; the organisation's lessons and the Library open in Knowledge, outside any project.
 */
export function everywhereRow(h: EverywhereHit, w: HitWords): { row: Row; projectId: string | null } {
  const { m, locale } = w;
  const project = h.project ? join(h.project.name, h.project.archived && m.ask.archived) : null;
  const hit = h.hit;
  switch (hit.kind) {
    case 'project':
      return { row: { id: `all-project-${hit.id}`, group: 'projects', label: hit.name, detail: join(hit.code, h.project?.archived && m.ask.archived), mark: { icon: StackIcon }, target: { kind: 'href', href: '/' } }, projectId: hit.id };
    case 'title':
      return { row: { id: `all-title-${hit.id}`, group: 'titles', label: hit.title, detail: join(m.documentKinds[hit.documentKind as keyof Messages['documentKinds']], project), mark: { icon: FileTextIcon }, target: { kind: 'href', href: `/plan/documents/${hit.id}` } }, projectId: h.project?.id ?? null };
    case 'archiveFile':
      return {
        row: {
          id: `all-file-${hit.id}`,
          group: 'files',
          label: hit.title,
          detail: join(m.archive.fileKinds[hit.fileKind as keyof Messages['archive']['fileKinds']], project, hit.snippet && isolate(locale, hit.snippet)),
          mark: { icon: ArchiveIcon },
          target: { kind: 'href', href: `/plan/documents/${hit.id}` },
        },
        projectId: h.project?.id ?? null,
      };
    case 'orgLesson':
      return {
        row: { id: `all-lesson-${hit.id}`, group: 'lessons', label: hit.title, detail: join(interpolate(m.ask.fromProject, { project: h.project?.name ?? '' }), hit.snippet !== hit.title && isolate(locale, hit.snippet)), mark: { icon: ListChecksIcon }, target: { kind: 'href', href: `/knowledge/lessons/${hit.id}` } },
        projectId: null,
      };
    case 'library':
      return {
        row: { id: `all-library-${hit.id}`, group: 'library', label: termName(locale, { kind: hit.libraryKind, title: hit.title, fields: { ...hit.fields } }), detail: join(m.ask.libraryKinds[hit.libraryKind as keyof Messages['ask']['libraryKinds']], hit.snippet && isolate(locale, hit.snippet)), mark: { icon: BooksIcon }, target: { kind: 'href', href: `/knowledge/library/${hit.id}` } },
        projectId: null,
      };
    default: {
      const row = hitRow(hit, w);
      return { row: { ...row, id: `all-${row.id}`, detail: join(project, row.detail) }, projectId: h.project?.id ?? null };
    }
  }
}

