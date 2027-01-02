import { useMemo } from 'react';
import { View } from 'react-native';
import { Brought } from '../drafts/Brought';
import { DayRuler } from '../drawings/chain';
import { Go, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { refused } from '../lib/trpc';
import { dayNumber, isoOf } from '../plan/scale';
import { pastDates } from '../schedule/work';
import { useWhy, WhyField } from './Offer';
import { Percent } from './Share';
import { Block } from './parts';
import { useSpots, type Spots } from './spots';
import { ThenRows } from './ThenRows';
import { useAnswer } from './useAnswer';
import { useTaskPage } from './useTask';
import type { Owner } from './view';

/** How far ahead a day can be given. */
const YEAR = 366;

/** The day a piece of work lands, given on the ruler, with what the day does to the pieces that wait before it is saved. */
export function useGiveDate(owner: Owner | null) {
  const page = useTaskPage();
  const { w, task, go } = page;
  const answer = useAnswer(owner);
  const { spot, goTo } = useSpots();
  const why = useWhy(owner);
  // A day that has passed since it was chosen is no day to land on.
  const on = why.on && why.on >= page.today ? why.on : null;
  const share = why.percent ?? why.used?.percent ?? task.percentComplete;
  const save = () => {
    if (!on) return;
    answer.land(on, { ...why.given, percent: share === task.percentComplete ? null : share }, () => {
      why.clear();
      go({ at: 'task' });
    });
  };
  return {
    foot: (
      <View style={{ gap: 10 }}>
        {answer.error ? <NotSaved error={answer.error} /> : null}
        <Go wide onPress={save} waiting={answer.pending} notYet={on ? null : w.give.first} missing={() => goTo('day')}>
          {answer.error && !refused(answer.error) ? w.question.again : on ? w.fill(w.give.save, { date: w.long(on) }) : w.give.saveNone}
        </Go>
      </View>
    ),
    body: owner ? <Give owner={owner} on={on} onDay={(day) => why.form.set({ on: day })} share={share} onShare={(percent) => why.form.set({ percent })} why={why} spot={spot} /> : null,
  };
}

function Give({ owner, on, onDay, share, onShare, why, spot }: { owner: Owner; on: string | null; onDay: (on: string | null) => void; share: number; onShare: (percent: number) => void; why: ReturnType<typeof useWhy>; spot: Spots['spot'] }) {
  const { w, c, task, today, calendar } = useTaskPage();
  const g = w.give;
  const due = c?.due ?? task.due ?? task.finish;
  const dates = w.due({ on: due, or: c?.otherDue, off: task.off });
  const late = pastDates(today, c?.otherDue ? [due, c.otherDue] : [due], w.schedule, task.milestone);
  const last = isoOf(dayNumber(today) + YEAR);
  const notes = useMemo(() => [due, c?.otherDue].filter((d): d is string => !!d && d > today).map((d) => ({ on: d, words: w.fill(w.schedule.dueStart, { date: '' }).trim() })), [due, c?.otherDue, today, w]);
  const before = !owner.checkedOn
    ? null
    : owner.expectedOn
      ? w.person(owner.me ? g.saidDay : g.saidDayOf, owner.name, { date: w.long(owner.checkedOn), day: w.long(owner.expectedOn) })
      : owner.confidence
        ? w.person(owner.me ? g.said : g.saidOf, owner.name, { date: w.long(owner.checkedOn), level: w.question.levels[owner.confidence].words })
        : null;
  return (
    <>
      <Words as="note">
        {late ? (
          <>
            <Words weight="600" tone="lateInk">
              {late}
            </Words>
            {w.fill(g.due, { date: dates })}
          </>
        ) : (
          w.fill(g.dueStart, { date: dates })
        )}
        {before ? <Words tone="mute">{` ${before}`}</Words> : null}
      </Words>
      <View style={{ marginTop: 8 }}>
        <Brought of={why.form} sends />
      </View>
      <View ref={spot('day')} style={{ marginTop: 14 }}>
        <DayRuler today={today} value={on} onChange={onDay} label={g.day} last={last} calendar={calendar} notes={notes} />
      </View>
      {on ? (
        <Block gap={30}>
          <ThenRows on={on} />
        </Block>
      ) : null}
      <Block gap={28}>
        <WhyField why={why} label={owner.me ? g.why : w.person(g.whyOf, owner.name)} />
      </Block>
      {task.milestone ? null : (
        <Block>
          <Percent value={share} onChange={onShare} />
        </Block>
      )}
    </>
  );
}
