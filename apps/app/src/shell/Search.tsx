/**
 * Search, and asking Deputy, from one field (docs/ui/pages/sheets-states.md section 7; docs/knowledge-and-archive.md sections 11
 * and 18): in the open project or in all of a person's projects, each found under the person's own access. A question is
 * answered once, from what this same search finds, for the members of an organisation while Deputy is on.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { rowNumberIn, textMatches } from '@almodeer/domain';
import { frameWords, interpolate, joinList, pluralise } from '@almodeer/i18n';
import { SearchPanel, useLook, Words, type Found, type FoundGroup, type Press } from '../kit';
import { kept, keptKey } from '../lib/kept';
import { useTRPC } from '../lib/trpc';
import { usePersonSheet } from '../people/PersonSheet';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { FileTextIcon, ListBulletsIcon } from '../ui/icons';
import { Answer, useAnswerFoot, useQuestion } from './Answer';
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

/** The question that was asked, while its words stand in the field. */
function useAsking(words: string, scope: Scope) {
  const trpc = useTRPC();
  const { project } = useSession();
  const [asked, setAsked] = useState<{ id: string; question: string; scope: Scope } | null>(null);
  const { mutate, isPending, isError, variables, reset } = useMutation(trpc.ask.ask.mutationOptions({ onSuccess: ({ id }, { question, projectId }) => setAsked({ id, question, scope: projectId ? 'project' : 'all' }) }));
  const projectId = scope === 'all' ? null : (project?.id ?? null);
  const ask = useCallback((question: string) => mutate({ question, projectId }), [mutate, projectId]);
  const sent = isPending || isError ? variables.question === words : false;
  return {
    ask,
    again: (q: { id: string; question: string; scope: Scope }) => {
      reset();
      setAsked(q);
    },
    drop: () => {
      setAsked(null);
      reset();
    },
    standing: asked?.question === words && !sent ? asked : sent ? { id: undefined, question: words, scope } : null,
    lost: sent && isError,
  };
}

export function Search({ first, onAdd, onClose }: {
  /** A question chosen in Deputy's panel, asked at once. */
  first: string | null;
  onAdd: (what: 'risk' | 'decision') => void;
  onClose: () => void;
}) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const router = useRouter();
  const { project, setProject } = useSession();
  const tasks = useTaskSheet();
  const person = usePersonSheet();
  const w = frameWords(locale).search;

  const [words, setWords] = useState(first ?? '');
  const typed = words.trim();
  const term = useDebounced(typed, 200);
  // In the project on a page of its own, and in all of them on every other page. Until the person chooses, it follows the page.
  const [chosen, setChosen] = useState<Scope | null>(null);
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
  const { ask, again, drop, standing, lost } = useAsking(typed, scope);
  const question = useQuestion(standing?.id).data;
  const foot = useAnswerFoot(question);
  const begun = useRef(false);
  useEffect(() => {
    if (first && !begun.current) {
      begun.current = true;
      ask(first);
    }
  }, [first, ask]);
  // "Nothing in the records you can read supports an answer." stands over what the search Ask ran found (docs/knowledge-and-archive.md section 18.4).
  const unanswered = !!standing && question?.state === 'not_found';
  const beneath = useQuery(trpc.ask.results.queryOptions({ id: standing?.id ?? '' }, { enabled: unanswered && !!standing.id }));

  /** The way to a row's place, closing search first; what lives in another project is opened there. */
  const pressFor = useCallback(
    (target: Target, projectId: string | null, before?: () => void): Press => {
      const elsewhere = projectId && projectId !== project?.id ? projectId : null;
      const leave = () => {
        before?.();
        onClose();
        if (elsewhere) setProject(elsewhere, { stay: true });
      };
      if (target.kind === 'href' && !elsewhere) return { href: target.href, onPress: leave };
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
  const places = usePlaces(typed);
  const others = useOthers(typed);
  const own = useProjectRows(typed, useMemo(() => (searches ? (here.data?.hits ?? []) : []), [searches, here.data]));
  const named = (all: string[]) => joinList(locale, all.length > 4 ? [...all.slice(0, 3), pluralise(locale, frameWords(locale).deputy.more, all.length - 3)] : all);
  const title = (group: Group) => groupLabel(m, locale, group);
  const grouped = (rows: (Row & { of?: string | null })[], per: number): FoundGroup[] =>
    inGroups(rows, per, whole).map(({ group, rows: shown, hidden }) => {
      const rest = { onPress: () => setWhole((now) => new Set([...now, group])) };
      const cut = shown.map((row) => found(row, row.of));
      if (!hidden.length) return { id: group, title: title(group), found: cut };
      // What else can be done is named, so that the row says more than that there is more.
      if (group === 'actions') return { id: group, title: title(group), found: [...cut, { id: 'palette-more-actions', name: w.every, note: named(hidden.map((r) => r.label)), mark: { icon: ListBulletsIcon }, open: rest }] };
      return { id: group, title: title(group), found: cut, more: { ...rest, words: pluralise(locale, group === 'passages' ? w.passages : m.memory.showMore, hidden.length) } };
    });
  const inAll = (hits: NonNullable<typeof across.data>['hits']) =>
    hits.map((hit) => {
      const { row, projectId } = everywhereRow(hit, { m, locale });
      const { hit: it } = hit;
      return it.kind === 'project' ? { ...row, target: { kind: 'run' as const, run: () => setProject(it.id) } } : { ...row, of: projectId };
    });

  const recent = lately.map((k): Row => ({ id: `recent-${k.id}`, group: 'recent', label: k.label, detail: k.detail, lang: k.lang, mark: { icon: GROUP_ICONS[k.group] ?? FileTextIcon }, target: k.target }));
  const asked = questionRows(mine?.questions ?? [], { project: w.here, all: m.ask.scopes.all }, (q) => {
    setWords(q.question);
    setChosen(q.scope);
    again({ id: q.id, question: q.question, scope: q.scope });
  });
  const groups = standing
    ? grouped(unanswered ? inAll(beneath.data?.hits ?? []) : [], PER_GROUP.found)
    : typed
      ? grouped([...places, ...actions.filter((a) => textMatches(typed, a.label)), ...(everywhere ? inAll(across.data?.hits ?? []) : own), ...others], PER_GROUP.found)
      : grouped([...recent, ...asked, ...actions], PER_GROUP.offered);

  // Under an answer, only what stands beneath it is looked for.
  const answeredBy = unanswered ? beneath : everywhere ? across : here;
  const state = !typed || (standing && !unanswered) ? null : searchState({ typed, looked: unanswered ? typed : term, row: !everywhere && rowNumberIn(typed) !== null, answer: answeredBy });
  const status = (() => {
    // It says so beside whatever else is listed, since the records are missing from it.
    if (state === 'failed') return { words: w.failed, ways: [{ onPress: () => void answeredBy.refetch(), words: m.common.retry }] };
    if (groups.length || standing) return null;
    if (state === 'short') return { words: w.short };
    if (state === 'done') return { words: interpolate(w.nothing, { words: typed }), ...(everywhere ? { why: w.apart } : { ways: [{ onPress: () => setChosen('all'), words: w.everywhere }] }) };
    return null;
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
              onChange: (to) => {
                setChosen(to === 'here' ? 'project' : 'all');
                setWhole(new Set());
              },
            }
          : null
      }
      groups={groups}
      onAsk={offered ? () => ask(typed) : null}
      status={status}
      answer={
        standing ? (
          <Answer
            id={standing.id}
            lost={lost}
            everywhere={standing.scope === 'all'}
            open={(projectId, href) => pressFor({ kind: 'href', href }, projectId)}
            onAgain={() => ask(typed)}
            onRemoved={drop}
          />
        ) : undefined
      }
      foot={standing ? foot : undefined}
    />
  );
}
