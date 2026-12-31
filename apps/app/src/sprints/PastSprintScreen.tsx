/** A sprint by its number: a past one as it stood at its close, what was done in it and what its close moved on; one that is planned, with what is chosen for it so far. The one that runs has a page of its own. */
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { BackTo, Empty, Loading, NotLoaded, NotShared } from '../kit/parts';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { usePlanLive } from '../plan/data';
import { useAgileNav } from '../shell/nav';
import { ItemPanel } from '../shell/parts';
import { useBacklog, usePastSprint, useSprint } from './data';
import { ItemRows, Records } from './LeftView';
import { Goal } from './pieces';
import { burnDataOf, LeftDrawing, useTall } from './Points';
import { useSprintWords, useVoices } from './useWork';

export default function PastSprintScreen() {
  usePlanLive();
  const { m, layout } = useLook();
  const params = useLocalSearchParams<{ number?: string; item?: string }>();
  const nav = useAgileNav();
  const page = usePastSprint(Number(params.number ?? 0));
  // An item that is pressed here opens with the sprints and the releases it may be given.
  useBacklog();
  const data = page.data;
  const w = useSprintWords(data?.today ?? '');
  const name = data ? w.sprint(data.sprint) : w.page;
  useInFrame({ name, back: { words: w.one.back, href: '/run/sprint' } });
  if (data?.sprint.state === 'active') return <Redirect href="/run/sprint" />;
  const back = layout === 'phone' ? undefined : <BackTo words={w.one.back} href="/run/sprint" />;
  return (
    <Workbench name={name} back={back} count={data ? w.span(data.sprint.startsOn, data.sprint.endsOn) : undefined} flow>
      {nav && !nav.sprint ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : data ? (
        <Held data={data} rituals={{ retrospective: nav?.sprint?.retrospective ?? false, records: nav?.sprint?.review === 'record' }} open={params.item ?? null} />
      ) : page.isError ? (
        <NotLoaded error={page.error} onRetry={() => void page.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 330 }, { kind: 'rows', count: 5 }]} />
      )}
    </Workbench>
  );
}

function Held({ data, rituals, open }: { data: NonNullable<ReturnType<typeof usePastSprint>['data']>; rituals: { retrospective: boolean; records: boolean }; open: string | null }) {
  const { sprint, count, burndown, today } = data;
  const router = useRouter();
  const w = useSprintWords(today);
  const voices = useVoices(today);
  const height = useTall();
  // The next sprint alone is planned on a page of its own.
  const { data: running } = useSprint();
  const plans = running?.can.plan && running.next?.number === sprint.number;
  const page = { w, voices, columns: [], openItem: (item: string | null) => router.setParams({ item: item ?? undefined }) };
  const groups = [
    { key: 'done', title: w.one.done, items: data.done },
    { key: 'moved', title: w.one.movedOn, items: data.movedOn },
    { key: 'open', title: sprint.state === 'planned' ? w.one.chosen : w.one.open, items: data.items },
  ].filter(({ items }) => items.length);
  /** Planned, with nothing chosen for it so far. */
  const yet = sprint.state === 'planned' && !groups.length;
  const size = burndown ? burnDataOf(burndown) : null;
  const most = size ? Math.max(1, size.added.reduce((sum, { amount }) => sum + amount, size.start), ...size.remaining) : 1;
  const stands = sprint.state === 'cancelled' ? w.fill(w.one.cancelled, { reason: w.own(sprint.cancelReason ?? '') }) : sprint.state === 'planned' ? w.one.planned : count?.total ? w.doneOf(w.one.closed, count.unit, count.done, count.total) : null;
  const came = count ? w.onTheWay(count.unit, count.added) : null;
  return (
    <View style={{ gap: 36, paddingTop: 8, maxWidth: 1104 }}>
      {yet ? (
        <Empty title={w.one.emptyYet.title} words={w.one.emptyYet.words} start={plans ? { words: w.of(w.plan, sprint), href: '/run/sprint/next' } : undefined} />
      ) : stands ? (
        <View style={{ gap: 4 }}>
          <Words as="title" heading={2}>
            {stands}
          </Words>
          {came ? <Words tone="mute">{came}</Words> : null}
        </View>
      ) : null}
      {sprint.goal ? <Goal w={w}>{sprint.goal}</Goal> : null}
      {burndown && burndown.case !== 'not_started' && burndown.case !== 'no_items' ? <LeftDrawing b={burndown} w={w} today={today} endsOn={sprint.endsOn} scale={{ most, height }} told={stands !== null} /> : null}
      {sprint.state === 'closed' ? <Records data={{ today, sprint, ...rituals }} w={w} always /> : null}
      {groups.length ? (
        groups.map(({ key, title, items }) => (
          <View key={key}>
            <Words weight="600" heading={2} balance={false} style={{ marginBottom: 4 }}>
              {title}
            </Words>
            <ItemRows items={items} page={page} label={title} on={sprint.number} went={key === 'moved' ? (item) => (item.sprint ? w.fill(w.ritual.movedTo, { sprint: w.sprint(item.sprint) }) : w.ritual.movedBack) : undefined} />
          </View>
        ))
      ) : yet ? null : (
        <Words tone="mute">{w.one.empty}</Words>
      )}
      {open ? <ItemPanel key={open} itemId={open} onClose={() => page.openItem(null)} /> : null}
    </View>
  );
}
