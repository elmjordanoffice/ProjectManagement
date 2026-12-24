import { useState } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import type { LinkKind } from '@almodeer/i18n';
import { Stone } from '../drawings/marks';
import { Act, Acts, Answers, Choices, Either, Field, Go, Menu, Row, Rows } from '../kit/parts';
import { Round } from '../kit/parts/Choosing';
import { land } from '../kit/parts/landing';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { useToldChange } from '../drawings/told';
import { usePlanActions } from '../plan/actions';
import type { PlanLink } from '../plan/data';
import { parseLag } from '../plan/format';
import { DotsThreeIcon, PencilSimpleIcon, TrashIcon } from '../ui/icons';
import { tasksFound } from './find';
import { RootRows, useRoots } from './Lead';
import { Block, Fold, Heading, Said } from './parts';
import { useSpots } from './spots';
import { useTaskPage } from './useTask';

const KINDS = ['FS', 'SS', 'FF', 'SF'] as const;

/** What it starts after and what follows it. */
export function OrderFold({ first = false }: { first?: boolean }) {
  const { w, task, snapshot, canEdit, go, c, data, lead } = useTaskPage();
  const roots = useRoots();
  const before = snapshot.links.filter((l) => l.successorId === task.id);
  const after = snapshot.links.filter((l) => l.predecessorId === task.id);
  if (task.summary) return null;
  const o = w.order;
  // Where the panel begins with something else, the late work further back in the chain is said here.
  const further = lead === 'question' || lead === 'lands' ? roots.filter((r) => !before.some((l) => l.predecessorId === r.id)) : [];
  // Where nothing follows it and no party is owed it, the project manager is who waits for it.
  const waits = !after.length && c && !c.kept ? c.waiting.map((id) => data?.people.find((p) => p.id === id)?.name).filter((n): n is string => !!n) : [];
  return (
    <Fold id="order" title={o.title} note={w.between(before.length, after.length)} first={first}>
      <Linked title={o.startsAfter} links={before} other={(l) => l.predecessorId} />
      {further.length ? (
        <View style={{ marginBottom: 14 }}>
          <RootRows of={further} />
        </View>
      ) : null}
      <Linked title={o.follow} links={after} other={(l) => l.successorId} />
      {waits.length ? (
        <Words as="note" tone="mute" style={{ marginBottom: 8 }}>
          {w.fill(w.waits.outside, { names: w.names(waits) })}
        </Words>
      ) : null}
      <Said at="order" />
      {canEdit ? (
        <Acts>
          <Act small onPress={() => go({ at: 'addLink' })} landing="addLink">
            {o.add}
          </Act>
        </Acts>
      ) : !before.length && !after.length ? (
        <Words tone="mute">{o.none}</Words>
      ) : null}
    </Fold>
  );
}

function Linked({ title, links, other }: { title: string; links: readonly PlanLink[]; other: (l: PlanLink) => string }) {
  const { w, byId, canEdit, see, go, change, stoneFor } = useTaskPage();
  const actions = usePlanActions();
  if (!links.length) return null;
  return (
    <View style={{ marginBottom: 14 }}>
      <Heading>{title}</Heading>
      <Rows label={title}>
        {links.map((link) => {
          const task = byId.get(other(link));
          if (!task) return null;
          const ways = w.named(w.order.ways, task.name);
          return (
            <Row
              key={link.id}
              mark={<Stone state={stoneFor(task.id)} />}
              name={task.name}
              plain
              note={w.tie(link.type, link.lag, link.lagUnit) || undefined}
              open={{ onPress: () => see(task.id) }}
              end={
                canEdit ? (
                  // Above the row, which is pressed as a whole.
                  <View style={{ zIndex: 2, marginVertical: -10, marginEnd: -10 }}>
                    <Menu
                      label={ways}
                      button={(way) => <Round icon={DotsThreeIcon} label={ways} onPress={way.onPress} size={18} />}
                      groups={[
                        [{ words: w.order.change, icon: PencilSimpleIcon, onPress: () => go({ at: 'link', id: link.id }) }],
                        [{ words: w.order.removeLink, icon: TrashIcon, onPress: () => void change('order', () => actions.removeLink(link)).then((gone) => gone && land('order')) }],
                      ]}
                    />
                  </View>
                ) : undefined
              }
            />
          );
        })}
      </Rows>
    </View>
  );
}

/** Back to the task, where what the change did stands beside its links. */
const backToOrder = (go: (step: { at: 'task' }) => void) => {
  go({ at: 'task' });
  land('order');
};

/** The link being changed, as the panel shows it: how the two are tied and how far apart. Null while none is. */
export function useLinkForm(id: string | null) {
  const { m } = useLook();
  const { w, snapshot, byId, task, go, change, say } = useTaskPage();
  const actions = usePlanActions();
  const { spot, goTo } = useSpots();
  const link = snapshot.links.find((l) => l.id === id);
  const [began, setBegan] = useState(link);
  const [kind, setKind] = useState<LinkKind>(link?.type ?? 'FS');
  const [gap, setGap] = useState('0');
  const [unit, setUnit] = useState<'d' | '%'>('d');
  const [busy, setBusy] = useState(false);
  if (began?.id !== link?.id) {
    setBegan(link);
    setKind(link?.type ?? 'FS');
    setGap(String(link?.lag ?? 0));
    setUnit(link?.lagUnit ?? 'd');
  }
  if (!link || !began) return null;
  const o = w.order;
  const seen = () => backToOrder(go);
  const other = byId.get(link.predecessorId === task.id ? link.successorId : link.predecessorId)?.name ?? '';
  const lag = parseLag(gap);
  const save = async () => {
    if (lag === null) return;
    setBusy(true);
    const kept = await change('order', () => actions.updateLink(began, { type: kind, lag, lagUnit: unit }));
    setBusy(false);
    if (!kept) return;
    say('order', { tone: 'success', words: w.dates.saved, undo: kept.undo });
    seen();
  };
  return {
    title: w.named(o.ways, other),
    foot: (
      <View style={{ gap: 8 }}>
        <Said at="order" />
        <Go wide onPress={() => void save()} waiting={busy} notYet={lag === null ? (unit === '%' ? o.badShare : o.badGap) : null} missing={() => goTo('gap')}>
          {o.save}
        </Go>
      </View>
    ),
    body: (
      <>
        <Heading>{o.kind}</Heading>
        <View style={{ marginTop: 10 }}>
          <Choices label={o.kind} chosen={kind} onChoose={setKind} choices={KINDS.map((k) => ({ id: k, words: m.plan.linkTypes[k], note: m.plan.linkTypeHints[k] }))} />
        </View>
        <Block>
          <View ref={spot('gap')}>
            <Field label={o.gap} help={o.gapHelp} value={gap} onChange={setGap} error={lag === null ? (unit === '%' ? o.badShare : o.badGap) : null} />
          </View>
          <View style={{ marginTop: 12, alignItems: 'flex-start' }}>
            <Either label={o.gap} ways={(['d', '%'] as const).map((u) => ({ id: u, words: u === 'd' ? m.plan.lagDays : m.plan.lagPercent }))} chosen={unit} onChoose={setUnit} />
          </View>
        </Block>
      </>
    ),
  };
}

/** A new link: which way it goes, and a task found by its name or its row. */
export function AddLink() {
  const { c } = useLook();
  const { w, snapshot, task, go, change, stoneFor } = useTaskPage();
  const actions = usePlanActions();
  const [way, setWay] = useState<'before' | 'after'>('before');
  const [query, setQuery] = useState('');
  const o = w.order;
  const seen = () => backToOrder(go);
  const taken = new Set([task.id, ...snapshot.links.flatMap((l) => (way === 'before' ? (l.successorId === task.id ? [l.predecessorId] : []) : l.predecessorId === task.id ? [l.successorId] : []))]);
  const { found, first } = tasksFound(snapshot.tasks.filter((t) => !t.summary && !taken.has(t.id)), query);
  const none = found.length ? null : w.fill(o.unfound, { query: query.trim() });
  useToldChange(none ?? (first ? w.named(o.enterSaid, first.name, { row: w.number(first.row) }) : ''));
  const add = async (id: string) => {
    const made = await change('order', () => actions.addLink(way === 'before' ? { predecessorId: id, successorId: task.id } : { predecessorId: task.id, successorId: id }));
    if (made) seen();
  };
  return (
    <>
      <Answers label={o.which} answers={[{ id: 'before', words: o.addBefore }, { id: 'after', words: o.addAfter }]} chosen={way} onAnswer={setWay} />
      <Block gap={18}>
        <Field label={o.find} placeholder={o.find} unlabelled kind="search" value={query} onChange={setQuery} onSubmit={() => first && void add(first.id)} />
      </Block>
      <Said at="order" />
      <View role="list" aria-label={o.find} style={{ marginTop: 8 }}>
        {found.map((t, i) => (
          <View key={t.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
            <Target to={{ onPress: () => void add(t.id) }} style={({ hovered }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: corners.field, backgroundColor: hovered || t === first ? c.hover : undefined })}>
              <Stone state={stoneFor(t.id)} />
              <Words tight record style={{ flex: 1 }}>
                {t.name}
              </Words>
              {t === first ? (
                <Words as="note" weight="600" piece>
                  {o.enter}
                </Words>
              ) : null}
              <Words as="note" tone="mute" figures>
                {w.number(t.row)}
              </Words>
            </Target>
          </View>
        ))}
        {none ? <Words tone="mute">{none}</Words> : null}
      </View>
    </>
  );
}
