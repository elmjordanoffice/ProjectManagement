import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter, type Href } from 'expo-router';
import { dayWords, headlines, mineDayWords, type DayWords } from '@almodeer/i18n';
import type { Matter } from '@almodeer/domain';
import { useLook, type Headline, type Press } from '../kit';
import { useTaskSheet } from '../plan/TaskSheet';
import { useReadableContract } from '../screens/hooks';
import { useSession } from '../state/session';
import { useClientLetter, type Letter } from './letter';
import { useVisit, type Visit } from './visit';
import { asideOf, isAside } from './aside';
import type { PathFrom } from './chain';
import { forLetter } from './manager/asking';
import { useDayActs, type Day, type DayActs } from './dayData';
import { movesOf, type MovePreview, type Moves } from './manager/moves';
import type { Opens } from './manager/rows';

/** What opens over the page. One at a time. */
export type Over = 'chain' | 'moves' | 'message' | 'people' | 'since' | 'meeting' | 'standup' | 'accept' | 'dates' | 'ends' | 'know' | { value: string } | { ask: string };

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
  say: DayWords;
  /** To the client, about what the contract leaves open. */
  letter: Letter;
  /** Late work and what waits behind it, once the plan is here to say. */
  from: PathFrom | null;
  /** The unfinished work and where it would go. Once it was moved there is nothing left to show, so what the move showed is kept. */
  moves: { of: MovePreview; drawn: Moves } | null;
  keepMoves: (moved: MovePreview | null) => void;
  openTask: (taskId: string) => Press;
  go: (opens: Opens) => Press;
  over: Over | null;
  open: (over: Over) => void;
  shut: () => void;
}

const Context = createContext<DayPage | null>(null);

/** The words of a large thing on one line: the name of a part, or a note in a drawing. */
export const spoken = ({ lines }: Headline): string => lines.join(' ');

export function useDayPage(): DayPage {
  const page = useContext(Context);
  if (!page) throw new Error('useDayPage outside DayProvider');
  return page;
}

const NONE: Matter[] = [];

/** One project's Today: what it read, what was done on this visit, and what stands open over it. */
export function DayProvider({ day, asked, children }: { day: Day; /** What the address asks to open. */ asked: Over | null; children: ReactNode }) {
  const { locale } = useLook();
  const { me } = useSession();
  const router = useRouter();
  const sheet = useTaskSheet();
  const { project, today, role, matters } = day.list!;
  const acts = useDayActs(project.id, today);
  const visit = useVisit(matters ?? NONE);
  const [over, setOver] = useState<Over | null>(null);
  // It opens once for each time it is asked for, so the same address opens it again.
  useEffect(() => {
    if (!asked) return;
    setOver(asked);
    router.setParams({ people: undefined, accept: undefined, brief: undefined });
  }, [asked, router]);
  const [moved, keepMoves] = useState<MovePreview | null>(null);
  const say = useMemo(() => dayWords(locale, today), [locale, today]);
  const openTask = (taskId: string): Press => ({ onPress: () => sheet.open(taskId) });
  const work = day.work.data;
  const from = work ? { list: work, length: day.lengthOf, me: me.user.name, open: openTask } : null;
  const preview = moved ?? day.moves.data;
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
    questions: visit.questions.map((q) => ({ key: q.key, ...forLetter(language, theirs, q, visit.settled(q.key) ? visit.of(q.key).kept : null) })),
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
    say,
    letter,
    from,
    moves: preview && from ? { of: preview, drawn: movesOf(preview, from) } : null,
    keepMoves,
    openTask,
    go: (opens) => ('task' in opens ? openTask(opens.task) : { onPress: () => router.push(opens.href as Href), href: opens.href }),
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
  const mine = mineDayWords(locale, today);
  const at = { locale, today };
  return (matter) => {
    if (isAside(matter)) return asideOf(matter, { locale, m, say, today }).says;
    switch (matter.kind) {
      case 'chain':
        return headlines.today.waits(at, { held: matter.holds, late: matter.tasks.length });
      case 'late':
        return headlines.today.late(at, { n: matter.tasks.length });
      case 'questions': {
        const open = visit.questions.filter((q) => !visit.settled(q.key)).length;
        return open ? headlines.matters.questions(at, { n: open, who: matter.for?.person ? matter.for.person.name.split(' ')[0]! : null }) : headlines.matters.answered(at);
      }
      case 'facts':
        return headlines.today.facts(at, { n: matter.count });
      case 'replan':
        return headlines.matters.moves(at, { n: matter.replan.plannedBeforeToday });
      case 'look_back':
        return headlines.matters.look(at);
      case 'own':
        return matter.state === 'late' ? headlines.mine.past(at, { n: 1 }) : mine.lines(mine.lead.mayMiss);
      case 'asked':
        return mine.lines(mine.lead.asked);
      case 'decide':
        return headlines.sponsor.decide(at, { n: 1 });
      case 'answer':
        return headlines.client.answer(at, { n: 1 });
    }
  };
}
