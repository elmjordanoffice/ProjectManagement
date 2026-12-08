/**
 * The command palette's group names and how each kind of result the server finds becomes a row
 * (UX-17); the groups' order and Recent are in paletteRecent.ts. Each row says where it goes rather
 * than what to run, so the rows a person opened can be kept as Recent and opened again later.
 *
 * A new kind of result is one more kind in the server's search (apps/server/src/routers/search.ts)
 * and one more entry in HIT_ROWS here: TypeScript asks for the entry, so the palette can never
 * receive a kind it cannot show. Project memory, in Phase 3b, joins this way.
 */
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { IconComponent } from '../ui';
import {
  BuildingsIcon,
  CheckSquareOffsetIcon,
  DiamondIcon,
  FileTextIcon,
  HandshakeIcon,
  NotepadIcon,
  ScrollIcon,
  ShieldWarningIcon,
  UserCircleIcon,
} from '../ui/icons';
import { day, names } from '../plan/format';
import type { Group, Target } from './paletteRecent';

export { GROUPS, inGroupOrder, keptFrom, RECENT_MAX, remembered, type Group, type Kept, type Target } from './paletteRecent';

export type SearchHit = AppRouterOutputs['search']['find']['hits'][number];
export type HitKind = SearchHit['kind'];

export function groupLabel(m: Messages, group: Group): string {
  switch (group) {
    case 'recent':
      return m.find.palette.recent;
    case 'goTo':
      return m.palette.goTo;
    case 'actions':
      return m.palette.actions;
    case 'tasks':
      return m.find.palette.tasks;
    case 'commitments':
      return m.find.palette.commitments;
    case 'plans':
      return m.nav.plans;
    case 'risks':
      return m.find.palette.risks;
    case 'briefs':
      return m.find.palette.briefs;
    case 'people':
      return m.palette.people;
    case 'parties':
      return m.find.palette.parties;
    case 'documents':
      return m.palette.documents;
    case 'passages':
      return m.palette.passages;
    case 'projects':
      return m.palette.projects;
    case 'organisations':
      return m.palette.organisations;
  }
}

export interface Row {
  /** Unique in the palette; also the row's element id after "palette-". */
  id: string;
  group: Group;
  label: string;
  detail?: string;
  icon: IconComponent;
  /** The language of the label, when it is the document's rather than the interface's. */
  lang?: 'en' | 'ar';
  target: Target | { kind: 'run'; run: () => void };
}

/** The icon a kept row is shown with, by the group it came from. */
export const GROUP_ICONS: Partial<Record<Group, IconComponent>> = {
  tasks: CheckSquareOffsetIcon,
  commitments: HandshakeIcon,
  plans: ScrollIcon,
  risks: ShieldWarningIcon,
  briefs: NotepadIcon,
  people: UserCircleIcon,
  parties: BuildingsIcon,
  documents: FileTextIcon,
  passages: FileTextIcon,
};

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');

interface HitWords {
  m: Messages;
  locale: Locale;
}

type HitRow<K extends HitKind> = (hit: Extract<SearchHit, { kind: K }>, w: HitWords) => Row;

/** One entry for every kind the server can find. */
export const HIT_ROWS: { [K in HitKind]: HitRow<K> } = {
  task: (h, { m, locale }) => ({
    id: `task-${h.id}`,
    group: 'tasks',
    label: h.name,
    detail: join(
      interpolate(m.find.palette.row, { row: h.row }),
      h.milestone ? m.find.palette.milestone : h.summary ? m.find.palette.phase : null,
      h.phase,
      names(locale, h.owners),
      h.done && m.find.palette.done,
    ),
    icon: h.milestone ? DiamondIcon : CheckSquareOffsetIcon,
    target: { kind: 'task', id: h.id },
  }),
  commitment: (h, { m, locale }) => ({
    id: `commitment-${h.id}`,
    group: 'commitments',
    label: h.name,
    detail: join(
      names(locale, h.owners),
      h.due && interpolate(m.commitments.due, { date: day(locale, h.due, 'short') }),
      h.owedTo && interpolate(m.commitments.owedTo, { party: h.owedTo }),
      h.kept ? m.commitments.kept : h.overdue && m.commitments.overdue,
      !h.opensTask && m.find.palette.onTheirPage,
    ),
    icon: HandshakeIcon,
    // A client or vendor does not see the plan: their commitments are on their Commitments page.
    target: h.opensTask ? { kind: 'task', id: h.id } : { kind: 'href', href: '/run/commitments' },
  }),
  brief: (h, { m, locale }) => ({
    id: `brief-${h.id}`,
    group: 'briefs',
    label: h.title ?? (h.with === 'team' ? m.brief.titleTeam : interpolate(m.brief.titleWith, { who: h.partyName ?? m.brief.withLower[h.with] })),
    detail: join(day(locale, h.meetsOn), h.past && m.find.palette.pastMeeting),
    icon: NotepadIcon,
    target: { kind: 'href', href: `/today/brief/${h.id}` },
  }),
  risk: (h, { m }) => ({
    id: `risk-${h.id}`,
    group: 'risks',
    label: h.risk,
    detail: join(h.owner && interpolate(m.find.palette.watchedBy, { name: h.owner }), h.draft && m.find.palette.draftRegister),
    icon: ShieldWarningIcon,
    target: { kind: 'href', href: `/plan/plans/risks?focus=entry-${h.id}` },
  }),
  passage: (h) => ({
    id: `passage-${h.id}`,
    group: 'passages',
    label: h.text.length > 120 ? `${h.text.slice(0, 117)}…` : h.text,
    detail: h.clauseRef ? `${h.documentTitle} · ${h.clauseRef}` : h.documentTitle,
    icon: FileTextIcon,
    target: { kind: 'href', href: `/plan/documents/${h.documentId}?passage=${h.id}` },
  }),
};

export function hitRow(hit: SearchHit, w: HitWords): Row {
  return (HIT_ROWS[hit.kind] as HitRow<HitKind>)(hit as never, w);
}
