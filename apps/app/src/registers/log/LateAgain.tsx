import { View } from 'react-native';
import { interpolate, type DatedTask, type RiskPageWords } from '@almodeer/i18n';
import { Wait } from '../../drawings';
import { Target, useLook, Words } from '../../kit';
import type { ComesLater } from '../../whatIf/comesLater';

/** What a finger gets over and under the project's name. */
const ROOM = 13;

/** What the work does if what it waits for comes in time, and if it takes as long as it did on an earlier project, or a week longer where nothing says how long that was. On its entry, and on the way to fail that rests on it. */
export function LateAgain({ of, lesson, task, today, w }: { of: ComesLater; lesson: { id: string; project: string } | null; /** The work in the plan, with the day it is due. */ task: DatedTask | undefined; today: string; w: RiskPageWords }) {
  const { c } = useLook();
  // A week that moves nothing is said, and not drawn as a second row like the first.
  const again = of.again && (!of.again.supposed || of.again.work[1] > of.inTime.work[1]) ? of.again : null;
  const idle = (work: readonly [string, string], from: string) => (work[0] > from ? { over: [from, work[0]] as const, words: w.startsOn(work[0]) } : null);
  return (
    <Wait
      today={today}
      what={of.task.name}
      due={task?.due ?? of.inTime.work[1]}
      off={task?.off}
      rows={[
        { id: 'time', words: w.onTime(of.neededBy), idle: idle(of.inTime.work, of.neededBy), work: { over: of.inTime.work, days: of.inTime.days } },
        ...(again
          ? [
              {
                id: 'again',
                words: again.supposed ? w.wait.week : w.takesAgain(again.waited),
                source: lesson && !again.supposed ? (
                  <Target to={{ href: `/knowledge/lessons/${lesson.id}` }} aria-label={interpolate(w.record.lesson, { project: lesson.project })} hitSlop={ROOM} style={{ borderRadius: 6 }}>
                    {/* A browser takes no `hitSlop`, so the room round the words is laid out. */}
                    <View style={{ position: 'absolute', top: -ROOM, bottom: -ROOM, start: -4, end: -4 }} />
                    <Words as="small" tone="mute" record style={{ borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: c.control }}>
                      {lesson.project}
                    </Words>
                  </Target>
                ) : undefined,
                wait: { over: [of.neededBy, again.comes] as const, words: w.longAlone(again.waited) },
                idle: idle(again.work, again.comes),
                work: { over: again.work, days: again.days },
              },
            ]
          : []),
      ]}
    />
  );
}

/** The same in a sentence, with what it does to go-live. */
export const againSaid = (of: ComesLater | null, w: RiskPageWords): string | null =>
  of?.again ? w.again({ days: of.again.supposed ? null : of.again.waited, task: of.task.name, now: of.inTime.work[1], then: of.again.work[1], goLive: of.goLive }) : null;
