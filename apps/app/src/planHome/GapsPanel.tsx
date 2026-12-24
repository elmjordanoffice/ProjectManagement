/**
 * The gaps in what the plan rests on, for the managers (docs/spaces-and-registers.md section 7): the same finding of several
 * records as one line, a date that has passed first, each with the way to where it is put right. All but a passed date can be
 * said not to be needed, with a reason; one that comes back because the facts changed shows the reason it had. What was said
 * to be not needed is listed under them, and either manager can look at it again.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { aboutPassedDate, groupGaps, type GapGroup } from '@almodeer/domain';
import { formatDate, formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { Act, Acts, Field, Go, Loading, NotLoaded, NotSaved, Panel, Rows, Unfolds, useLook, useTell, Words } from '../kit';
import { useDismissGaps, useGaps, useReopenGap, type DismissedGap, type GapList, type OpenGap } from '../registers/data';
import { gapLine, gapsHeading, groupLine, showLine, type Money } from '../registers/gapWords';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import { Ticks } from '../registers/scope/Ticks';
import { useSession } from '../state/session';

type NeedsReason = Exclude<OpenGap['check'], 'risk_review_due' | 'issue_review_due' | 'dependency_overdue'>;
/** The longest reason a manager can give. */
const LONGEST = 500;

const fixHref = (gap: OpenGap) => (gap.target.kind === 'entry' ? registerHref(ENTRY_PLACE[gap.target.entryKind], gap.target.id) : registerHref(gap.register));

export function GapsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { locale, m } = useLook();
  const list = useGaps();
  const groups = inOrder(list.data);
  return (
    <Panel open={open} onClose={onClose} title={m.gapChecks.title} sub={groups.length ? gapsHeading(m, locale, groups) : undefined}>
      {list.data ? <Gaps list={list.data} groups={groups} /> : list.isError ? <NotLoaded error={list.error} onRetry={() => void list.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 4 }]} />}
    </Panel>
  );
}

/** The same finding of several records as one, and a date that has passed first. */
const inOrder = (list: GapList | undefined): GapGroup<OpenGap>[] => (list ? groupGaps([...list.open.filter(aboutPassedDate), ...list.open.filter((gap) => !aboutPassedDate(gap))]) : []);

function Gaps({ list, groups }: { list: GapList; groups: readonly GapGroup<OpenGap>[] }) {
  const { locale, m } = useLook();
  const g = m.gapChecks;
  const money = { currency: list.currency, minorDigits: list.minorDigits };
  const [earlier, setEarlier] = useState(false);
  return (
    <View testID="plan-gaps">
      {groups.length ? (
        <Rows label={g.title}>
          {groups.map((group) => (
            <Group key={group.key} group={group} money={money} />
          ))}
        </Rows>
      ) : (
        <Words tone="mute">{g.none}</Words>
      )}
      {list.dismissed.length ? (
        <View style={{ marginTop: 28, alignItems: 'flex-start' }}>
          <Act opens={{ id: 'gaps-dismissed', open: earlier }} onPress={() => setEarlier((was) => !was)}>
            {`${g.dismissedTitle} · ${formatNumber(locale, list.dismissed.length)}`}
          </Act>
          <Unfolds id="gaps-dismissed" open={earlier} style={{ alignSelf: 'stretch' }}>
            <Rows label={g.dismissedTitle}>
              {list.dismissed.map((gap) => (
                <Dismissed key={`${gap.check}-${gap.key}`} gap={gap} money={money} />
              ))}
            </Rows>
          </Unfolds>
        </View>
      ) : null}
    </View>
  );
}

const ROW = { paddingVertical: 14, alignItems: 'flex-start', gap: 2 } as const;

function Group({ group, money }: { group: GapGroup<OpenGap>; money: Money }) {
  const { locale, m } = useLook();
  const g = m.gapChecks;
  const { project } = useSession();
  const tell = useTell();
  const [asking, setAsking] = useState(false);
  const [shown, setShown] = useState(false);
  const [why, setWhy] = useState('');
  const [missing, setMissing] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const dismiss = useDismissGaps(
    (n) => {
      setAsking(false);
      tell(pluralise(locale, g.dismissed, n));
    },
    () => setFailed(true),
  );
  const { items } = group;
  const one = items.length === 1 ? items[0]! : null;
  const line = groupLine(m, locale, group, money);
  const may = items.filter((gap) => gap.dismissible);
  const earlier = (gap: OpenGap) =>
    gap.earlier ? (
      <Words as="note" tone="mute" record="whole">
        {interpolate(g.earlier, { name: gap.earlier.by, date: formatDate(locale, gap.earlier.on), reason: gap.earlier.reason })}
      </Words>
    ) : null;
  const ask = () => {
    setChosen(may.map(({ key }) => key));
    setWhy('');
    setMissing(false);
    setAsking(true);
  };
  const keep = () => {
    const reason = why.trim().slice(0, LONGEST);
    if (!reason) return setMissing(true);
    const left = may.filter(({ key }) => chosen.includes(key));
    if (!project || !left.length || dismiss.isPending) return;
    setFailed(false);
    dismiss.mutate({ projectId: project.id, reason, items: left.map(({ check, key }) => ({ check: check as NeedsReason, key })) });
  };
  const id = `gap-${group.key}`;
  return (
    <View style={ROW}>
      <Words weight="500">{line}</Words>
      {one ? earlier(one) : null}
      {may.length ? null : (
        <Words as="note" tone="mute">
          {g.pastDate}
        </Words>
      )}
      <Acts>
        <Act small href={one ? fixHref(one) : registerHref(group.register)} said={interpolate(g.fixFor, { line })}>
          {g.fix}
        </Act>
        {may.length ? (
          <Act small opens={{ id: `${id}-why`, open: asking }} said={interpolate(one ? g.dismissFor : g.dismissAllFor, { line })} onPress={() => (asking ? setAsking(false) : ask())}>
            {one ? g.dismiss : g.dismissAll}
          </Act>
        ) : null}
        {one ? null : (
          <Act small opens={{ id: `${id}-each`, open: shown }} onPress={() => setShown((was) => !was)}>
            {shown ? g.hideEntries : showLine(m, locale, group)}
          </Act>
        )}
      </Acts>
      <Unfolds id={`${id}-each`} open={shown && !one} style={{ alignSelf: 'stretch' }}>
        {items.map((gap) => (
          <View key={gap.key} style={{ alignItems: 'flex-start', paddingTop: 6 }}>
            <Act small href={fixHref(gap)} said={interpolate(g.fixFor, { line: gapLine(m, locale, gap, money) })}>
              {gapLine(m, locale, gap, money)}
            </Act>
            {earlier(gap)}
          </View>
        ))}
      </Unfolds>
      <Unfolds id={`${id}-why`} open={asking} style={{ alignSelf: 'stretch', gap: 12, paddingTop: 10 }}>
        <Words tone="mute">{one ? g.dismissBody : g.dismissAllBody}</Words>
        {one ? null : <Ticks label={line} of={may.map((gap) => ({ id: gap.key, words: gapLine(m, locale, gap, money) }))} chosen={chosen} onChange={setChosen} />}
        <Field focused label={g.reason} value={why} onChange={(to) => (setWhy(to), setMissing(false))} onSubmit={keep} error={missing ? g.reasonRequired : null} />
        <Go wide onPress={keep} waiting={dismiss.isPending} notYet={chosen.length ? null : g.chooseOne}>
          {one ? g.dismiss : g.dismissAll}
        </Go>
      </Unfolds>
      {failed ? <NotSaved /> : null}
    </View>
  );
}

function Dismissed({ gap, money }: { gap: DismissedGap; money: Money }) {
  const { locale, m } = useLook();
  const g = m.gapChecks;
  const { project } = useSession();
  const tell = useTell();
  const [failed, setFailed] = useState(false);
  const reopen = useReopenGap(
    () => tell(g.reopened),
    () => setFailed(true),
  );
  const line = gapLine(m, locale, gap, money);
  return (
    <View style={ROW}>
      <Words>{line}</Words>
      <Words as="note" tone="mute" record="whole">
        {interpolate(g.dismissedBy, { name: gap.answer.by, date: formatDate(locale, gap.answer.on), reason: gap.answer.reason })}
      </Words>
      <Act
        small
        said={interpolate(g.reopenFor, { line })}
        onPress={() => project && !reopen.isPending && (setFailed(false), reopen.mutate({ projectId: project.id, check: gap.check as Parameters<typeof reopen.mutate>[0]['check'], key: gap.key }))}
      >
        {g.reopen}
      </Act>
      {failed ? <NotSaved /> : null}
    </View>
  );
}
