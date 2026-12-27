/**
 * A release (docs/delivery-and-agile.md sections 8.4 and 12.3): when it is likely done at the pace so far beside the day its
 * milestone is due, how that is worked out, and what is in it. The project manager marks it delivered. While something in it
 * is still open that is an outlined button, and the panel says what is open: it can be delivered all the same.
 */
import { useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { calendarDaysBetween } from '@almodeer/domain';
import { flowWeeksSoFar, markDeliveredText, releaseLeftText, releaseMethod, releaseTitle, slipDone, workPhrase, type SprintPageWords } from '@almodeer/i18n';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Act, BackTo, Go, Loading, NotLoaded, NotShared, Panel, Row, Rows, Second, Tool, Unfolds } from '../kit/parts';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { usePlanLive } from '../plan/data';
import { useHeard } from '../plan/said';
import { SaidBar } from '../schedule/Bars';
import { RowStyle } from '../schedule/RowStyle';
import { useAgileNav } from '../shell/nav';
import { ItemPanel } from '../shell/parts';
import { useShut } from '../state/goOn';
import { PencilSimpleIcon } from '../ui/icons';
import { useBacklog, useRelease, type ReleasePage } from './data';
import { GroupHead, ItemLine, Some } from './ItemRows';
import { useTall } from './Points';
import { DeliverPanel, ReleasePanel } from './ReleasePanels';
import { isAfter } from './ReleaseBars';
import { useStands } from './ReleasesView';
import { Rise, type Forecast } from './Rise';
import { useLineKeys } from './useLineKeys';
import { useSprintWords } from './useWork';
import { clauseLabel, releaseLabel } from './words';

const LIST = '/plan/backlog?view=releases';

export default function ReleaseScreen() {
  usePlanLive();
  const { m, locale, layout } = useLook();
  const params = useLocalSearchParams<{ number?: string }>();
  const number = Number(params.number ?? 0);
  const nav = useAgileNav();
  const page = useRelease(number);
  const w = useSprintWords(page.data?.today ?? '');
  const { back } = w.backlog.one;
  const name = releaseLabel(locale, page.data?.release ?? { number, name: null });
  // On a phone its action has the tabs' place.
  useInFrame({ name, back: { words: back, href: LIST }, alone: true });
  if (page.data) return <Opened page={page.data} w={w} name={name} />;
  return (
    <Workbench name={name} back={layout === 'phone' ? undefined : <BackTo words={back} href={LIST} />} flow>
      {nav && (!nav.backlog || nav.backlog.sharedOnly) ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : page.isError ? (
        <NotLoaded error={page.error} onRetry={() => void page.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 280 }, { kind: 'rows', count: 5, boxed: true }]} />
      )}
    </Workbench>
  );
}

function Opened({ page, w, name }: { page: ReleasePage; w: SprintPageWords; name: string }) {
  const { locale, layout, scale, c } = useLook();
  const router = useRouter();
  const params = useLocalSearchParams<{ item?: string }>();
  const backlog = useBacklog();
  const { release, forecast, chart, groups, can, today } = page;
  const { flow }: Forecast = forecast;
  const { milestone, plannedOn, deliveredOn } = release;
  const { one } = w.backlog;
  const [open, setOpen] = useState<'change' | 'deliver' | 'how' | null>(null);
  const shut = useShut(open, setOpen);
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const [area, setArea] = useState<ComponentRef<typeof View> | null>(null);
  useLineKeys(area);
  const itemOpen = params.item ?? null;
  const [said, hush] = useHeard(!itemOpen);
  const phone = layout === 'phone';
  const beside = layout === 'desktop' && scale < 1.5;
  const tall = useTall() - 70;
  const openItem = (id: string | null) => router.setParams({ item: id ?? undefined });

  const deliverable = can.deliver && !deliveredOn;
  const ready = deliverable && groups.length > 0 && page.left.notDone === 0;
  const deliver = markDeliveredText(locale, release.number);
  // With nothing in it done, delivering it is still possible and nothing the page asks for: words, with why beside them.
  const early = groups.length > 0 && !groups.some((g) => g.items.some((i) => i.status === 'done'));
  const Mark = ready ? Go : Second;
  const act = !deliverable ? null : early ? (
    <View style={phone ? { alignItems: 'center' } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
      <Words as="note" tone="mute">
        {one.nothingDone}
      </Words>
      <Act landing="deliver" onPress={() => setOpen('deliver')}>
        {deliver}
      </Act>
    </View>
  ) : (
    <Mark wide={phone} landing="deliver" onPress={() => setOpen('deliver')}>
      {deliver}
    </Mark>
  );
  const clause = milestone?.source ? clauseLabel(locale, milestone.source) : null;
  const how = releaseMethod(locale, forecast);
  const due = { forecast, milestone };
  const stands = useStands()(due);
  const against = deliveredOn && milestone?.due ? slipDone(locale, calendarDaysBetween(milestone.due, deliveredOn)) : null;
  // How far the likely day has come from the plan's own, which another day in the contract doesn't say.
  const off = plannedOn && !deliveredOn && forecast.case === 'forecast' && forecast.likely ? calendarDaysBetween(plannedOn, forecast.likely) : 0;
  const facts: [string, string][] = [
    [one.facts.milestone, milestone ? w.own(milestone.name) : w.backlog.releases.noMilestone],
    ...(milestone?.due ? [[one.facts.due, clause ? `${w.long(milestone.due)}${w.comma}${clause}` : w.long(milestone.due)] as [string, string]] : []),
    ...(milestone?.owedToParty ? [[one.facts.owed, w.own(milestone.owedToParty)] as [string, string]] : []),
    [one.facts.planned, plannedOn ? (off ? w.count(off > 0 ? one.plannedAfter : one.plannedBefore, Math.abs(off), { date: w.long(plannedOn) }) : w.long(plannedOn)) : one.noDay],
    // The fact's own name says that it is done.
    [one.facts.done, forecast.scope ? w.fill(one.amount, { done: w.n(forecast.done), total: workPhrase(locale, forecast.unit, forecast.scope, 'of') }) : w.backlog.releases.empty],
    // A sentence in the panel; here it stands in a list of facts, none of which ends in a full stop.
    ...(groups.length ? [[one.facts.left, releaseLeftText(locale, page.left)?.replace(/\.$/, '') ?? w.backlog.releases.allAccepted] as [string, string]] : []),
  ];
  return (
    <Workbench
      name={name}
      back={phone ? undefined : <BackTo words={one.back} href={LIST} />}
      end={
        <>
          {!can.edit ? null : phone ? (
            <Tool icon={PencilSimpleIcon} label={one.change} landing="change" onPress={() => setOpen('change')} />
          ) : (
            <Act landing="change" onPress={() => setOpen('change')}>
              {one.change}
            </Act>
          )}
          {phone || !act ? null : <View style={{ marginStart: scale >= 1.25 ? 0 : 12 }}>{act}</View>}
        </>
      }
      foot={said ? <SaidBar said={said} w={w.schedule} onGone={hush} onBack={() => undefined} /> : act && phone ? act : undefined}
      flow
    >
      <RowStyle hover={c.hover} />
      <View style={{ gap: 30, paddingTop: 8 }}>
        {deliveredOn ? (
          <Words as="title" weight="600">
            <Words weight="600">{one.facts.delivered}</Words> {w.long(deliveredOn)}
            {against ? (
              <Words tone="mute" weight="400">
                {w.comma}
                {against}
              </Words>
            ) : null}
          </Words>
        ) : null}
        <View style={beside ? { flexDirection: 'row', alignItems: 'flex-start', gap: 56 } : { gap: 30 }}>
          {forecast.scope ? (
            <View testID="release-days" style={beside ? { flex: 1, minWidth: 0 } : null}>
              <Rise forecast={forecast} chart={chart} due={milestone?.due ? { date: milestone.due, clause } : null} stands={stands ? { words: stands, late: isAfter(due) } : null} w={w} today={today} tall={tall} />
              {how ? (
                <View style={{ flexDirection: 'row' }}>
                  <Act small landing="how" onPress={() => setOpen('how')}>
                    {one.how}
                  </Act>
                </View>
              ) : forecast.case === 'delivered' ? null : (
                <Words tone="mute">
                  {[releaseTitle(locale, { ...forecast, name }, milestone?.due ?? null), forecast.case === 'too_early' && flow ? flowWeeksSoFar(locale, flow.weeks) : null].filter(Boolean).join(' ')}
                </Words>
              )}
            </View>
          ) : null}
          <View style={beside ? { width: 356 } : null}>
            <Rows label={name}>
              {facts.map(([what, said]) => (
                <Row key={what} plain name={<>{what}</>} end={said} />
              ))}
            </Rows>
          </View>
        </View>
        <View ref={setArea}>
          <Words weight="600" heading={2} balance={false}>
            {one.epics}
          </Words>
          {groups.length ? (
            groups.map((group) => {
              const id = group.epic?.id ?? 'none';
              const shut = folded[id] ?? false;
              return (
                <View key={id} role="group" aria-label={group.epic?.name ?? one.noEpic}>
                  <GroupHead id={id} name={group.epic?.name ?? one.noEpic} record={!!group.epic} note={w.workSize('items', group.items.length)} folded={shut} onFold={() => setFolded({ ...folded, [id]: !shut })} />
                  <Unfolds open={!shut} style={{ paddingBottom: 14 }}>
                    <Some of={group.items} w={w}>
                      {(item) => <ItemLine key={item.id} item={item} w={w} chosen={item.status === 'done'} note={item.status === 'done' ? w.backlog.groups.done : item.sprint ? w.sprint(item.sprint) : null} onOpen={() => openItem(item.id)} />}
                    </Some>
                  </Unfolds>
                </View>
              );
            })
          ) : (
            <Words tone="mute" style={{ paddingTop: 6 }}>
              {one.none}
            </Words>
          )}
        </View>
      </View>

      {itemOpen ? <ItemPanel key={itemOpen} itemId={itemOpen} onClose={() => openItem(null)} /> : null}
      {open === 'change' ? (
        <ReleasePanel
          w={w}
          milestones={backlog.data?.milestones}
          failed={backlog.isError && !backlog.data ? { error: backlog.error, onRetry: () => void backlog.refetch() } : undefined}
          release={release}
          nextNumber={release.number}
          onClose={shut}
        />
      ) : null}
      {open === 'deliver' ? <DeliverPanel page={page} w={w} onClose={shut} /> : null}
      {open === 'how' && how ? (
        <Panel open onClose={shut} title={how.title}>
          <View style={{ gap: 18 }}>
            {how.lines.map(({ lead, body }) => (
              <View key={lead} style={{ gap: 2 }}>
                <Words weight="600">{lead}</Words>
                <Words tone="mute">{body}</Words>
              </View>
            ))}
            <Words tone="mute">{how.closing}</Words>
          </View>
        </Panel>
      ) : null}
    </Workbench>
  );
}
