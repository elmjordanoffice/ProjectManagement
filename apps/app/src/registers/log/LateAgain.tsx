import { View } from 'react-native';
import { interpolate, type RiskPageWords } from '@almodeer/i18n';
import { Wait } from '../../drawings';
import { Target, useLook, Words } from '../../kit';
import type { ComesLater } from '../../whatIf/comesLater';

/** What a finger gets over and under the project's name. */
const ROOM = 13;

/** What the work does if what it waits for comes in time, and if it takes as long as it did on an earlier project. On its entry, and on the way to fail that rests on it. */
export function LateAgain({ of, lesson, due, today, w }: { of: ComesLater; lesson: { id: string; project: string } | null; /** The day the work is due. */ due: string | null; today: string; w: RiskPageWords }) {
  const { c } = useLook();
  const idle = (work: readonly [string, string], from: string) => (work[0] > from ? { over: [from, work[0]] as const, words: w.startsOn(work[0]) } : null);
  return (
    <Wait
      today={today}
      what={of.task.name}
      due={due ?? of.inTime.work[1]}
      rows={[
        { id: 'time', words: w.onTime(of.neededBy), idle: idle(of.inTime.work, of.neededBy), work: { over: of.inTime.work, days: of.inTime.days } },
        ...(of.again
          ? [
              {
                id: 'again',
                words: w.takesAgain(of.again.waited),
                source: lesson ? (
                  <Target to={{ href: `/knowledge/lessons/${lesson.id}` }} aria-label={interpolate(w.record.lesson, { project: lesson.project })} hitSlop={ROOM} style={{ borderRadius: 6 }}>
                    {/* A browser takes no `hitSlop`, so the room round the words is laid out. */}
                    <View style={{ position: 'absolute', top: -ROOM, bottom: -ROOM, start: -4, end: -4 }} />
                    <Words as="small" tone="mute" record style={{ borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: c.control }}>
                      {lesson.project}
                    </Words>
                  </Target>
                ) : undefined,
                wait: { over: [of.neededBy, of.again.comes] as const, words: w.longAlone(of.again.waited) },
                idle: idle(of.again.work, of.again.comes),
                work: { over: of.again.work, days: of.again.days },
              },
            ]
          : []),
      ]}
    />
  );
}

/** The same in a sentence, with what it does to go-live. Null where nothing says how long it took before. */
export const againSaid = (of: ComesLater | null, w: RiskPageWords): string | null =>
  of?.again ? w.again({ days: of.again.waited, task: of.task.name, now: of.inTime.work[1], then: of.again.work[1], goLive: of.goLive }) : null;
