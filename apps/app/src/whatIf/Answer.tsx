import { useState } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { calendarDaysBetween, fromOwnDay, whyStays, type ChangeDates, type TwoDates, type WhatIfBase, type WhatIfMilestone, type WhatIfPlan } from '@almodeer/domain';
import { dayNumber, isoOfDay, landingAxis, layLanding } from '@almodeer/charts';
import { chancesSaid, formatNumber, sentenceBits, unlinkedDates, unlinkedItsWords, unlinkedLine, type WhatIfPageWords } from '@almodeer/i18n';
import { styleOf } from '@almodeer/tokens';
import { Shapes } from '../drawings/Shapes';
import { monthOf } from '../drawings/chain/shared';
import { useToldChange } from '../drawings/told';
import { useLook } from '../kit/look';
import { Either, Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { usePlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { useWaits } from '../plan/waits';
import { WaitsAct } from '../plan/WaitsAct';
import { Chances as ChancesOf } from '../status/Chances';
import { useFaces } from '../schedule/type';
import { Target } from '../kit/Target';
import { Measured } from '../ui/Measured';
import type { WhatIf } from './useWhatIf';

const NAMES = 320;
const ROW = 51;

/** The end date the change gives, which answers what it asks: how it stands to the contract's, what it was, and why it stays where it does. Beside it, which of the two forecasts it and every date under it are. */
export function Headline({ page }: { page: WhatIf }) {
  const { answer, result } = page;
  return answer && result ? <Answered page={page} answer={answer} result={result} /> : null;
}

function Answered({ page, answer, result }: { page: WhatIf; answer: ChangeDates; result: NonNullable<WhatIf['result']> }) {
  const { w, base, setBase, settled, plan, failed } = page;
  const { layout, scale } = useLook();
  const { key } = answer;
  const at = base === 'pace' ? 'likely' : 'earliest';
  const [now, was] = [key.dates[at], key.asIs[at]];
  const phone = layout === 'phone';
  const stays = now === was;
  const placed = page.chosen?.state === 'moved';
  const says = stays ? (key.name ? w.answer.stays : w.answer.staysEnd) : placed ? (key.name ? w.answer.moved : w.answer.movedEnd) : key.name ? w.answer.moves : w.answer.movesEnd;
  const stands = now ? standsOf(w, answer, now, plan.off) : null;
  const tone = stands?.late ? 'lateInk' : 'ink';
  const why = stays && base === 'plan' && !placed ? whyStays(plan, result) : null;
  const line = now ? sentenceBits(w.keyed(says, key.name)) : [];
  const before = now && was && !stays ? w.fill(w.answer.instead, { date: w.long(was) }) : null;
  // Whoever moves the change without seeing the page hears what it comes to, once it is worked out.
  const comesTo = now ? [line.map((bit) => ('part' in bit ? w.long(now) : bit.words)).join(''), stands?.words, before].filter(Boolean).join(w.comma) : w.answer.noPace;
  useToldChange(failed ? `${comesTo}${now ? '. ' : ' '}${w.answer.failed}` : comesTo, settled);
  return (
    <View style={{ gap: phone ? 14 : 8 }}>
      <View aria-busy={!settled} style={{ gap: 4 }}>
        <View>
          <Words as="title" heading={2}>
            {now ? (
              <>
                {line.map((bit, i) =>
                  'part' in bit ? (
                    <Words key={i} tone={tone} piece>
                      {w.long(now)}
                    </Words>
                  ) : (
                    bit.words
                  ),
                )}
                {stands ? (
                  <>
                    {w.comma}
                    <Words tone={tone}>{stands.words}</Words>
                  </>
                ) : null}
              </>
            ) : (
              w.keyName(key.name)
            )}
          </Words>
          {before ? <Words tone="mute">{before}</Words> : null}
        </View>
        {!now ? (
          <Words as="note" tone="mute">
            {w.answer.noPace}
          </Words>
        ) : why ? (
          <Words tone="mute">{why.why === 'still' ? w.answer.why[answer.deferred.length ? 'stillElse' : 'still'] : w.count(w.answer.why[why.why], why.tasks)}</Words>
        ) : null}
        {failed ? <Words as="note">{w.answer.failed}</Words> : null}
      </View>
      {plan.pace || base === 'pace' ? (
        <View style={phone || scale >= 1.6 ? null : { alignSelf: 'flex-start' }}>
          <Either
            label={w.answer.basis}
            ways={[
              { id: 'plan', words: w.answer.plan },
              { id: 'pace', words: w.answer.pace },
            ]}
            chosen={base}
            onChoose={(id: WhatIfBase) => setBase(id)}
          />
        </View>
      ) : (
        <Words as="note" tone="mute">
          {w.answer.plan}
        </Words>
      )}
    </View>
  );
}

/** How the end date stands to the contract's, or to the two it holds: on it, so many days before it (`off`: its own day, where that is a day off), or late. */
function standsOf(w: WhatIfPageWords, { key, milestones }: Pick<ChangeDates, 'key' | 'milestones'>, now: string, off: WhatIfPlan['off']): { words: string; late: boolean } | null {
  if (!key.contract) return null;
  const past = calendarDaysBetween(key.contract, now);
  const other = milestones.find((m) => m.taskId === key.taskId)?.other;
  if (other) return { words: w.stands(past, calendarDaysBetween(other.date, now)), late: past > 0 };
  if (past > 0) return { words: w.count(w.answer.after, past), late: true };
  const before = -fromOwnDay(past, key.contract, off?.[key.taskId ?? '']);
  return { words: before ? w.count(w.answer.before, before) : w.answer.onContract, late: false };
}

/** How many of the contract's dates would be missed, and how many commitments land after their days. */
export const missedWords = (w: WhatIfPageWords, count: number, { placed, others }: { /** The change is in the Schedule already. */ placed?: boolean; /** There are milestones that no work leads to, of which it says nothing. */ others?: boolean } = {}) => {
  if (count) return w.count(placed ? w.answer.leaves : w.answer.missed, count);
  return placed ? (others ? w.answer.leavesNoOther : w.answer.leavesNone) : others ? w.answer.missedNoOther : w.answer.missedNone;
};
export const lateWords = (w: WhatIfPageWords, count: number, all: number) => (!count ? w.answer.lateNone : count < all ? w.count(w.answer.late, count, { all }) : all === 1 ? w.answer.lateOne : w.fill(w.answer.lateAll, { count: all }));

/** How many contract dates and commitments the change leaves after their days, each with what it was. Null where there are none to count, or no pace to count them at. */
export function countsOf({ w, answer, base, result, chosen }: WhatIf): Record<'dates' | 'late', { words: string; was: string } | null> {
  if (!answer || !result) return { dates: null, late: null };
  const { milestones, unlinked, missed, late } = answer;
  const all = result.commitments.dates?.length ?? 0;
  const asIs = countAsIs(result, milestones, base);
  const was = (now: number, then: number, of = 0) => (now === then ? w.answer.asPlan : w.fill(of > 1 && then === of ? w.answer.wasAll : w.answer.wasCount, { count: then }));
  return {
    dates: missed[base] === null || !milestones.length ? null : { words: missedWords(w, missed[base], { placed: chosen?.state === 'moved', others: unlinked.length > 0 }), was: was(missed[base], asIs.missed) },
    late: late[base] === null || !all ? null : { words: lateWords(w, late[base], all), was: was(late[base], asIs.late, all) },
  };
}

const on = (dates: TwoDates, base: WhatIfBase): string => (base === 'pace' ? (dates.likely ?? dates.earliest) : dates.earliest);

/** The same counts in the plan as it is. */
function countAsIs(result: NonNullable<WhatIf['result']>, milestones: readonly WhatIfMilestone[], base: WhatIfBase) {
  return {
    missed: milestones.filter((m) => on(m.asIs, base) > m.deadline).length,
    late: (result.commitments.dates ?? []).filter((c) => on(c.asIs, base) > c.due).length,
  };
}

/** Every date the contract sets on one axis: its tick, where the plan lands, and where the change does. */
export function ContractDates({ page }: { page: WhatIf }) {
  const { w, base, result, plan } = page;
  const { c, locale, layout, scale, rtl } = useLook();
  const [width, setWidth] = useState(0);
  const faces = useFaces();
  const rows = result?.milestones.filter((m) => !m.done && !m.unlinked) ?? [];
  if (!result || !rows.length) return null;
  const today = dayNumber(result.today);
  const under = layout === 'phone' || scale >= 1.6;
  const dayOf = (m: WhatIfMilestone): string => plan.off?.[m.taskId]?.on ?? m.deadline;
  const all = rows.flatMap((m) => [dayOf(m), ...(m.other ? [m.other.date] : []), ...(m.deliveredOn ? [m.deliveredOn] : [on(m.dates, base), on(m.asIs, base)])]).map(dayNumber);
  const first = isoOfDay(Math.min(today, ...all)).slice(0, 8);
  const axis = { from: dayNumber(`${first}01`), to: Math.max(today + 28, ...all) + 14 };
  const month = monthOf(locale);
  const place = Math.max(0, under ? width : width - NAMES);
  const names = place ? landingAxis(place, axis, (d, year) => faces.wide(month(d, year), 'small', '500') + 8).names : [];
  return (
    <>
      <Measured onSize={(size) => setWidth(Math.floor(size.width))} style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.control }}>
        {under ? null : (
          <View style={{ width: NAMES, paddingBottom: 4 }}>
            <Words as="small" tone="mute">
              {w.answer.dates}
            </Words>
          </View>
        )}
        <View aria-hidden style={{ flex: 1, minHeight: styleOf('small', locale, layout).line * scale + 4 }}>
          {names.map(({ x, day: d, year }) => (
            <View key={d} style={{ position: 'absolute', start: x + 4 }}>
              <Words as="small" tone="mute" piece>
                {month(d, year)}
              </Words>
            </View>
          ))}
        </View>
      </Measured>
      <View role="list" aria-label={w.answer.dates}>
        {rows.map((m, i) => (
          <Landing key={m.taskId} last={i === rows.length - 1} m={m} day={dayOf(m)} base={base} axis={axis} today={today} width={place} under={under} w={w} rtl={rtl} />
        ))}
      </View>
    </>
  );
}

/** What the list of what it does can't draw: the milestones that no work leads to, which land nowhere, with what can be done about each; those met already; and what the pace so far says of the end date. */
export function Beside({ page }: { page: WhatIf }) {
  const { w, answer, base, result } = page;
  const { locale } = useLook();
  if (!answer || !result) return null;
  const { unlinked } = answer;
  const met = result.milestones.filter((m) => m.done);
  const chances = base === 'pace' && result.chances && result.chances.now.case !== 'none';
  if (!unlinked.length && !met.length && !chances) return null;
  return (
    <View style={{ gap: 10 }}>
      {unlinked.length ? (
        <View>
          <Words as="note" weight="500">
            {unlinkedLine(locale, unlinked.map(({ name }) => name))}
          </Words>
          <Apart of={unlinked} off={page.plan.off} today={result.today} />
        </View>
      ) : null}
      {met.length ? (
        <Words as="note" tone="mute">
          {w.fill(w.answer.met, { names: w.names(met.map((m) => m.name)) })}
        </Words>
      ) : null}
      {chances ? <Chances page={page} /> : null}
    </View>
  );
}

/** The milestones that no work leads to, each with the contract's date and what whoever plans the work can do about it. One that only the change leaves so has nothing to be done in the plan. */
function Apart({ of, off, today }: { of: readonly WhatIfMilestone[]; off: WhatIfPlan['off']; today: string }) {
  const { locale } = useLook();
  const { open } = useTaskSheet();
  const waits = new Map(useWaits(usePlan().data).map((one) => [one.taskId, one]));
  return (
    <Rows label={unlinkedLine(locale, of.map(({ name }) => name))}>
      {of.map((m) => {
        const one = waits.get(m.taskId);
        const contract = unlinkedDates(locale, { contract: { date: m.deadline, source: m.source, other: m.other?.date, off: off?.[m.taskId] } }, today);
        return <Row key={m.taskId} name={m.name} note={`${unlinkedItsWords(locale).title}. ${contract}`} open={{ onPress: () => open(m.taskId) }} acts={one ? <WaitsAct waits={one} /> : undefined} />;
      })}
    </Rows>
  );
}

function Landing({ m, day, last, base, axis, today, width, under, w, rtl }: { m: WhatIfMilestone; /** The contract's own, a day off or not: its tick stands there. */ day: string; /** What comes after the list has a line over it already. */ last: boolean; base: WhatIfBase; axis: { from: number; to: number }; today: number; width: number; under: boolean; w: WhatIfPageWords; rtl: boolean }) {
  const { c, locale } = useLook();
  const { open } = useTaskSheet();
  const [high, setHigh] = useState(ROW);
  const [now, was] = [on(m.dates, base), on(m.asIs, base)];
  const past = calendarDaysBetween(m.deadline, now);
  const pastOther = m.other ? calendarDaysBetween(m.other.date, now) : undefined;
  const late = !m.deliveredOn && past > 0;
  const height = under ? 36 : high;
  const landing = width > 0 ? layLanding(width, height, { ...axis, today, dues: [day, ...(m.other ? [m.other.date] : [])].map(dayNumber), now: dayNumber(m.deliveredOn ?? now), was: dayNumber(m.deliveredOn ?? was), delivered: !!m.deliveredOn }) : null;
  const picture = landing ? (
    <View aria-hidden pointerEvents="none" style={[{ width, height }, rtl ? { transform: [{ scaleX: -1 }] } : null]}>
      <Svg width={width} height={height}>
        <Shapes of={[...landing.under, ...landing.over]} />
      </Svg>
    </View>
  ) : null;
  return (
    <View role="listitem">
      <Target to={{ onPress: () => open(m.taskId) }} ring="inside" style={({ hovered }) => ({ backgroundColor: hovered ? c.hover : 'transparent', borderBottomWidth: last ? 0 : 1, borderColor: c.hair })}>
        <Measured onSize={(size) => setHigh(Math.ceil(size.height))} style={{ flexDirection: under ? 'column' : 'row', alignItems: under ? 'stretch' : 'center', minHeight: ROW }}>
          <View style={{ width: under ? undefined : NAMES, paddingTop: under ? 14 : 5, paddingBottom: under ? 6 : 5, paddingEnd: 16 }}>
            <Words as="note" weight="500" record={under ? 'longer' : 1}>
              {m.name}
            </Words>
            <Words as="note" tone="mute">
              {m.deliveredOn ? (
                <Words as="note" weight="500" tone="ink">
                  {w.schedule.deliveredOn(m.deliveredOn)}
                </Words>
              ) : (
                <>
                  <Words as="note" weight="600" tone="ink" piece>
                    {w.day(now)}
                  </Words>
                  {locale === 'ar' ? w.comma : ' '}
                  <Words as="note" weight={late ? '400' : '500'} tone={late ? 'lateInk' : 'ink'} piece>
                    {w.stands(past, pastOther)}
                  </Words>
                  {now === was ? '' : `${w.comma}${w.fill(w.answer.wasDate, { date: w.day(was) })}`}
                  {base === 'pace' && !m.dates.likely ? ` · ${w.answer.noPaceYet}` : ''}
                </>
              )}
            </Words>
          </View>
          {under ? picture : <View style={{ position: 'absolute', top: 0, start: NAMES }}>{picture}</View>}
        </Measured>
      </Target>
    </View>
  );
}

/** What the project's own stretches of work say of the end date, or why it is too early to say. */
function Chances({ page: { result, w } }: { page: WhatIf }) {
  const { locale, m } = useLook();
  const r = m.whatIf.results;
  const chances = result!.chances!;
  if (chances.now.case === 'none') return null;
  const was = chances.asIs;
  const asIs =
    chances.now.case !== 'chances'
      ? null
      : was.m !== null && was.contract !== null
        ? was.m === 0 || was.m === was.k
          ? w.fill(was.m === 0 ? r.chancesAsIsNone : r.chancesAsIsAll, { k: formatNumber(locale, was.k) })
          : w.count(r.chancesAsIs, was.m, { k: formatNumber(locale, was.k) })
        : w.fill(r.chancesAsIsLine, { line: chancesSaid(locale, was, { dates: 'short' })?.said ?? '' });
  return (
    <View style={{ marginTop: 14, gap: 8 }}>
      <ChancesOf of={chances.now} dates="short" small />
      {asIs ? (
        <Words as="note" tone="mute">
          {asIs}
        </Words>
      ) : null}
    </View>
  );
}

