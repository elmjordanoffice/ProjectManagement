/**
 * The rows of search (docs/ui/pages/sheets-states.md section 7), built from what the person is offered and what the server
 * found for them: with nothing typed, what they opened lately, their last questions and what can be done from here; once
 * something is typed, pages, actions and records too. What a person can't open isn't there.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isGuestProjectRole, PLAN_SECTIONS, rowNumberIn, runsProject, textMatches, type PartyKind, type PlanKind } from '@almodeer/domain';
import { frameWords, knowledgePageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { isManagerRole, useCommitments } from '../commitments/data';
import { useLook } from '../kit';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { useTRPC } from '../lib/trpc';
import { useCreateAccess } from '../newProject/data';
import { ORGANISATION_HOME, organisationPages } from '../organisation/pages';
import { usePlan, useSeesPlan } from '../plan/data';
import { usePlanList } from '../plans/data';
import { sectionWords } from '../plans/Sections';
import { useProject } from '../screens/hooks';
import { offersProjectSettings } from '../settings/projectDetails';
import { useSession } from '../state/session';
import { initialsOf, isWeb, type IconComponent } from '../ui';
import {
  ArchiveIcon,
  BookOpenTextIcon,
  BuildingsIcon,
  CalendarCheckIcon,
  ChartBarHorizontalIcon,
  CheckSquareOffsetIcon,
  DiamondIcon,
  FileTextIcon,
  GearSixIcon,
  KanbanIcon,
  KeyboardIcon,
  NotepadIcon,
  PlusIcon,
  ScalesIcon,
  ScrollIcon,
  StackIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  WarningCircleIcon,
  WarningIcon,
} from '../ui/icons';
import { PAGE_HREF, PAGES, useNav } from './nav';
import { ARCHIVE, heldIn, NEW_PROJECT } from './navOrder';
import { hitRow, type Row, type SearchHit } from './paletteGroups';
import { listState } from './searchState';
import { useShell } from './ShellContext';
import { orgName } from './useFrameFacts';

const go = (href: string): Row['target'] => ({ kind: 'href', href });
const doing = (run: () => void): Row['target'] => ({ kind: 'run', run });

/** Plans with more than one section list their sections too: "Charter: Objectives" opens the charter there. */
const SECTIONED = (Object.keys(PLAN_SECTIONS) as PlanKind[]).filter((kind) => PLAN_SECTIONS[kind].length > 1);

const SIDES: Partial<Record<PartyKind, 'us' | 'client' | 'vendor'>> = { internal: 'us', sponsor: 'us', client: 'client', vendor: 'vendor' };

/** What can be done from anywhere, each only for those the server lets do it, the most asked for first. */
export function useActions(add: (what: 'risk' | 'decision') => void): Row[] {
  const { locale, m, touch } = useLook();
  const { orgRole, project, projectRole } = useSession();
  const { openShortcuts } = useShell();
  const { pages } = useNav();
  const sees = useSeesPlan();
  const plan = usePlan().data;
  const manages = useProject().data?.can.manage === true;
  const creates = useCreateAccess().data?.canCreate === true;
  return useMemo(() => {
    const has = (page: string) => pages.some((p) => p.key === page);
    const edits = sees && !!plan?.canEdit && has('schedule');
    const runs = runsProject(projectRole) && !project?.archivedOn;
    const all: [offered: boolean, id: string, label: string, icon: IconComponent, target: Row['target']][] = [
      [runs && has('risks'), 'add-risk', m.registerPages.add.risk, WarningIcon, doing(() => add('risk'))],
      [runs && has('decisions'), 'add-decision', frameWords(locale).search.decide, ScalesIcon, doing(() => add('decision'))],
      // Whoever runs the project adds people to it. The organisation's owners and administrators, who don't, invite them.
      [!!project && !project.archivedOn && (runs || orgRole === 'owner' || orgRole === 'admin'), 'invite', runs ? m.team.add : m.team.invite, UserPlusIcon, go(`${PAGE_HREF.team}?invite=1`)],
      // The Schedule asks for the name first, in its place.
      [edits, 'add-task', m.plan.addTask, PlusIcon, go(`${PAGE_HREF.schedule}?add=task`)],
      [edits, 'add-milestone', m.plan.addMilestone, DiamondIcon, go(`${PAGE_HREF.schedule}?add=milestone`)],
      [manages && has('documents'), 'add-document', m.documents.add, UploadSimpleIcon, go(`${PAGE_HREF.documents}?add=1`)],
      [isManagerRole(projectRole) && has('today'), 'prepare', m.today.prepareMeeting, NotepadIcon, go(`${PAGE_HREF.today}?brief=new`)],
      [sees && has('tasks') && !!plan?.myPersonId, 'my-tasks', m.tasks.tabs.mine, CheckSquareOffsetIcon, go(`${PAGE_HREF.tasks}?view=mine`)],
      [sees && has('tasks'), 'board', m.tasks.tabs.board, KanbanIcon, go(`${PAGE_HREF.tasks}?view=board`)],
      [sees && has('tasks') && (manages || (plan?.myRole === 'team' && !!plan.myPersonId)), 'workload', m.tasks.tabs.workload, ChartBarHorizontalIcon, go(`${PAGE_HREF.tasks}?view=workload`)],
      [sees && has('schedule'), 'today', m.find.palette.today, CalendarCheckIcon, go(`${PAGE_HREF.schedule}?at=today`)],
      [sees && has('commitments'), 'at-risk', m.find.palette.atRisk, WarningCircleIcon, go(`${PAGE_HREF.commitments}?view=list&filter=risk`)],
      [creates, 'new-project', m.projects.newProject.title, PlusIcon, go(NEW_PROJECT)],
      // The keys are named only where there is a keyboard to press them.
      [isWeb && !touch, 'shortcuts', m.find.shortcuts.title, KeyboardIcon, doing(openShortcuts)],
    ];
    return all.flatMap(([offered, id, label, icon, target]) => (offered ? [{ id: `action-${id}`, group: 'actions' as const, label, mark: { icon }, target }] : []));
  }, [add, creates, locale, m, manages, openShortcuts, orgRole, pages, plan, project, projectRole, sees, touch]);
}

/** The person's spaces, then each page with its space or the page it stands in beside it, only those they are offered; and the settings, found by what they hold too. */
export function usePlaces(words: string): Row[] {
  const { locale, m, touch } = useLook();
  const { chooseAllProjects, held, org, orgRole, project } = useSession();
  const { spaces } = useNav();
  return useMemo(() => {
    const rows: Row[] = [];
    const place = (id: string, label: string, detail: string | undefined, icon: IconComponent, target: Row['target'], ...also: string[]) => {
      if (textMatches(words, label, ...also)) rows.push({ id, group: 'goTo', label, detail, mark: { icon }, target });
    };
    for (const space of spaces) place(`space-${space.key}`, space.label(m), undefined, space.icon, go(space.href));
    if (held.offered) place('all-projects', m.todayAll.allProjects, m.nav.spaces.today, StackIcon, doing(chooseAllProjects), m.nav.spaces.today);
    // A page that stands in another is found by its own name, with that page's beside it, and opens there. A client or a vendor
    // has so few pages that their space's name would only bring them all.
    const bySpace = !project?.myRole || !isGuestProjectRole(project.myRole);
    for (const space of spaces) {
      const keys = space.pages.map(({ key }) => key);
      for (const page of space.pages) {
        const held = heldIn(page.key, keys);
        const within = held ? PAGES[held.in].label(m) : space.label(m);
        place(`nav-${page.key}`, page.label(m), within, page.icon, go(page.href), ...(bySpace ? [space.label(m), within] : []), ...(page.known?.(m) ?? []));
      }
    }
    const own = m.projectSettings;
    if (project && offersProjectSettings(project.myRole)) place('project-settings', own.title, project.name, GearSixIcon, go('/settings/project'), own.details, own.workingDays, own.deputy);
    // Archiving has no row in the menu: its page stands under Stages, which only a project about to close leads to.
    if (project && runsProject(project.myRole)) place('archive', project.archivedOn ? m.archive.check.title : m.archive.archiving.title, project.name, ArchiveIcon, go(ARCHIVE), m.archive.check.title);
    const area = organisationPages(orgRole);
    const o = m.projects.organisation;
    if (area.length) place('organisation', o.title, orgName(m, org), BuildingsIcon, go(ORGANISATION_HOME), ...area.map((page) => o.pages[page]));
    // The organisation's, for its members, whatever project they are on (docs/knowledge-and-archive.md section 3.4).
    if (orgRole !== 'guest') place('knowledge', m.knowledge.nav.knowledge, orgName(m, org), BookOpenTextIcon, go(KNOWLEDGE_HOME), knowledgePageWords(locale).library.lessons, ...Object.values(m.knowledge.library.kinds));
    const holds = isWeb && !touch ? m.settings.paletteDetail : m.settings.paletteDetailPhone;
    place('settings', m.settings.title, holds, GearSixIcon, go('/settings'), holds, m.account.language, m.account.appearance, m.account.dark, m.account.light, 'English', 'العربية');
    return rows;
  }, [chooseAllProjects, held.offered, locale, m, org, orgRole, project, spaces, touch, words]);
}

/** The lists of the open project that search looks through itself: which of them didn't come, and whether one is still coming. */
export interface Lists {
  missed: ('plans' | 'people' | 'parties' | 'documents')[];
  looking: boolean;
  again: () => void;
}

/** What the open project holds: what the server found in it, its plans and their sections, its people and parties, and its documents. */
export function useProjectRows(words: string, hits: readonly SearchHit[]): { rows: Row[]; lists: Lists } {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const { pages } = useNav();
  const sees = useSeesPlan();
  const reads = pages.some((p) => p.key === 'plans');
  const [planList, commitmentList] = [usePlanList(), useCommitments()];
  const of = { projectId: project?.id ?? '' };
  const documentList = useQuery(trpc.projects.documents.queryOptions(of, { enabled: !!project }));
  const peopleList = useQuery(trpc.projects.people.queryOptions(of, { enabled: !!project }));
  const [plans, commitments, documents, people] = [planList.data, commitmentList.data, documentList.data, peopleList.data];
  const lists = [
    { part: 'plans' as const, query: planList, state: reads ? listState(planList) : 'done' },
    { part: 'people' as const, query: peopleList, state: listState(peopleList) },
    { part: 'parties' as const, query: commitmentList, state: listState(commitmentList) },
    { part: 'documents' as const, query: documentList, state: listState(documentList) },
  ];
  const lost = lists.filter(({ state }) => state === 'failed');
  const rows = useMemo(() => {
    const row = rowNumberIn(words);
    const rows: Row[] = hits.map((hit) => hitRow(hit, { m, locale, row }));
    // Every plan for a manager, the approved ones for everyone else, as Charter and plans shows them (UX-51).
    if (plans?.visible && reads) {
      for (const p of plans.plans) {
        if (!plans.canManage && !p.approved) continue;
        const [name, holds] = [m.planKinds[p.kind], m.planKindSummaries[p.kind]];
        if (textMatches(words, name, holds)) rows.push({ id: `plan-${p.kind}`, group: 'plans', label: name, detail: holds, mark: { icon: ScrollIcon }, target: go(`${PAGE_HREF.plans}/${p.kind}`) });
        if (!SECTIONED.includes(p.kind)) continue;
        // A section of work in sprints is found only on a project whose plan holds it.
        for (const section of PLAN_SECTIONS[p.kind].filter((s) => !('sprints' in s) || p.sprints)) {
          const { title } = sectionWords(m, p.kind, section.key);
          if (textMatches(words, title)) rows.push({ id: `plan-${p.kind}-${section.key}`, group: 'plans', label: `${name}: ${title}`, mark: { icon: ScrollIcon }, target: go(`${PAGE_HREF.plans}/${p.kind}?focus=section-${section.key}`) });
        }
      }
    }
    for (const party of people?.parties ?? []) {
      for (const p of party.people) {
        if (!textMatches(words, p.name, p.roleTitle, party.name)) continue;
        rows.push({ id: `person-${p.id}`, group: 'people', label: p.name, detail: [p.roleTitle, party.name].filter(Boolean).join(' · '), mark: { person: { name: p.name, initials: initialsOf(p.name), side: SIDES[party.kind] ?? 'none' } }, target: { kind: 'person', id: p.id } });
      }
      // A party's page reuses the commitments, which only those who see the plan read.
      if (sees && commitments && party.kind !== 'internal' && textMatches(words, party.name)) {
        rows.push({ id: `party-${party.id}`, group: 'parties', label: party.name, detail: `${m.partyKinds[party.kind]} · ${m.find.palette.partyDetail}`, mark: { icon: BuildingsIcon }, target: go(`${PAGE_HREF.team}/${party.id}`) });
      }
    }
    for (const d of documents ?? []) if (textMatches(words, d.title)) rows.push({ id: `doc-${d.id}`, group: 'documents', label: d.title, detail: m.documentKinds[d.kind], mark: { icon: FileTextIcon }, target: go(`${PAGE_HREF.documents}/${d.id}`) });
    return rows;
  }, [commitments, documents, hits, locale, m, people, plans, reads, sees, words]);
  return { rows, lists: { missed: lost.map(({ part }) => part), looking: lists.some(({ state }) => state === 'looking'), again: () => void Promise.all(lost.map(({ query }) => query.refetch())) } };
}

/** The person's other projects and organisations, by name. */
export function useOthers(words: string): Row[] {
  const { m } = useLook();
  const { me, org, project, projects, setOrg, setProject } = useSession();
  return useMemo(
    () => [
      ...projects.filter((p) => p.id !== project?.id && textMatches(words, p.name, p.code)).map((p): Row => ({ id: `project-${p.id}`, group: 'projects', label: p.name, detail: p.code, mark: { icon: StackIcon }, target: doing(() => setProject(p.id)) })),
      ...me.organisations.filter((o) => o.id !== org.id && textMatches(words, orgName(m, o))).map((o): Row => ({ id: `org-${o.id}`, group: 'organisations', label: orgName(m, o), mark: { icon: BuildingsIcon }, target: doing(() => setOrg(o.id)) })),
    ],
    [m, me.organisations, org.id, project?.id, projects, setOrg, setProject, words],
  );
}

export type Asked = AppRouterOutputs['ask']['mine']['questions'][number];

/** The person's own questions of the last seven days: one opens its answer again. */
export function questionRows(questions: readonly Asked[], about: (projectId: string | null) => string | undefined, again: (q: Asked) => void): Row[] {
  return questions.map((q) => ({ id: `question-${q.id}`, group: 'questions', label: q.question, detail: about(q.projectId), mark: 'deputy', target: doing(() => again(q)) }));
}
