import type { ReactNode } from 'react';
import { View } from 'react-native';
import { aroundClause, deliverableStands, feeShare, formatNumber, interpolate, isolateName, scopePageWords, slipDay, slipDue, slipLateness } from '@almodeer/i18n';
import { Stones } from '../../drawings';
import { Act, Facts, useLook, usePage, Words } from '../../kit';
import { heardAs } from '../../kit/Heard';
import { Clause } from '../clauses';
import type { ScopeDeliverable, ScopeSeen } from './contract';
import { Opens } from './Opens';

export interface BoardDoes {
  onOpen: (deliverable: ScopeDeliverable) => void;
  onWrite: (deliverable: ScopeDeliverable) => void;
  onLink: (deliverable: ScopeDeliverable) => void;
  onWork: (id: string) => void;
}

const WIDE = 860;
const TWO = 560;
const FEE = 112;

/** What we deliver, each with how it will be accepted, the milestone it hangs on and the share of the fee due with it. */
export function Board({ seen, ...does }: { seen: ScopeSeen } & BoardDoes) {
  const { c, locale, scale } = useLook();
  const { width } = usePage();
  const w = scopePageWords(locale).board;
  const { deliverables } = seen;
  const room = width / scale;
  const [wide, two] = [room >= WIDE, room >= TWO];
  const fees = deliverables.some(({ fee }) => fee !== null);
  const works = deliverables.flatMap(({ work }) => work ?? []);
  const linked = works.some((work) => work.linked);
  const suggested = works.some((work) => !work.linked);
  const by = suggested && !linked ? w.suggested : w.either;
  const last = Math.min(FEE * scale, 170);
  const cells = (name: ReactNode, how: ReactNode, work: ReactNode, fee: ReactNode) =>
    wide ? (
      <>
        <Cell grow={5}>{name}</Cell>
        <Cell grow={3.4}>{how}</Cell>
        <Cell grow={4.6}>{work}</Cell>
        {fees ? <View style={{ width: last }}>{fee}</View> : null}
      </>
    ) : (
      <>
        <Cell grow={1}>
          {name}
          {how}
        </Cell>
        <Cell grow={1}>{work}</Cell>
        {fees ? <View style={{ width: Math.min(96 * scale, 150) }}>{fee}</View> : null}
      </>
    );
  const head = (words: string) => (
    <Words as="small" tone="mute">
      {words}
    </Words>
  );
  const across = { flexDirection: 'row', alignItems: 'baseline', columnGap: wide ? 32 : 24 } as const;
  return (
    <View>
      {two ? <View style={[across, { paddingBottom: 10, borderBottomWidth: 1, borderColor: c.planned }]}>{cells(null, wide ? head(w.how) : null, head(by), head(w.fee))}</View> : null}
      <View role="list" aria-label={w.label}>
        {deliverables.map((one, i) => {
          const name = <Name one={one} share={!two} onOpen={() => does.onOpen(one)} />;
          const how = <How one={one} today={seen.today} readOnly={seen.readOnly} onWrite={() => does.onWrite(one)} />;
          const work = <Work one={one} by={by} mixed={linked && suggested} label={!two} today={seen.today} readOnly={seen.readOnly} onWork={does.onWork} onLink={() => does.onLink(one)} />;
          return (
            // The tile has the room over the first row, where no heading stands, and under the last.
            <View key={one.id} role="listitem" style={[two ? across : { gap: 4 }, { paddingTop: two ? 15 : i ? 16 : 0, paddingBottom: i === deliverables.length - 1 ? 0 : two ? 15 : 16, borderTopWidth: i ? 1 : 0, borderColor: c.hair }]}>
              {two ? cells(name, how, work, <Fee of={one.fee} />) : [<View key="name">{name}</View>, <View key="how">{how}</View>, <View key="work">{work}</View>]}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const Cell = ({ grow, children }: { grow: number; children: ReactNode }) => <View style={{ flexGrow: grow, flexShrink: 1, flexBasis: 0, minWidth: 0, gap: 6 }}>{children}</View>;

function Name({ one: { name, at, fee }, share, onOpen }: { one: ScopeDeliverable; share: boolean; onOpen: () => void }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).board;
  const says = share && fee ? interpolate(w.share, { percent: feeShare(locale, fee) }) : null;
  return (
    <View>
      <Opens to={{ onPress: onOpen }} name={name} />
      {at || says ? <Facts of={[at ? <Clause key="clause" at={at} first /> : null, says]} /> : null}
    </View>
  );
}

const begun = ({ steps, needs }: ScopeDeliverable) => needs.some((step) => steps.done[step]);

/** What stands between a deliverable and its acceptance. The four stones are drawn once one of the steps has begun; before that a row says what would begin it. */
function How({ one, today, readOnly, onWrite }: { one: ScopeDeliverable; today: string; readOnly: boolean; onWrite: () => void }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).state;
  const { steps, test, excused, name } = one;
  const lacks = !steps.done.criteria && !excused;
  return (
    <>
      {lacks && !begun(one) && (test || !readOnly) ? null : <Stands one={one} today={today} />}
      {lacks && test ? (
        <GivesTest says={w.gives} at={test} />
      ) : lacks && !readOnly ? (
        <Act small onPress={onWrite} said={interpolate(w.writeSaid, { name: isolateName(locale, name) })}>
          {w.write}
        </Act>
      ) : null}
    </>
  );
}

function GivesTest({ says, at }: { says: string; at: NonNullable<ScopeDeliverable['test']> }) {
  const [before, after] = aroundClause(says);
  return (
    <Words as="note">
      {before}
      <Clause at={at} first />
      {after}
    </Words>
  );
}

/** Where a deliverable stands, to read: its steps once one has begun, or that it has no criteria. */
export function Stands({ one, today }: { one: ScopeDeliverable; today: string }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).state;
  if (begun(one)) return <Standing one={one} today={today} />;
  return (
    <Words as="note" tone="mute">
      {one.excused ? w.excused : w.none}
    </Words>
  );
}

/** Its steps as stones, and where they stand in words. */
function Standing({ one, today }: { one: ScopeDeliverable; today: string }) {
  const { locale, scale } = useLook();
  const { steps, needs, test, openWhenAccepted, openFine, returned } = one;
  const { done, deliverable, checks, passed } = steps;
  const w = scopePageWords(locale).state;
  const failed = checks.filter(({ status }) => status === 'failed').length;
  const of = needs.map((step) => (done[step] ? 'done' : (step === 'checks' && failed) || (step === 'delivered' && returned) ? 'risk' : 'open'));
  const stands = deliverableStands(
    { locale, today },
    {
      checks: checks.length,
      passed,
      failed,
      settled: done.checks,
      deliveredOn: deliverable.deliveredOn,
      reviewEnds: deliverable.reviewEnds,
      acceptedOn: deliverable.acceptedOn,
      bySilence: deliverable.bySilence,
      returned,
      openWhenAccepted: openFine ? 0 : openWhenAccepted,
    },
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 * Math.min(scale, 1.4), rowGap: 4 }}>
      <Stones of={of} said={interpolate(w.steps, { done: formatNumber(locale, needs.filter((step) => done[step]).length), all: formatNumber(locale, needs.length) })} />
      {test && done.criteria ? (
        <GivesTest says={w.sets} at={test} />
      ) : (
        <Words as="note" style={{ flexShrink: 1 }}>
          {stands}
        </Words>
      )}
    </View>
  );
}

function Work({ one: { name, due, steps, work }, by, mixed, label, today, readOnly, onWork, onLink }: { one: ScopeDeliverable; by: string; mixed: boolean; label: boolean; today: string; readOnly: boolean; onWork: (id: string) => void; onLink: () => void }) {
  const { locale } = useLook();
  const { board: w, one: said, state } = scopePageWords(locale);
  if (!work)
    return (
      <>
        {due ? (
          <Words as="note" tone="mute">
            {interpolate(said.due, { day: slipDay({ locale, today }, due, true) })}
          </Words>
        ) : null}
        {readOnly ? null : (
          <Act small onPress={onLink} said={interpolate(w.linkSaid, { name: isolateName(locale, name) })}>
            {w.link}
          </Act>
        )}
      </>
    );
  const says = work.linked ? w.either : w.suggested;
  // Linked, how it will be accepted says already that it was delivered, and by when its answer is due.
  const handed = steps.deliverable.deliveredOn ? null : work.delivered;
  return (
    <View>
      {label ? (
        <Words as="note" tone="mute" hidden>
          {mixed ? says : by}
        </Words>
      ) : null}
      <Opens small to={{ onPress: () => onWork(work.id) }} name={work.name} said={`${says}: ${isolateName(locale, work.name)}`} />
      <Facts of={[mixed && !label && !work.linked ? w.suggestedDay : null, work.on ? slipDue({ locale, today }, { on: work.on, or: work.or, off: work.off }, true) : null, work.late ? <Late key="late" days={work.late} /> : null, handed ? interpolate(state.delivered, { day: slipDay({ locale, today }, handed.on, true) }) : null]} />
    </View>
  );
}

function Late({ days }: { days: number }) {
  const { locale } = useLook();
  return (
    <Words weight="600" tone="lateInk" piece>
      {slipLateness(locale, days)}
    </Words>
  );
}

function Fee({ of }: { of: number | null }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).board;
  if (of === null) return null;
  // The heading over the column says what it is a share of to the eye alone.
  const heard = heardAs(interpolate(w.share, { percent: feeShare(locale, of) }));
  return (
    <View accessible aria-label={heard.label}>
      {heard.words}
      <Words weight={of ? '500' : undefined} tone={of ? 'ink' : 'mute'} figures={!!of} hidden={heard.hidden}>
        {of ? feeShare(locale, of) : w.none}
      </Words>
    </View>
  );
}
