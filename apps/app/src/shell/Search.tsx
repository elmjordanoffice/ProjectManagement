/**
 * Search, and asking Deputy, from one field (docs/ui/pages/sheets-states.md section 7; docs/knowledge-and-archive.md sections 11
 * and 18): in the open project or in all of a person's projects, each found under the person's own access. A question is
 * answered once, from what this same search finds, for the members of an organisation while Deputy is on.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { isGuestProjectRole, rowNumberIn, textMatches } from '@almodeer/domain';
import { frameWords, interpolate, joinList, pluralise } from '@almodeer/i18n';
import { SearchPanel, useLook, Words, type Found, type FoundGroup, type Press } from '../kit';
import { usePathname } from '../lib/here';
import { kept, keptKey } from '../lib/kept';
import { useTRPC } from '../lib/trpc';
import { usePersonSheet } from '../people/PersonSheet';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { FileTextIcon, ListBulletsIcon } from '../ui/icons';
import { AfterLines, Answer, useAnswerFoot, useQuestion, type Lines } from './Answer';
import { useOutsideProjects } from './nav';
import { everywhereRow, GROUP_ICONS, groupLabel, type Row } from './paletteGroups';
import { inGroups, keptFrom, PER_GROUP, remembered, type Group, type Kept, type Target } from './paletteRecent';
import { questionRows, useActions, useOthers, usePlaces, useProjectRows } from './searchRows';
import { LEAST_LETTERS, searchState } from './searchState';

type Scope = 'project' | 'all';

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setV(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return v;
}

/** The rows a person opened lately in this project, on this device, and keeping one more. */
function useLately(): [Kept[], (row: Row, target: Target) => void] {
  const { me, project } = useSession();
  const key = keptKey(me.user.id, project?.id ?? 'none', 'palette.recent');
  const [lately, setLately] = useState<Kept[]>(() => keptFrom(kept.get(key)));
  const keep = useCallback(
    ({ id, group, label, detail, lang }: Row, target: Target) => {
      const next = remembered(lately, { id: id.replace(/^recent-/, ''), group, label, detail, lang, target });
      setLately(next);
      kept.set(key, JSON.stringify(next));
    },
    [key, lately],
  );
  return [lately, keep];
}

/** A question that was asked, of one of the person's projects or, without one, of them all. */
type Asking = { id: string; question: string; projectId: string | null };

/** The question that was asked, while its words stand in the field. */
function useAsking(words: string) {
  const trpc = useTRPC();
  const [asked, setAsked] = useState<Asking | null>(null);
  // That it couldn't be sent is said where its answer would stand.
  const { mutate: ask, isPending, error, isError, variables, reset } = useMutation(trpc.ask.ask.mutationOptions({ meta: { saysWhy: true }, onSuccess: ({ id }, { question, projectId }) => setAsked({ id, question, projectId }) }));
  const sent = isPending || isError ? variables.question === words : false;
  return {
    ask,
    again: ({ id, question, projectId }: Asking) => {
      reset();
      setAsked({ id, question, projectId });
    },
    drop: () => {
      setAsked(null);
      reset();
    },
    standing: asked?.question === words && !sent ? asked : sent ? { id: undefined, question: words, projectId: variables?.projectId ?? null } : null,
    unsent: sent ? error : null,
  };
}

export function Search({ first, sought = null, onAdd, onClose }: {
  /** A question chosen in Deputy's panel, asked at once. */
  first: string | null;
  /** Words a page was already looking for, to be found in every project. */
  sought?: string | null;
  onAdd: (what: 'risk' | 'decision') => void;
  onClose: () => void;
}) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const router = useRouter();
  const { project, projectRole, projects, setProject } = useSession();
  const tasks = useTaskSheet();
  const person = usePersonSheet();
  const w = frameWords(locale).search;

  const [words, setWords] = useState(first ?? sought ?? '');
  const typed = words.trim();
  const term = useDebounced(typed, 200);
  // In the project on a page of its own, and in all of them on every other page. Until the person chooses, it follows the page.
  const [chosen, setChosen] = useState<Scope | null>(sought ? 'all' : null);
  const outside = useOutsideProjects();
  const scope = chosen ?? (project && !outside ? 'project' : 'all');
  const everywhere = scope === 'all';
  // The groups the person asked to see whole.
  const [whole, setWhole] = useState<ReadonlySet<Group>>(new Set());
  const [lately, keep] = useLately();

  // Typing the name of a kind of record ("risks", "briefs") lists all of that kind.
  const browse = (['brief', 'risk'] as const).filter((kind) => term.length >= 3 && textMatches(term, groupLabel(m, locale, kind === 'brief' ? 'briefs' : 'risks')));
  const searches = !everywhere && !!project && (term.length >= LEAST_LETTERS || rowNumberIn(term) !== null);
  const here = useQuery(trpc.search.find.queryOptions({ projectId: project?.id ?? '', query: term, browse }, { enabled: searches }));
  const across = useQuery(trpc.search.everywhere.queryOptions({ query: term }, { enabled: everywhere && term.length >= LEAST_LETTERS }));

  const offered = useQuery(trpc.ask.offered.queryOptions()).data?.offered === true;
  const mine = useQuery(trpc.ask.mine.queryOptions(undefined, { enabled: offered && !typed })).data;
  const { ask, again, drop, standing, unsent } = useAsking(typed);
  // Where search looks: in the project open, or, under the answer to a question about another of them, in that one.
  const looksIn = everywhere ? null : (standing?.projectId ?? project?.id ?? null);
  const projectNamed = (id: string) => projects.find((p) => p.id === id)?.name;
  const question = useQuestion(standing?.id).data;
  const foot = useAnswerFoot(question);
  const begun = useRef(false);
  useEffect(() => {
    if (first && !begun.current) {
      begun.current = true;
      ask({ question: first, projectId: looksIn });
    }
  }, [first, ask, looksIn]);
  // Where Deputy gave no answer, what the search Ask ran found stands in its place (docs/knowledge-and-archive.md section 18.4).
  const unanswered = !!standing && question?.state === 'not_found';
  const beneath = useQuery(trpc.ask.results.queryOptions({ id: standing?.id ?? '' }, { enabled: unanswered && !!standing.id }));
  const lines: Lines = beneath.data?.hits.length ?? (beneath.isError ? 'unread' : 'looking');

  /** The way to a row's place, closing search first; what lives in another project is opened there. */
  const pressFor = useCallback(
    (target: Target, projectId: string | null, before?: () => void): Press => {
      const elsewhere = projectId && projectId !== project?.id ? projectId : null;
      const leave = () => {
        before?.();
        onClose();
        if (elsewhere) setProject(elsewhere, { stay: true });
      };
      if (target.kind === 'href' && !elsewhere) return { href: target.href, before: leave };
      return {
        onPress: () => {
          leave();
          if (target.kind === 'task') tasks.open(target.id);
          else if (target.kind === 'person') person.open(target.id);
          else router.push(target.href as Href);
        },
      };
    },
    [onClose, person, project?.id, router, setProject, tasks],
  );
  const found = useCallback(
    (row: Row, projectId: string | null = null): Found => {
      const { target } = row;
      const open: Press =
        target.kind === 'run'
          ? {
              onPress: () => {
                // A question opens its answer here; anything else leaves search.
                if (row.group !== 'questions') onClose();
                target.run();
              },
            }
          : // Pages stand in the sidebar, so only what is inside them is kept as opened lately.
            pressFor(target, projectId, row.group === 'goTo' || row.group === 'actions' || projectId ? undefined : () => keep(row, target));
      const note = row.state ? (
        <>
          <Words weight="600" tone={row.state.late ? 'lateInk' : undefined}>
            {row.state.words}
          </Words>
          {row.detail ? ` · ${row.detail}` : null}
        </>
      ) : (
        row.detail || undefined
      );
      return { id: `palette-${row.id}`, name: row.label, note, mark: row.mark, quote: row.lang, open };
    },
    [keep, onClose, pressFor],
  );

  const actions = useActions(onAdd);
  const at = usePathname();
  const places = usePlaces(typed);
  const others = useOthers(typed);
  const { rows: own, lists } = useProjectRows(typed, useMemo(() => (searches ? (here.data?.hits ?? []) : []), [searches, here.data]));
  const named = (all: string[], of: keyof typeof w.others) => joinList(locale, all.length > 4 ? [...all.slice(0, 3), pluralise(locale, w.others[of], all.length - 3)] : all);
  // What was sent to a client or a vendor is what they look for here, so it comes first, and says that it is theirs.
  const guest = !!projectRole && isGuestProjectRole(projectRole);
  const title = (group: Group) => (guest && group === 'sent' ? w.sent : groupLabel(m, locale, group));
  const grouped = (rows: (Row & { of?: string | null })[], per: number): FoundGroup[] =>
    inGroups(rows, per, whole, guest ? 'sent' : undefined).map(({ group, rows: shown, hidden }) => {
      const rest = { onPress: () => setWhole((now) => new Set([...now, group])) };
      const cut = shown.map((row) => found(row, row.of));
      if (!hidden.length) return { id: group, title: title(group), found: cut };
      // What else can be done, and with nothing typed where else to go, is named: the row says more than that there is more.
      if (group === 'actions' || (group === 'goTo' && !typed)) {
        const name = group === 'actions' ? w.every : w.everyPage;
        return { id: group, title: title(group), found: [...cut, { id: `palette-more-${group}`, name, note: named(hidden.map((r) => r.label), group), mark: { icon: ListBulletsIcon }, open: rest }] };
      }
      return { id: group, title: title(group), found: cut, more: { ...rest, words: pluralise(locale, group === 'passages' ? w.passages : m.memory.showMore, hidden.length) } };
    });
  // What was looked for in one project alone doesn't say which.
  const inAll = (hits: NonNullable<typeof across.data>['hits'], only: string | null = null) =>
    hits.map((hit) => {
      const { row, projectId } = everywhereRow(hit, { m, locale });
      const { hit: it } = hit;
      return it.kind === 'project' ? { ...row, target: { kind: 'run' as const, run: () => setProject(it.id) } } : { ...row, of: projectId ?? only };
    });

  const recent = lately.map((k): Row => ({ id: `recent-${k.id}`, group: 'recent', label: k.label, detail: k.detail, lang: k.lang, mark: { icon: GROUP_ICONS[k.group] ?? FileTextIcon }, target: k.target }));
  // "This project" is the one the page is about; any other is named.
  const about = (id: string | null) => (!id ? m.ask.scopes.all : id === project?.id && !outside ? w.here : projectNamed(id));
  const asked = questionRows(mine?.questions ?? [], about, (q) => {
    setWords(q.question);
    setChosen(q.scope);
    again(q);
  });
  const groups = standing
    ? grouped(unanswered ? inAll(beneath.data?.hits ?? [], standing.projectId) : [], PER_GROUP.found)
    : typed
      ? grouped([...places, ...actions.filter((a) => textMatches(typed, a.label)), ...(everywhere ? inAll(across.data?.hits ?? []) : own), ...others], PER_GROUP.found)
      : grouped([...recent, ...asked, ...places.filter(({ target }) => target.kind !== 'href' || target.href !== at), ...actions], PER_GROUP.offered);

  // Under an answer, only what stands beneath it is looked for.
  const answeredBy = unanswered ? beneath : everywhere ? across : here;
  const state = !typed || (standing && !unanswered) ? null : searchState({ typed, looked: unanswered ? typed : term, row: !everywhere && rowNumberIn(typed) !== null, answer: answeredBy });
  const status = (() => {
    // The project's own lists are looked through here, and only while its records are.
    const inLists = !!typed && !standing && !everywhere;
    const again = () => {
      if (state === 'failed') void answeredBy.refetch();
      if (inLists) lists.again();
    };
    // It says so beside whatever else is listed, since the records are missing from it.
    if (state === 'failed') return { words: w.failed, ways: [{ onPress: again, words: m.common.retry }] };
    if (inLists && lists.missed.length) return { words: interpolate(w.missed, { parts: joinList(locale, lists.missed.map((part) => w.parts[part])) }), ways: [{ onPress: again, words: m.common.retry }] };
    if (groups.length || standing) return null;
    if (state === 'short') return { words: w.short };
    if (state !== 'done' || (inLists && lists.looking)) return null;
    if (!everywhere) return { words: interpolate(w.nothing, { words: typed }), ways: [{ onPress: () => setChosen('all'), words: w.everywhere }] };
    const said = interpolate(w.nowhere, { words: typed });
    return project ? { words: said, ways: [{ onPress: () => setChosen('project'), words: outside ? interpolate(w.tasksOf, { project: project.name }) : w.tasksHere }] } : { words: said, why: w.apart };
  })();

  return (
    <SearchPanel
      onClose={onClose}
      words={words}
      onWords={setWords}
      where={
        project
          ? {
              id: everywhere ? 'everywhere' : 'here',
              project: outside || (looksIn && looksIn !== project.id) ? projectNamed(looksIn ?? project.id) : undefined,
              onChange: (to) => {
                setChosen(to === 'here' ? 'project' : 'all');
                setWhole(new Set());
              },
            }
          : null
      }
      groups={groups}
      onAsk={offered ? () => ask({ question: typed, projectId: everywhere ? null : (project?.id ?? null) }) : null}
      status={status}
      answer={
        standing ? (
          <Answer
            id={standing.id}
            unsent={unsent}
            lines={lines}
            everywhere={!standing.projectId}
            open={(projectId, href) => pressFor({ kind: 'href', href }, projectId)}
            onAgain={() => ask({ question: typed, projectId: standing.projectId })}
            onRemoved={drop}
          />
        ) : undefined
      }
      under={unanswered && typeof lines === 'number' && lines > 0 ? <AfterLines id={standing.id} onRemoved={drop} /> : undefined}
      foot={standing ? foot : undefined}
    />
  );
}
