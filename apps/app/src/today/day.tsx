import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter, type Href } from 'expo-router';
import { dayWords, handWords, type DayWords, type HandWords } from '@almodeer/i18n';
import type { Matter } from '@almodeer/domain';
import { useLook, type Headline, type Press } from '../kit';
import { useTaskSheet } from '../plan/TaskSheet';
import { useReadableContract } from '../screens/hooks';
import { useDid } from '../state/history';
import { useSession } from '../state/session';
import type { OnAnswered, TaskPart } from '../task/useTask';
import { useClientLetter, type Letter } from './letter';
import { useVisit, type Visit } from './visit';
import type { PathFrom } from './chain';
import { answeredBefore, clausesOf, forLetter, questionKeyOf } from './manager/asking';
import { useDayActs, type Day, type DayActs } from './dayData';
import { movesOf, type MovePreview, type Moves } from './manager/moves';
import type { Opens } from './manager/rows';
import { matterSays } from './says';

/** What opens over the page. One at a time. */
export type Over = 'chain' | 'late' | 'moves' | 'waits' | 'message' | 'people' | 'since' | 'meeting' | 'standup' | 'accept' | 'dates' | 'ends' | 'know' | 'coming' | 'spare' | 'private' | { value: string } | { decide: string } | { ask: string } | { write: string } | { letter: string; /** It was opened from the list of late tasks, which it leads back to. */ listed?: boolean } | { newDay: string } | { asked: string };

export interface DayPage {
  projectId: string;
  projectName: string;
  today: string;
  /** The reader's own name, and whether the project is theirs to manage alone. */
  me: string;
  pm: boolean;
  day: Day;
  /** Which of the reader's lists of what changed is this page's. */
  space: 'today' | 'sponsor_home';
  acts: DayActs;
  visit: Visit;
  /** It stands on a page of several projects, so what it opens makes its own project the one open first. */
  away: boolean;
  /** What was done leaves the page, and is said under the page's own line (hand/HandPage.tsx). Elsewhere it is said where it was done, in its place. */
  leaves: boolean;
  /** Someone else may be reading along, so the page counts nobody's days late. */
  shared: boolean;
  say: DayWords;
  /** What the page says of the thing in hand, of those behind it and of what was done. */
  hand: HandWords;
  /** The matter asked for as the thing in hand, by a press on its line or its tile, or because it was taken back. */
  front: { key: string } | null;
  bring: (key: string) => void;
  /** To the client, about what the contract leaves open. */
  letter: Letter;
  /** Late work and what waits behind it, once the plan is here to say. */
  from: PathFrom | null;
  /** The unfinished work and where it would go. Once it was moved there is nothing left to show, so what the move showed is kept. */
  moves: { of: MovePreview; drawn: Moves } | null;
  keepMoves: (moved: MovePreview | null) => void;
  /** `part`: where in it. */
  openTask: (taskId: string, part?: TaskPart) => Press;
  /** Opens the task's panel where a party's answer to it is written down, or its silence counted as one. The page then says what was answered. */
  answerFor: (taskId: string, at: 'record' | 'count', onAnswered: OnAnswered) => Press;
  go: (opens: Opens) => Press;
  over: Over | null;
  open: (over: Over) => void;
  shut: () => void;
}

const Context = createContext<DayPage | null>(null);

export function useDayPage(): DayPage {
  const page = useContext(Context);
  if (!page) throw new Error('useDayPage outside DayProvider');
  return page;
}

const NONE: Matter[] = [];

/** One project's Today: what it read, what was done on this visit, and what stands open over it. */
export function DayProvider({ day, asked, elsewhere = null, shared = false, leaves = false, children }: { day: Day; /** What the address asks to open. */ asked: Over | null; shared?: boolean; /** What is done leaves the page. */ leaves?: boolean; /** What was done with this project's matters on a page of several projects, which keeps it for all of them. */ elsewhere?: Visit | null; children: ReactNode }) {
  const { locale } = useLook();
  const { me, setProject } = useSession();
  const router = useRouter();
  const sheet = useTaskSheet();
  const { project, today, role, matters } = day.list!;
  const acts = useDayActs(project.id, today);
  const [front, setFront] = useState<DayPage['front']>(null);
  const bring = useCallback((key: string) => setFront({ key }), []);
  const here = useVisit(matters ?? NONE, useDid(), bring);
  const visit = elsewhere ?? here;
  const [over, setOver] = useState<Over | null>(null);
  // It opens once for each time it is asked for, so the same address opens it again.
  useEffect(() => {
    if (!asked) return;
    setOver(asked);
    router.setParams({ people: undefined, accept: undefined, brief: undefined, moves: undefined, waits: undefined });
  }, [asked, router]);
  const [moved, keepMoves] = useState<MovePreview | null>(null);
  const say = useMemo(() => dayWords(locale, today), [locale, today]);
  const hand = useMemo(() => handWords(locale, today), [locale, today]);
  const openTask = (taskId: string, part?: TaskPart): Press => ({ onPress: () => sheet.open(taskId, elsewhere ? project.id : undefined, part) });
  const answerFor: DayPage['answerFor'] = (taskId, at, onAnswered) => ({ onPress: () => sheet.open(taskId, elsewhere ? project.id : undefined, at, onAnswered) });
  const goTo = (href: string): Press => {
    // A link's own press waits for the page's code; a push beside it would leave without it.
    if (!elsewhere) return { href };
    return {
      onPress: () => {
        setProject(project.id, { stay: true });
        router.push(href as Href);
      },
    };
  };
  const work = day.work.data;
  const from = work ? { list: work, length: day.lengthOf, me: me.user.name, open: openTask } : null;
  // Work that was moved is drawn as it moved, until it is put back.
  const replan = visit.shown.find((matter) => matter.kind === 'replan');
  const preview = (replan && (visit.of(replan.key).busy || visit.settled(replan.key)) ? moved : null) ?? day.moves.data;
  // One of no work was read before or after what needs the person: it isn't there, and the tile that waits for it has it read again.
  const moves = preview?.updates.length && from ? { of: preview, drawn: movesOf(preview, from) } : null;
  const asking = visit.shown.find((matter) => matter.kind === 'questions');
  const language = useReadableContract()?.language ?? locale;
  const theirs = useMemo(() => dayWords(language, today), [language, today]);
  const letter = useClientLetter({
    projectId: project.id,
    projectName: project.name,
    today,
    from: me.user.name,
    to: asking?.for ?? null,
    language,
    questions: [
      ...visit.questions.map((q) => ({ key: q.key, ...forLetter(language, theirs, q, visit.settled(q.key) ? visit.of(q.key).kept : null) })),
      ...answeredBefore(day.call.data?.answered, visit.questions).map((a) => ({ key: questionKeyOf(a.questionId), text: a.text, clauses: clausesOf(language, a.clauses), neededBy: null, answer: a.answer })),
    ],
  });
  const page: DayPage = {
    projectId: project.id,
    projectName: project.name,
    today,
    me: me.user.name,
    pm: role === 'manager',
    day,
    space: role === 'sponsor' ? 'sponsor_home' : 'today',
    acts,
    visit,
    away: elsewhere !== null,
    leaves,
    shared,
    say,
    hand,
    front,
    bring,
    letter,
    from,
    moves,
    keepMoves,
    openTask,
    answerFor,
    go: (opens) => ('task' in opens ? openTask(opens.task) : goTo(opens.href)),
    over,
    open: setOver,
    shut: () => setOver(null),
  };
  return <Context.Provider value={page}>{children}</Context.Provider>;
}

/** Each matter by the words of its heading. */
export function useSays(): (matter: Matter) => Headline {
  const { locale, m } = useLook();
  const { today, say, visit } = useDayPage();
  return (matter) => matterSays(matter, { locale, m, say, today }, visit.questions.filter((q) => !visit.settled(q.key)).length);
}
