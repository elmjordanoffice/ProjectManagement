/**
 * The backlog as a client's or a vendor's representative reads it (docs/delivery-and-agile.md section 13): only the items
 * shared with their party, in their order, with their releases. The client's product owner also reads the estimates and what
 * done means, orders the shared items among the places they hold, accepts or returns what is done, and asks for something
 * new, which goes to the project manager. Nothing of the team's own records is here.
 */
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { BacklogMove } from '@almodeer/domain';
import { backlogSentenceText, type SprintPageWords } from '@almodeer/i18n';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Field, FootBar, Go, Loading, Menu, NotLoaded, NotSaved, NotShared, Panel, Tool } from '../kit/parts';
import { Facts } from '../kit/parts/Rows';
import { Words } from '../kit/Words';
import { Workbench } from '../kit/Workbench';
import { placeOfShared } from '../lib/instant/kinds/backlog';
import { useTRPCClient } from '../lib/trpc';
import { useHeard, useSaid } from '../plan/said';
import { SaidBar } from '../schedule/Bars';
import { mark } from '../schedule/mark';
import { RowStyle } from '../schedule/RowStyle';
import { useAgileNav } from '../shell/nav';
import { useInstant } from '../state/history';
import { useSession } from '../state/session';
import { CardStyle } from '../tasks/CardStyle';
import { useCardDrag } from '../tasks/useCardDrag';
import { DotsThreeIcon, DownloadSimpleIcon } from '../ui/icons';
import { useSharedBacklog, type SharedBacklog, type SharedItem } from './data';
import { Section } from './ItemPanel';
import { GroupHead, ItemLine, Some } from './ItemRows';
import { AnswerActs, Lines } from './Panels';
import { StripOf } from './ReleaseStrip';
import { useExport } from './useExport';
import { useLineKeys } from './useLineKeys';
import { useSave, useSprintWords, waitsForAnswer } from './useWork';
import { movesAt, releaseLabel } from './words';

export function SharedBacklogScreen() {
  const { m } = useLook();
  const nav = useAgileNav();
  const page = useSharedBacklog();
  const w = useSprintWords(page.data?.today ?? '');
  useInFrame({ name: w.backlog.title });
  if (page.data) return <Shared page={page.data} w={w} />;
  return (
    <Workbench name={w.backlog.title} flow>
      {nav && !nav.backlog?.sharedOnly ? <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} /> : page.isError ? <NotLoaded error={page.error} onRetry={() => void page.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 6 }]} />}
    </Workbench>
  );
}

type Id = 'waiting' | 'open' | 'done';

/** The product owner's answer, as their own side reads it. */
const answered = (w: SprintPageWords, { outcome, reason }: NonNullable<SharedItem['answer']>): string => (outcome === 'accepted' ? w.backlog.row.accepted : w.fill(w.board.returned, { reason: w.own(reason ?? '') }));

function Shared({ page, w }: { page: SharedBacklog; w: SprintPageWords }) {
  const { c, locale, m, layout, float } = useLook();
  const router = useRouter();
  const params = useLocalSearchParams<{ item?: string }>();
  const projectId = useSession().project!.id;
  const instant = useInstant();
  const say = useSaid();
  const exports = useExport();
  const { items, releases, requests, can, productOwner, sentence } = page;
  const { shared: b, groups: named, row, menu } = w.backlog;
  const party = { party: w.own(page.party) };
  const [asking, setAsking] = useState(false);
  const [turned, setTurned] = useState<Partial<Record<Id, boolean>>>({});
  const list = useRef<ComponentRef<typeof View>>(null);
  const itemOpen = items.find((i) => i.id === params.item) ?? null;
  const [said, hush] = useHeard(!itemOpen && !asking);
  const phone = layout === 'phone';
  const openItem = (id: string | null) => router.setParams({ item: id ?? undefined });

  const open = useMemo(() => items.filter((i) => i.status !== 'done'), [items]);
  const waiting = can.accept ? items.filter(waitsForAnswer) : [];
  const done = items.filter((i) => i.status === 'done' && !waiting.includes(i));
  const place = (id: string, to: number) => {
    const item = open.find((i) => i.id === id);
    if (!item) return;
    const { undo } = instant(placeOfShared, { projectId, taskId: id, to }, page.readAt);
    say.success(w.named(row.moved, item.name), { label: w.schedule.undo, run: undo });
  };
  const move = (id: string, how: BacklogMove) => {
    const at = open.findIndex((i) => i.id === id);
    if (movesAt(at, open.length).includes(how)) place(id, how === 'up' ? at - 1 : how === 'down' ? at + 1 : how === 'top' ? 0 : open.length - 1);
  };
  useCardDrag<Id>(list, () => undefined, can.order ? { line: c.ink, put: place } : undefined);
  useLineKeys(list, { onMove: can.order ? move : undefined });

  const sized = productOwner && page.estimates === 'points';
  const line = (group: Id) => (item: SharedItem, index: number) => {
    const moves = group === 'open' && can.order ? movesAt(index, open.length) : [];
    const label = w.named(row.more, item.name);
    return (
      <ItemLine
        key={item.id}
        item={{ ...item, carriedFrom: null, addedOn: null }}
        w={w}
        sized={sized}
        chosen={group === 'done'}
        pulled={moves.length > 0}
        note={[item.release ? releaseLabel(locale, item.release) : null, item.sprint && item.status !== 'done' ? w.sprint(item.sprint) : null].filter(Boolean).join(' · ') || null}
        small={item.answer && !(item.answer.outcome === 'returned' && item.status === 'done') ? [answered(w, item.answer)] : []}
        onOpen={() => openItem(item.id)}
        end={
          moves.length ? (
            <View {...mark({ more: '', part: 'more' })} style={{ marginEnd: -2 }}>
              <Menu label={label} groups={[moves.map((how) => ({ words: row[how], onPress: () => move(item.id, how) }))]} button={(way) => <Tool icon={DotsThreeIcon} label={label} {...way} />} />
            </View>
          ) : null
        }
      />
    );
  };
  const group = (id: Id, name: string, of: readonly SharedItem[], under?: ReactNode) => {
    const folded = turned[id] ?? id === 'done';
    return (
      <View role="group" aria-label={name} {...(id === 'open' && can.order ? mark({ column: id }) : null)} style={{ marginBottom: folded ? 0 : 18 }}>
        <GroupHead id={id} name={name} note={w.size('items', of.length)} folded={folded} onFold={() => setTurned({ ...turned, [id]: !folded })} />
        {folded ? null : (
          <>
            {under}
            <Some of={of} w={w}>
              {line(id)}
            </Some>
          </>
        )}
      </View>
    );
  };
  const ask = can.ask ? (
    <Go wide={phone} landing="ask" onPress={() => setAsking(true)}>
      {b.ask}
    </Go>
  ) : null;
  return (
    <Workbench
      name={w.backlog.title}
      count={w.fill(b.line, party)}
      end={
        <>
          {items.length ? <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={[[{ words: menu.export, icon: DownloadSimpleIcon, onPress: exports }]]} /> : null}
          {ask && !phone ? <View style={{ marginStart: 10 }}>{ask}</View> : null}
        </>
      }
      foot={said ? <SaidBar said={said} w={w.schedule} onGone={hush} onBack={() => undefined} /> : ask && phone ? <FootBar acts={ask}>{null}</FootBar> : undefined}
      flow
    >
      <RowStyle hover={c.hover} />
      <CardStyle lifted={float} over="transparent" quiet={false} />
      <View style={{ gap: 26, paddingTop: 8 }}>
        <View testID="backlog-sentence" style={{ gap: 4, maxWidth: 760 }}>
          <Words as="title" heading={2}>
            {items.length ? backlogSentenceText(locale, sentence, false) : w.fill(b.none.title, party)}
          </Words>
          {items.length ? null : <Words tone="mute">{b.none.words}</Words>}
        </View>
        {releases.length ? (
          <View role="list" aria-label={m.agile.backlogViews.releases}>
            {releases.map((r) => (
              <Release key={r.id} release={r} items={items.filter((i) => i.release?.number === r.number)} w={w} />
            ))}
          </View>
        ) : null}
        {items.length ? (
          <View ref={list}>
            {waiting.length ? group('waiting', w.waiting.panel, waiting) : null}
            {open.length
              ? group(
                  'open',
                  named.all,
                  open,
                  can.order && open.length > 1 ? (
                    <Words as="note" tone="mute" style={{ paddingVertical: 10 }}>
                      {b.order}
                    </Words>
                  ) : null,
                )
              : null}
            {done.length ? group('done', named.done, done) : null}
          </View>
        ) : null}
        {requests.length ? (
          <View>
            <Words weight="600" heading={2} balance={false} style={{ marginBottom: 6 }}>
              {b.requests}
            </Words>
            <View role="list" aria-label={b.requests}>
              {requests.map((r) => (
                <View key={r.id} role="listitem" style={{ borderTopWidth: 1, borderColor: c.hair, paddingVertical: 12, gap: 2 }}>
                  <Words record="whole">{r.request}</Words>
                  <Facts
                    of={[
                      <Words key="state" as="note" weight="600">
                        {b.states[r.state]}
                      </Words>,
                      w.fill(b.asked, { date: w.day(r.received_on) }),
                    ]}
                  />
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
      {asking ? <AskPanel w={w} onClose={() => setAsking(false)} /> : null}
      {itemOpen ? <ItemSheet page={page} item={itemOpen} w={w} onClose={() => openItem(null)} /> : null}
    </Workbench>
  );
}

/** A release that holds something of theirs: how much of it is done, the day it is due to them and the day it is planned for. */
function Release({ release, items, w }: { release: SharedBacklog['releases'][number]; items: readonly SharedItem[]; w: SprintPageWords }) {
  const { c, locale, layout, scale } = useLook();
  const { due, plannedOn, deliveredOn, unit, done, scope } = release;
  const { release: b, releases } = w.backlog;
  const wide = layout !== 'phone' && scale < 1.5;
  const strip = <StripOf items={items} unit={unit} most={520} />;
  return (
    <View role="listitem" style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: c.hair, gap: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: wide ? 'nowrap' : 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 18, rowGap: 6 }}>
        <Words weight="600" record={!!release.name} style={wide ? { width: 150 } : { flexShrink: 1 }}>
          {releaseLabel(locale, release)}
        </Words>
        {wide ? <View style={{ flex: 1, minWidth: 0 }}>{strip}</View> : null}
        <Words as="note" weight="600" piece>
          {w.doneOf(w.tally, unit, done, scope)}
        </Words>
      </View>
      {wide ? null : strip}
      <Facts of={[deliveredOn ? w.fill(releases.delivered, { date: w.day(deliveredOn) }) : null, due ? w.fill(b.due, { date: w.day(due) }) : null, plannedOn && !deliveredOn ? w.fill(releases.planned, { date: w.day(plannedOn) }) : null]} />
    </View>
  );
}

function AskPanel({ w, onClose }: { w: SprintPageWords; onClose: () => void }) {
  const { locale } = useLook();
  const client = useTRPCClient();
  const { project } = useSession();
  const save = useSave();
  const [text, setText] = useState('');
  const { shared: b } = w.backlog;
  return (
    <Panel
      open
      onClose={onClose}
      title={b.ask}
      sub={
        <Words as="note" tone="mute">
          {b.goes}
        </Words>
      }
      fills
      foot={
        <Go wide waiting={save.busy} notYet={text.trim() ? null : b.what} onPress={() => save.run(() => client.backlog.ask.mutate({ projectId: project!.id, text: text.trim(), language: locale }), b.sent, onClose)}>
          {b.send}
        </Go>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={b.what} kind="lines" value={text} onChange={(v) => setText(v.slice(0, 4000))} focused />
        {save.why ? <NotSaved why={save.why} /> : null}
      </View>
    </Panel>
  );
}

/** One item as it is shared: what it has to do, when it is worked on, who does it, and the product owner's answer. */
function ItemSheet({ page, item, w, onClose }: { page: SharedBacklog; item: SharedItem; w: SprintPageWords; onClose: () => void }) {
  const { locale, m } = useLook();
  const projectId = useSession().project!.id;
  const { sprint } = item;
  const waits = waitsForAnswer(item);
  const answer = waits || item.answer ? (
    <Section title={w.item.answer}>
      <Words tone={item.answer ? 'ink' : 'mute'}>{item.answer ? answered(w, item.answer) : w.item.noAnswer}</Words>
      {waits && page.can.accept ? <AnswerActs page={{ w, projectId }} item={{ id: item.id, name: item.name, can: 'answer' }} /> : null}
    </Section>
  ) : null;
  return (
    <Panel
      open
      onClose={onClose}
      title={item.name}
      named
      sub={
        <Words as="note" tone="mute">
          {[w.kinds[item.kind], m.task.statuses[item.status], item.release ? releaseLabel(locale, item.release) : null].filter(Boolean).join(' · ')}
        </Words>
      }
    >
      <View style={{ gap: 26 }}>
        {answer}
        <Section title={w.item.criteria}>{item.criteria.length ? <Lines of={item.criteria} label={w.item.criteria} /> : <Words tone="mute">{w.item.noCriteria}</Words>}</Section>
        {sprint ? (
          <Section title={w.sprint(sprint)}>
            <Words>{w.span(sprint.startsOn, sprint.endsOn)}</Words>
            {sprint.goal ? <Words tone="mute">{w.own(sprint.goal)}</Words> : null}
          </Section>
        ) : null}
        <Section title={w.item.who}>
          <Words tone={item.owners.length ? 'ink' : 'mute'}>{item.owners.length ? w.names(item.owners) : w.board.nobody}</Words>
        </Section>
        {page.productOwner && item.estimate !== null ? (
          <Section title={w.item.estimate}>
            <Words>{w.fill(w.item.estimated, { points: w.size('points', item.estimate) })}</Words>
          </Section>
        ) : null}
        {page.definitionOfDone.length ? (
          <Section title={w.item.means}>
            <Lines of={page.definitionOfDone} label={w.item.means} />
          </Section>
        ) : null}
        {answer ? null : (
          <Section title={w.item.answer}>
            <Words tone="mute">{w.item.answerWaits}</Words>
          </Section>
        )}
      </View>
    </Panel>
  );
}
