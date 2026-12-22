import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { PLAN_SECTIONS, rowNumberIn, runsProject, textMatches, type PlanKind } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import { kept, keptKey } from '../lib/kept';
import { useTRPC } from '../lib/trpc';
import { isManagerRole, useCommitments } from '../commitments/data';
import { usePersonSheet } from '../people/PersonSheet';
import { usePlanActions } from '../plan/actions';
import { usePlanView } from '../plan/planView';
import { usePlan, useSeesPlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { usePlanList } from '../plans/data';
import { sectionWords } from '../plans/Sections';
import { useProject } from '../screens/hooks';
import { offersProjectSettings } from '../settings/projectDetails';
import { useSession } from '../state/session';
import { familyFor, useTheme } from '../theme/ThemeProvider';
import { Button, Icon, Material, Press, Segmented, SheetToasts, Text, domProps, isWeb, web } from '../ui';
import {
  BuildingsIcon,
  CalendarCheckIcon,
  ChatCircleTextIcon,
  CaretDownIcon,
  ChartBarHorizontalIcon,
  CheckSquareOffsetIcon,
  DiamondIcon,
  FileTextIcon,
  GearSixIcon,
  KanbanIcon,
  KeyboardIcon,
  MagnifyingGlassIcon,
  NotepadIcon,
  PlusIcon,
  ScrollIcon,
  StackIcon,
  UploadSimpleIcon,
  UserCircleIcon,
  UserPlusIcon,
  WarningCircleIcon,
} from '../ui/icons';
import { PAGE_HREF, useNav, useOutsideProjects } from './nav';
import { everywhereRow, fiveToAGroup, GROUP_ICONS, groupLabel, hitRow, inGroupOrder, keptFrom, remembered, type Group, type Kept, type Row, type Target } from './paletteGroups';
import { nothingListed, searchState } from './paletteState';
import { AskAnswer, type SourceTarget } from './AskAnswer';
import { useShell } from './ShellContext';
import { useCreateAccess } from '../newProject/data';
import { ORGANISATION_HOME, organisationPages } from '../organisation/pages';

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setV(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return v;
}

/** Plans with more than one section list their sections too: "Charter: Objectives" opens the charter there. */
const SECTIONED = (Object.keys(PLAN_SECTIONS) as PlanKind[]).filter((kind) => PLAN_SECTIONS[kind].length > 1);

/**
 * Go anywhere and do anything from the keyboard (UX-17): pages, the common actions, tasks and
 * milestones by name or row number, commitments, plans and their sections, risks, meeting briefs,
 * people, parties, documents and passages, other projects and organisations. What the server finds
 * is read under the person's own access, so nothing appears that they could not open. With nothing
 * typed it shows what they opened recently, then the pages and actions. Opens with ⌘K or Ctrl+K and
 * drops from the top centre.
 *
 * Step 3h-b (docs/knowledge-and-archive.md sections 11 and 18): the search has a scope, the project
 * open, by its name, or "All my projects" (decision E79), which finds across every project the person has a
 * role on, archived ones after the active ones and marked, the organisation's lessons and the
 * Library, five to a group. Below the field, members of the organisation are offered "Ask" while
 * Deputy is on: one question, answered once above the results, from what this same search finds.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const win = useWindowDimensions();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} {...domProps({ 'aria-label': t.m.palette.label })}>
      <Pressable aria-hidden tabIndex={-1} focusable={false} onPress={onClose} style={{ position: 'absolute', inset: 0, backgroundColor: t.c.scrim }} />
      {/* On a phone the sheet opens at full height, with Ask at its foot (docs/knowledge-and-archive.md section 3.4). */}
      <View
        style={{
          position: 'absolute',
          top: t.layout === 'phone' ? space[3] : Math.round(win.height * 0.14),
          bottom: t.layout === 'phone' ? space[3] : undefined,
          start: 0,
          end: 0,
          alignItems: 'center',
          paddingHorizontal: t.layout === 'phone' ? space[3] : space[4],
        }}
      >
        {open ? <PaletteBody onClose={onClose} /> : null}
      </View>
      <SheetToasts open={open} />
    </Modal>
  );
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const session = useSession();
  const shell = useShell();
  const tasks = useTaskSheet();
  const person = usePersonSheet();
  const planActions = usePlanActions();
  const planView = usePlanView();
  const project = session.project;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // On a touch screen the first result is not marked as chosen until the arrow keys move to it: nothing there is pressed by Enter.
  const [keyed, setKeyed] = useState(false);
  const phone = t.layout === 'phone';
  const q = query.trim();
  const searchTerm = useDebounced(q, 200);
  const nav = useNav();
  const sees = useSeesPlan();
  const createAccess = useCreateAccess();
  const plan = usePlan().data;
  const commitments = useCommitments().data;
  const projectFacts = useProject().data;
  const recentKey = keptKey(session.me.user.id, project?.id ?? 'none', 'palette.recent');
  const [recent, setRecent] = useState<Kept[]>(() => keptFrom(kept.get(recentKey)));
  // Memory's groups the person asked to see in full.
  const [expanded, setExpanded] = useState<ReadonlySet<Group>>(new Set());

  const plans = usePlanList();
  const documents = useQuery(trpc.projects.documents.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const people = useQuery(trpc.projects.people.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  // Typing the name of a kind of result ("risks", "briefs") lists all of that kind.
  const browse = (['brief', 'risk'] as const).filter((kind) => searchTerm.length >= 3 && textMatches(searchTerm, groupLabel(t.m, kind === 'brief' ? 'briefs' : 'risks')));
  // The project on a page of its own; "All my projects" on every other page, such as Knowledge, and with no project open
  // (decision E79). Until the person chooses, it follows the project, so a palette opened while the projects are still loading
  // turns to the open one once it is known.
  const [chosenScope, setScope] = useState<'project' | 'all' | null>(null);
  const outside = useOutsideProjects();
  const scope = chosenScope ?? (project && !outside ? 'project' : 'all');
  const everywhere = scope === 'all';
  const searchable = !everywhere && !!project && (searchTerm.length >= 2 || rowNumberIn(searchTerm) !== null);
  const found = useQuery(trpc.search.find.queryOptions({ projectId: project?.id ?? '', query: searchTerm, browse }, { enabled: searchable }));
  const across = useQuery(trpc.search.everywhere.queryOptions({ query: searchTerm }, { enabled: everywhere && searchTerm.length >= 2 }));
  // Ask: offered to members while Deputy is on, never to a guest (decision E81). One question, one answer.
  const offered = useQuery(trpc.ask.offered.queryOptions()).data?.offered === true;
  const mine = useQuery(trpc.ask.mine.queryOptions(undefined, { enabled: offered && !q }));
  const [asked, setAsked] = useState<{ id: string; question: string; scope: 'project' | 'all' } | null>(null);
  const askNow = useMutation(trpc.ask.ask.mutationOptions({ meta: { saysWhy: true }, onSuccess: (r, v) => setAsked({ id: r.id, question: v.question, scope: v.projectId ? 'project' : 'all' }) }));
  const ask = () => {
    if (!q || askNow.isPending) return;
    askNow.mutate({ question: q, projectId: everywhere ? null : (project?.id ?? null) });
  };
  // A new question is a new search: the answer shows while its words stay in the field.
  const answer = asked && asked.question === q ? asked : null;
  // "Nothing in the records you can read supports an answer." comes with the results of the search Ask
  // ran, its question's words and Deputy's terms, beneath it, rather than what the words typed find
  // (docs/knowledge-and-archive.md section 18.4). The answer itself refreshes the question while it waits.
  const answered = useQuery(trpc.ask.question.queryOptions({ id: answer?.id ?? '' }, { enabled: !!answer }));
  const nothingFound = !!answer && answered.data?.id === answer.id && answered.data.state === 'not_found';
  const searched = useQuery(trpc.ask.results.queryOptions({ id: answer?.id ?? '' }, { enabled: nothingFound }));

  const answeredBy = nothingFound ? searched : everywhere ? across : found;
  const state = searchState({ typed: q, searched: nothingFound ? q : searchTerm, answer: answeredBy, short: !everywhere && searchable });
  const nothing = nothingListed(t.m, state, { project: everywhere ? null : (project?.name ?? null), asks: offered });

  const open = useCallback(
    (target: Target) => {
      onClose();
      if (target.kind === 'task') tasks.open(target.id);
      else if (target.kind === 'person') person.open(target.id);
      else router.push(target.href as Href);
    },
    [onClose, tasks, person, router],
  );
  /** Opens what lives in another of the person's projects there, switching to it first. */
  const openIn = useCallback(
    (projectId: string | null, target: Target) => {
      if (projectId && projectId !== project?.id) session.setProject(projectId, { stay: true });
      open(target);
    },
    [open, project?.id, session],
  );
  const openSource = useCallback((s: SourceTarget) => openIn(s.projectId, { kind: 'href', href: s.href }), [openIn]);
  const run = useCallback(
    (row: Row) => {
      if (row.target.kind === 'more') {
        const group = row.target.group;
        setExpanded((e) => new Set([...e, group]));
        return;
      }
      if (row.target.kind === 'run') {
        // A recent question opens its answer here, in the sheet; anything else leaves it.
        if (row.group !== 'questions') onClose();
        row.target.run();
        return;
      }
      // Pages are always under Go to; everything else opened is kept as Recent.
      if (row.group !== 'goTo') {
        const next = remembered(recent, { id: row.id.replace(/^recent-/, ''), group: row.group, label: row.label, detail: row.detail, lang: row.lang, target: row.target });
        setRecent(next);
        kept.set(recentKey, JSON.stringify(next));
      }
      open(row.target);
    },
    [onClose, open, recent, recentKey],
  );

  const items = useMemo<Row[]>(() => {
    const m = t.m;
    const list: Row[] = [];
    const go = (href: string): Target => ({ kind: 'href', href });
    const doing = (fn: () => void) => ({ kind: 'run' as const, run: fn });
    const has = (page: string) => nav.pages.some((n) => n.key === page);
    const matches = (...texts: (string | null | undefined)[]) => textMatches(q, ...texts);

    if (!q) {
      for (const k of recent) {
        list.push({ id: `recent-${k.id}`, group: 'recent', label: k.label, detail: k.detail, lang: k.lang, icon: GROUP_ICONS[k.group] ?? FileTextIcon, target: k.target });
      }
      // The person's own questions of the last seven days: one opens its answer again.
      for (const mq of mine.data?.questions ?? []) {
        list.push({
          id: `question-${mq.id}`,
          group: 'questions',
          label: mq.question,
          detail: m.ask.scopes[mq.scope],
          lang: mq.language,
          icon: ChatCircleTextIcon,
          target: doing(() => {
            setQuery(mq.question);
            setScope(mq.scope);
            setAsked({ id: mq.id, question: mq.question, scope: mq.scope });
          }),
        });
      }
    }
    // Go to starts with the person's spaces, then each sub-page with its space beside it ("Documents ·
    // Plan"), only those their role is offered, as in the sidebar: never one that would refuse them.
    for (const sp of nav.spaces) {
      if (matches(sp.label(m))) list.push({ id: `space-${sp.key}`, group: 'goTo', label: sp.label(m), icon: sp.icon, target: go(sp.href) });
    }
    // Today across every project the person holds a role on, for those with two or more (docs/one-today.md section 4.1).
    if (session.held.offered && matches(m.todayAll.allProjects, m.nav.spaces.today)) {
      list.push({ id: 'all-projects', group: 'goTo', label: m.todayAll.allProjects, detail: m.nav.spaces.today, icon: StackIcon, target: doing(session.chooseAllProjects) });
    }
    for (const sp of nav.spaces) {
      for (const n of sp.pages) {
        if (matches(n.label(m), sp.label(m))) list.push({ id: `nav-${n.key}`, group: 'goTo', label: n.label(m), detail: sp.label(m), icon: n.icon, target: go(n.href) });
      }
    }
    // The settings pages, found by what they hold too ("working days", "dark", "Arabic"). Settings is
    // the palette's one way to the language and appearance (UX-59), as the sidebar keeps its dark switch.
    if (project && offersProjectSettings(project.myRole)) {
      const ps = m.projectSettings;
      if (matches(ps.title, ps.details, ps.workingDays, ps.deputy)) {
        list.push({ id: 'project-settings', group: 'goTo', label: ps.title, detail: project.name, icon: GearSixIcon, target: go('/settings/project') });
      }
    }
    // The Organisation area, for its owners and admins, and its projects for a portfolio lead (docs/delivery-and-agile.md section 4.7).
    const orgPages = organisationPages(session.orgRole);
    if (orgPages.length > 0) {
      const o = m.projects.organisation;
      if (matches(o.title, ...orgPages.map((key) => o.pages[key]))) {
        list.push({ id: 'organisation', group: 'goTo', label: o.title, detail: session.org.name, icon: BuildingsIcon, target: go(ORGANISATION_HOME) });
      }
    }
    // The keys are named only where there is a keyboard to press them: not on a touch screen.
    const keys = isWeb && !t.touch;
    const settingsDetail = keys ? m.settings.paletteDetail : m.settings.paletteDetailPhone;
    if (matches(m.settings.title, settingsDetail, m.account.language, m.account.appearance, m.account.dark, m.account.light, 'English', 'العربية')) {
      list.push({ id: 'settings', group: 'goTo', label: m.settings.title, detail: settingsDetail, icon: GearSixIcon, target: go('/settings') });
    }

    // The common actions, each offered only to those the server lets do it.
    const edits = sees && !!plan?.canEdit;
    const manages = runsProject(project?.myRole ?? null);
    const addTask = (milestone: boolean) =>
      // Where the plan shows as an outline, a task is added with the outline's short sheet (UX-09).
      !milestone && planView.view === 'outline'
        ? go(`${PAGE_HREF.schedule}?add=task`)
        : doing(() => {
            router.push(PAGE_HREF.schedule);
            void planActions.addTask({ name: milestone ? m.plan.newMilestone : m.plan.newTask, milestone }).then((id) => id && tasks.open(id));
          });
    const actions: Row[] = [
      // "New project" only for those the organisation lets create one; the server refuses everyone else.
      ...(createAccess.data?.canCreate ? [{ id: 'action-new-project', group: 'actions' as const, label: m.projects.newProject.title, icon: PlusIcon, target: doing(shell.openNewProject) }] : []),
      ...(edits && has('schedule')
        ? [
            { id: 'action-add-task', group: 'actions' as const, label: m.plan.addTask, icon: PlusIcon, target: addTask(false) },
            { id: 'action-add-milestone', group: 'actions' as const, label: m.plan.addMilestone, icon: DiamondIcon, target: addTask(true) },
          ]
        : []),
      ...(isManagerRole(session.projectRole) && has('today')
        ? [{ id: 'action-prepare', group: 'actions' as const, label: m.today.prepareMeeting, icon: NotepadIcon, target: go(`${PAGE_HREF.today}?brief=new`) }]
        : []),
      ...(projectFacts?.can.manage && has('documents') ? [{ id: 'action-add-document', group: 'actions' as const, label: m.documents.add, icon: UploadSimpleIcon, target: go(`${PAGE_HREF.documents}?add=1`) }] : []),
      // Beside the timeline it scrolls to today; on the outline it comes back to today's work (UX-09).
      ...(sees && has('schedule') ? [{ id: 'action-today', group: 'actions' as const, label: m.find.palette.today, icon: CalendarCheckIcon, target: go(`${PAGE_HREF.schedule}?at=today`) }] : []),
      ...(sees && has('tasks') && plan?.myPersonId ? [{ id: 'action-my-tasks', group: 'actions' as const, label: m.tasks.tabs.mine, icon: CheckSquareOffsetIcon, target: go(`${PAGE_HREF.tasks}?view=mine`) }] : []),
      ...(sees && has('tasks') ? [{ id: 'action-board', group: 'actions' as const, label: m.tasks.tabs.board, icon: KanbanIcon, target: go(`${PAGE_HREF.tasks}?view=board`) }] : []),
      ...(sees && has('tasks') && (projectFacts?.can.manage || (plan?.myRole === 'team' && !!plan.myPersonId))
        ? [{ id: 'action-workload', group: 'actions' as const, label: m.tasks.tabs.workload, icon: ChartBarHorizontalIcon, target: go(`${PAGE_HREF.tasks}?view=workload`) }]
        : []),
      ...(sees && has('commitments')
        ? [{ id: 'action-at-risk', group: 'actions' as const, label: m.find.palette.atRisk, icon: WarningCircleIcon, target: go(`${PAGE_HREF.commitments}?view=list&filter=risk`) }]
        : []),
      ...(project && (manages || session.orgRole === 'owner' || session.orgRole === 'admin')
        ? [{ id: 'action-invite', group: 'actions' as const, label: m.team.invite, icon: UserPlusIcon, target: go(`${PAGE_HREF.team}?invite=1`) }]
        : []),
      ...(keys ? [{ id: 'action-shortcuts', group: 'actions' as const, label: m.find.shortcuts.title, icon: KeyboardIcon, target: doing(shell.openShortcuts) }] : []),
    ];
    list.push(...actions.filter((a) => matches(a.label)));

    if (q && (everywhere || nothingFound)) {
      // Across all the person's projects, the organisation's lessons and the Library, as the server found them for this person;
      // beneath "nothing found", what Ask's own search found, in the question's scope.
      const hits = nothingFound ? searched.data?.hits : across.data?.hits;
      if (hits) {
        for (const hit of hits) {
          const { row, projectId } = everywhereRow(hit, { m, locale: t.locale });
          const target = row.target;
          list.push(hit.hit.kind === 'project' ? { ...row, target: doing(() => session.setProject(hit.hit.id)) } : target.kind === 'href' || target.kind === 'task' || target.kind === 'person' ? { ...row, target: doing(() => openIn(projectId, target)) } : row);
        }
      }
    } else if (q) {
      // Tasks, commitments, briefs, risks and passages, as the server found them for this person.
      if (found.data && searchable) for (const hit of found.data.hits) list.push(hitRow(hit, { m, locale: t.locale }));

      // The plans the person can open, so "risk" finds the risk register (UX-51): every plan for a
      // manager, the approved ones for everyone else, as Charter and plans shows them; and the
      // sections of the longer plans.
      const planList = plans.data?.visible ? plans.data : null;
      if (planList && has('plans')) {
        for (const p of planList.plans) {
          if (!planList.canManage && !p.approved) continue;
          if (matches(m.planKinds[p.kind], m.planKindSummaries[p.kind])) {
            list.push({ id: `plan-${p.kind}`, group: 'plans', label: m.planKinds[p.kind], detail: m.planKindSummaries[p.kind], icon: ScrollIcon, target: go(`${PAGE_HREF.plans}/${p.kind}`) });
          }
          if (!SECTIONED.includes(p.kind)) continue;
          // A section of work in sprints is found only on a project whose plan holds it.
          for (const section of PLAN_SECTIONS[p.kind].filter((s) => !('sprints' in s) || p.sprints)) {
            const title = sectionWords(m, p.kind, section.key).title;
            if (matches(title)) {
              list.push({ id: `plan-${p.kind}-${section.key}`, group: 'plans', label: `${m.planKinds[p.kind]}: ${title}`, icon: ScrollIcon, target: go(`${PAGE_HREF.plans}/${p.kind}?focus=section-${section.key}`) });
            }
          }
        }
      }

      // A party's page reuses the commitments, which only those who see the plan read.
      for (const party of people.data?.parties ?? []) {
        for (const p of party.people) {
          if (matches(p.name, p.roleTitle, party.name)) {
            list.push({ id: `person-${p.id}`, group: 'people', label: p.name, detail: [p.roleTitle, party.name].filter(Boolean).join(' · '), icon: UserCircleIcon, target: { kind: 'person', id: p.id } });
          }
        }
        if (sees && commitments && party.kind !== 'internal' && matches(party.name)) {
          list.push({ id: `party-${party.id}`, group: 'parties', label: party.name, detail: `${m.partyKinds[party.kind]} · ${m.find.palette.partyDetail}`, icon: BuildingsIcon, target: go(`${PAGE_HREF.team}/${party.id}`) });
        }
      }
    }

    for (const d of everywhere ? [] : (documents.data ?? [])) {
      if (matches(d.title)) {
        list.push({ id: `doc-${d.id}`, group: 'documents', label: d.title, detail: m.documentKinds[d.kind], icon: FileTextIcon, lang: d.language, target: go(`${PAGE_HREF.documents}/${d.id}`) });
      }
    }
    for (const p of session.projects) {
      if (p.id !== project?.id && matches(p.name, p.code)) {
        list.push({ id: `project-${p.id}`, group: 'projects', label: p.name, detail: p.code, icon: StackIcon, target: doing(() => session.setProject(p.id)) });
      }
    }
    for (const o of session.me.organisations) {
      const name = o.kind === 'personal' ? m.account.personal : o.name;
      if (o.id !== session.org.id && matches(name)) {
        list.push({ id: `org-${o.id}`, group: 'organisations', label: name, icon: BuildingsIcon, target: doing(() => session.setOrg(o.id)) });
      }
    }

    return fiveToAGroup(inGroupOrder(list), expanded, (group, hidden) => ({
      id: `more-${group}`,
      group,
      label: pluralise(t.locale, m.memory.showMore, hidden),
      detail: interpolate(m.memory.showMoreIn, { group: groupLabel(m, group) }),
      icon: CaretDownIcon,
      target: { kind: 'more', group },
    }));
  }, [expanded, q, t, nav.pages, nav.spaces, project, session, recent, sees, plan, commitments, projectFacts, plans.data, documents.data, people.data, found.data, searchable, router, planActions, planView.view, tasks, shell, createAccess.data, everywhere, across.data, mine.data, openIn, nothingFound, searched.data]);

  useEffect(() => setActive(0), [q]);
  const current = items[Math.min(active, items.length - 1)];
  useEffect(() => {
    if (!current || typeof document === 'undefined') return;
    document.getElementById(`palette-${current.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const body = t.text('body');
  let lastGroup = '';
  return (
    // At full height on a phone the sheet is solid, so nothing of the page beneath shows through it.
    <Material level={4} borderRadius={radius.l} style={[{ width: '100%', maxWidth: 640 }, phone ? { flex: 1, backgroundColor: t.c.raised } : null]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], height: 56, borderBottomWidth: 1, borderBottomColor: t.c.line }}>
        <Icon icon={MagnifyingGlassIcon} size={20} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder={t.m.palette.placeholder}
          placeholderTextColor={t.c.inkMuted}
          role="combobox"
          aria-label={t.m.palette.label}
          aria-expanded
          // Empty, the box takes the interface's direction, so an Arabic hint ends with its "…" on the left (UX-70).
          {...domProps({ dir: query ? 'auto' : t.dir, 'aria-controls': 'palette-list', 'aria-activedescendant': current ? `palette-${current.id}` : undefined, 'aria-autocomplete': 'list' })}
          onKeyPress={(e) => {
            const key = e.nativeEvent.key;
            // The modal's own Escape waits for its fade-in to end; a quick Ctrl+K then Escape still closes it.
            if (key === 'Escape') onClose();
            if (key === 'ArrowDown' || key === 'ArrowUp') {
              (e as unknown as { preventDefault: () => void }).preventDefault?.();
              setKeyed(true);
              setActive((a) => {
                const n = items.length;
                if (n === 0) return 0;
                return key === 'ArrowDown' ? (a + 1) % n : (a - 1 + n) % n;
              });
            }
          }}
          onSubmitEditing={() => current && run(current)}
          style={[
            // Typed words start at their own side (dir="auto"), so an English question in an Arabic sheet keeps its first letter in view;
            // the field may shrink below a text field's own width (minWidth 0), so on a phone it never runs past the sheet's edge.
            { flex: 1, minWidth: 0, fontSize: body.fontSize + 2, lineHeight: body.lineHeight + 2, color: t.c.ink, fontFamily: familyFor(t.locale, '400'), textAlign: query ? undefined : t.isRTL ? 'right' : 'left' },
            web({ outlineStyle: 'none' }),
          ]}
        />
      </View>
      {project || (offered && q && !phone) ? (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[2], borderBottomWidth: 1, borderBottomColor: t.c.line }}>
        {project ? (
          <Segmented
            label={t.m.ask.scopeLabel}
            value={scope}
            segments={[
              { value: 'project', label: interpolate(t.m.ask.scopes.project, { project: project.name }) },
              { value: 'all', label: t.m.ask.scopes.all },
            ]}
            onChange={(next) => {
              setScope(next);
              setExpanded(new Set());
            }}
          />
        ) : null}
        {offered && q && !phone ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], marginStart: 'auto' }}>
            <Button size="small" variant="primary" icon={ChatCircleTextIcon} label={t.m.ask.ask} aria-label={interpolate(t.m.ask.askAbout, { question: q })} loading={askNow.isPending} onPress={ask} />
          </View>
        ) : null}
      </View>
      ) : null}
      <ScrollView style={phone ? { flex: 1 } : { maxHeight: 480 }} contentContainerStyle={{ padding: 6, gap: space[2] }} keyboardShouldPersistTaps="handled">
        {answer ? <AskAnswer id={answer.id} scope={answer.scope} onOpen={(target) => openSource(target)} onRemoved={() => setAsked(null)} /> : null}
        {askNow.isError && askNow.variables?.question === q ? (
          <Text variant="body" role="alert" style={{ paddingHorizontal: space[3], paddingTop: space[1] }}>
            {t.m.ask.notAsked}
          </Text>
        ) : null}
        {offered && q && !answer && t.layout !== 'phone' ? (
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space[3], paddingTop: space[1] }}>
            {t.m.ask.askHint}
          </Text>
        ) : null}
        {/* With nothing found there is only a sentence beneath, and no listbox: a listbox holds options. */}
        <View nativeID="palette-list" {...domProps({ id: 'palette-list', role: items.length > 0 ? 'listbox' : undefined })} aria-label={items.length > 0 ? t.m.palette.label : undefined}>
          {items.length === 0 ? null : (
            items.map((item, i) => {
              const header = item.group !== lastGroup ? groupLabel(t.m, item.group) : null;
              lastGroup = item.group;
              const selected = current?.id === item.id;
              // The chosen row's ink fill shows where Enter goes; on a touch screen it shows only once the arrow keys are used.
              const marked = selected && (!t.touch || keyed);
              return (
                <View key={item.id}>
                  {header ? (
                    <Text variant="caption" weight="600" style={{ paddingHorizontal: space[3], paddingTop: i === 0 ? space[1] : space[3], paddingBottom: space[1] }} aria-hidden>
                      {header}
                    </Text>
                  ) : null}
                  <Press
                    role="option"
                    aria-selected={selected}
                    {...domProps({ id: `palette-${item.id}` })}
                    tabIndex={-1}
                    onPress={() => run(item)}
                    onHoverIn={() => setActive(i)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space[3],
                      minHeight: 44,
                      paddingHorizontal: space[3],
                      paddingVertical: space[1],
                      borderRadius: radius.l - 6,
                      backgroundColor: marked ? t.c.button : 'transparent',
                    }}
                  >
                    <Icon icon={item.icon} size={18} color={marked ? t.c.onButton : t.c.ink} directional={false} />
                    <View style={{ flex: 1 }}>
                      <Text variant="body" lang={item.lang} autoDirection={!item.lang} numberOfLines={2} style={{ color: marked ? t.c.onButton : t.c.ink }}>
                        {item.label}
                      </Text>
                      {item.detail ? (
                        <Text variant="footnote" numberOfLines={1} autoDirection style={{ color: marked ? t.c.onButton : t.c.ink, opacity: 0.8 }}>
                          {item.detail}
                        </Text>
                      ) : null}
                    </View>
                  </Press>
                </View>
              );
            })
          )}
        </View>
        {/* A search that failed says so beneath whatever else is listed, since the records are missing from it. */}
        {nothing && (state === 'failed' || (items.length === 0 && !answer)) ? (
          <Text variant="body" role="status" style={{ padding: space[4] }}>
            {nothing}
          </Text>
        ) : null}
      </ScrollView>
      {/* Ask at the foot on a phone, within thumb reach; the keys' hint only where there is a keyboard. */}
      {phone && offered && q ? (
        <View style={{ paddingHorizontal: space[4], paddingVertical: space[3], borderTopWidth: 1, borderTopColor: t.c.line }}>
          <Button block variant="primary" icon={ChatCircleTextIcon} label={t.m.ask.ask} aria-label={interpolate(t.m.ask.askAbout, { question: q })} loading={askNow.isPending} onPress={ask} />
        </View>
      ) : null}
      {!t.touch ? (
        <View style={{ paddingHorizontal: space[4], paddingVertical: space[2], borderTopWidth: 1, borderTopColor: t.c.line }}>
          <Text variant="caption" aria-hidden lang={t.locale}>
            {t.m.palette.hint}
          </Text>
        </View>
      ) : null}
    </Material>
  );
}
