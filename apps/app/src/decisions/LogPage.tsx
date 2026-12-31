/**
 * Plan → Decisions and lessons, and Run → Decisions (docs/spaces-and-registers.md sections 3.3, 6.6 and 12): one record,
 * two pages. Plan holds every decision the reader may read, in the order of their dates, with the project's lessons and,
 * for the managers, the lessons of other projects that fit this one. Run holds what is still to decide and to look back
 * on. Someone who reads none of it is sent to the space's home.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { BackTo, Brief, Either, Loading, NotLoaded, Showing, useInFrame, useLook } from '../kit';
import { Lessons } from '../lessons/Lessons';
import { Offered } from '../lessons/Offered';
import { useDecisionLog } from '../money/data';
import { useDecisionsViews } from '../registers/data';
import { viewFrom, viewHref, type RegisterView } from '../registers/views';
import { Log } from './Log';
import { useDecisionWords } from './parts';

type LogView = 'log' | 'lessons' | 'from-others';

export function PlanDecisions() {
  const { view: asked } = useLocalSearchParams<{ view?: string }>();
  const { offered, waits, failed } = useDecisionsViews();
  const view = viewFrom('decisions', asked, offered) as LogView | null;
  if (failed)
    return (
      <Framed space="plan" view="log" views={[]}>
        <NotLoaded error={failed.error} onRetry={failed.retry} />
      </Framed>
    );
  if (waits) return <Coming space="plan" />;
  if (!view) return <Redirect href={'/plan' as Href} />;
  const views = offered as readonly LogView[];
  if (view === 'lessons') return <Lessons views={views} />;
  if (view === 'from-others') return <Offered views={views} />;
  return <Decisions space="plan" views={views} />;
}

export function RunDecisions() {
  return <Decisions space="run" views={[]} />;
}

function Decisions({ space, views }: { space: 'plan' | 'run'; views: readonly LogView[] }) {
  const log = useDecisionLog();
  if (log.isPending) return <Coming space={space} />;
  if (!log.data)
    return (
      <Framed waiting space={space} view="log" views={views}>
        <NotLoaded error={log.error} onRetry={() => void log.refetch()} />
      </Framed>
    );
  if (space === 'run' && !log.data.canManage && !log.data.decisions.length) return <Redirect href={'/run' as Href} />;
  return <Log log={log.data} space={space} views={views} />;
}

function Coming({ space }: { space: 'plan' | 'run' }) {
  return (
    <Framed waiting space={space} view="log" views={[]}>
      <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 5 }]} />
    </Framed>
  );
}

/** The page's own line, with its views in it, and what stands first under it. On a phone and a tablet the views have a line of their own. */
export function Framed({ space, view, views, end, waiting = false, children, bands }: { space: 'plan' | 'run'; view: LogView; views: readonly LogView[]; end?: ReactNode; /** Nothing of it is here yet, and `children` stand in its place. */ waiting?: boolean; children: ReactNode; bands?: ReactNode }) {
  const { m, layout } = useLook();
  const router = useRouter();
  const w = useDecisionWords('');
  const name = space === 'plan' ? w.title : w.runTitle;
  const back = { words: m.nav.spaces[space], href: `/${space}` };
  useInFrame({ name, back });
  const desktop = layout === 'desktop';
  const ways = views.map((id) => ({ id, words: w.views[id] }));
  const choose = (id: LogView) => router.push(viewHref('decisions', id as RegisterView, views as readonly RegisterView[]) as Href);
  const several = ways.length > 1;
  return (
    <Brief
      name={name}
      back={<BackTo {...back} />}
      end={
        <>
          {desktop && several ? <Either label={w.views.label} ways={ways} chosen={view} onChoose={choose} /> : null}
          {end}
        </>
      }
      top={
        <>
          {waiting ? null : children}
          {several && !desktop ? (
            <View style={{ marginTop: 12 }}>
              <Showing groups={[{ label: w.views.label, kinds: ways, chosen: view, onChoose: (id) => choose(id as LogView) }]} />
            </View>
          ) : null}
        </>
      }
      first={waiting ? children : null}
    >
      {bands}
    </Brief>
  );
}
