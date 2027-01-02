/**
 * Run → Decisions (docs/spaces-and-registers.md sections 3.3, 6.6 and 12): every decision the reader may read, in the order of
 * their dates, what waits before what was decided. Beside it stand the project's lessons and, for the managers, the lessons of
 * other projects that fit this one, at an address of their own. Whoever reads lessons and no decision has a page of lessons,
 * and someone who reads none of it is sent to the space's home.
 */
import type { ReactNode } from 'react';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { Brief, Loading, NotLoaded, useInFrame, useLook, Views } from '../kit';
import { useToView } from '../lib/toView';
import { Lessons } from '../lessons/Lessons';
import { Offered } from '../lessons/Offered';
import { useDecisionLog } from '../money/data';
import { useDecisionsViews, useManagesRegisters } from '../registers/data';
import { viewHref } from '../registers/views';
import { NothingYours } from '../shell/NoPage';
import { Log } from './Log';
import { useDecisionWords } from './parts';

type LogView = 'log' | 'lessons' | 'from-others';

export const DecisionsPage = () => <Page view="log" />;

export function LessonsPage() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  return <Page view={view === 'from-others' ? view : 'lessons'} />;
}

function Page({ view }: { view: LogView }) {
  const { offered, waits, failed } = useDecisionsViews();
  const views = offered as readonly LogView[];
  if (waits) return <Coming view={view} />;
  // Which lessons there are to read couldn't be heard. The decisions are asked for by themselves, and say so where they couldn't be either.
  if (failed && view === 'log') return <Decisions views={['log']} />;
  if (failed)
    return (
      <Framed view={view} views={[]}>
        <NotLoaded error={failed.error} onRetry={failed.retry} />
      </Framed>
    );
  if (!views[0]) return <NoneOfIt view={view} />;
  if (!views.includes(view)) return <Redirect href={viewHref('decisions', views[0], views) as Href} />;
  if (view === 'lessons') return <Lessons views={views} />;
  if (view === 'from-others') return <Offered views={views} />;
  return <Decisions views={views} />;
}

function Decisions({ views }: { views: readonly LogView[] }) {
  const log = useDecisionLog();
  const manages = useManagesRegisters();
  if (log.isPending) return <Coming view="log" />;
  if (!log.data)
    return (
      <Framed waiting view="log" views={views}>
        <NotLoaded error={log.error} onRetry={() => void log.refetch()} />
      </Framed>
    );
  // Of an archived project a manager is told that none were recorded, though nothing of it can be changed any more.
  if (!manages && !log.data.decisions.length) return <NoneOfIt view="log" />;
  return <Log log={log.data} views={views} />;
}

/** No decision involves them, and no lesson is theirs to read. */
function NoneOfIt({ view }: { view: LogView }) {
  const { m } = useLook();
  return <NothingYours name={useDecisionWords('').views[view]} back={{ words: m.nav.spaces.run, href: '/run' }} />;
}

function Coming({ view }: { view: LogView }) {
  return (
    <Framed waiting view={view} views={[]}>
      <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 5 }]} />
    </Framed>
  );
}

/** The page's own line, what it says, and its views under that. */
export function Framed({ view, views, end, waiting = false, children, bands }: { view: LogView; views: readonly LogView[]; end?: ReactNode; /** Nothing of it is here yet, and `children` stand in its place. */ waiting?: boolean; children: ReactNode; bands?: ReactNode }) {
  const { m } = useLook();
  const show = useToView();
  const w = useDecisionWords('');
  const name = view === 'log' || views.includes('log') ? w.title : w.views.lessons;
  useInFrame({ name, back: { words: m.nav.spaces.run, href: '/run' } });
  return (
    <Brief
      name={name}
      end={end}
      top={waiting ? null : children}
      views={<Views of={views.map((id) => ({ id, words: w.views[id] }))} shown={view} onShow={(id) => show(viewHref('decisions', id, views))} />}
      first={waiting ? children : null}
    >
      {bands}
    </Brief>
  );
}
