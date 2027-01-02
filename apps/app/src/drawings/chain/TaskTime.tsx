import type { ReactNode } from 'react';
import { dayNumber, layTaskTime } from '@almodeer/charts';
import { ownDay, taskPanelWords } from '@almodeer/i18n';
import { useMemo } from 'react';
import { calendarDaysBetween } from '@almodeer/domain';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { TaskTimeProps } from './contract';
import { placed, useAxisWords, useWorkRoom } from './shared';

/** One task in time: what has happened, its date (the contract's own, where that is a day off), a red tick a day past it, today, and the day given for it. */
export function TaskTime({ today, from, started, due, or, off, to, done, delivered, lands, milestone = false }: TaskTimeProps) {
  const { locale } = useLook();
  const w = useMemo(() => taskPanelWords(locale, today), [locale, today]);
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const last = or ?? due;
  const t = w.time;
  /** How long after its date a day is, with the date's own two while the contract gives two. */
  const past = (day: string) => w.late(calendarDaysBetween(due, day), or && day > or ? calendarDaysBetween(or, day) : undefined, milestone);
  const data = {
    today: dayNumber(today),
    from: dayNumber(from),
    started,
    due: dayNumber(ownDay({ on: due, off })),
    ...(or ? { or: dayNumber(or) } : {}),
    to: dayNumber(to),
    ...(done ? { done: dayNumber(done) } : {}),
    ...(delivered ? { delivered: dayNumber(delivered) } : {}),
    ...(lands ? { lands: dayNumber(lands) } : {}),
    milestone,
  };
  const dueWords = w.schedule.fill(w.schedule.dueStart, { date: w.schedule.dueDays({ on: due, or, off }, true) });
  const fromWords = w.fill(started ? t.started : t.plannedFrom, { date: w.day(from) });
  const after = to > last ? w.count(t.after, calendarDaysBetween(last, to)) : null;
  const toWords = w.fill(milestone ? t.plannedOn : t.plannedTo, { date: w.day(to) });
  const landsLate = lands !== undefined && lands > last;

  const words = (key: string): ReactNode => {
    switch (key) {
      case 'due':
        return (
          <Words as="small" weight="600" piece>
            {dueWords}
          </Words>
        );
      case 'from':
        return (
          <Words as="small" tone="mute" piece>
            {fromWords}
          </Words>
        );
      case 'to':
        return (
          <Words as="small" align="end">
            {toWords}
            {after ? (
              <Words as="small" weight="600">
                {`${w.comma}${after}`}
              </Words>
            ) : null}
          </Words>
        );
      case 'lands':
        return lands ? (
          <Words as="small" weight="600" tone={landsLate ? 'lateInk' : 'ink'} align="end">
            {landsLate ? `${w.day(lands)}${w.comma}${past(lands)}` : w.day(lands)}
          </Words>
        ) : null;
      case 'delivered':
        return delivered ? (
          <Words as="small" weight="600" piece>
            {w.schedule.deliveredOn(delivered)}
          </Words>
        ) : null;
      default:
        return axis(key);
    }
  };
  const said = [
    milestone ? null : fromWords,
    dueWords,
    done ? w.fill(milestone ? w.done.metOn : w.done.on, { date: w.long(done) }) : delivered ? w.schedule.deliveredOn(delivered) : today > due ? past(today) : null,
    !done && !delivered && to !== due ? (after ? `${toWords}${w.comma}${after}` : toWords) : null,
    lands ? w.fill(w.lands.on, { date: w.long(lands) }) : null,
  ];
  return (
    <Drawing
      said={said.filter(Boolean).join('. ')}
      draw={(room) => {
        const laid = layTaskTime(roomOf(room), data);
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, words) };
      }}
    />
  );
}
