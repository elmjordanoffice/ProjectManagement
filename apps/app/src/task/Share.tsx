/** How much of a task is done: the figure, a step down and a step up, and its bar. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { startedText } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { heardAs } from '../kit/Heard';
import { Act, Acts, Field, Go } from '../kit/parts';
import { Round } from '../kit/parts/Choosing';
import { land, usePlace } from '../kit/parts/landing';
import { useTell } from '../kit/parts/tell';
import { useLook } from '../kit/look';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import type { PlanTask } from '../plan/data';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { Said } from './parts';
import { useTaskPage } from './useTask';

/** What a percent counts, where the page counts the same work another way beside it. */
type By = 'points' | 'days';

/** The figure with its bar. With no `onChange` it is only read. */
export function Percent({ value, by = null, onChange }: { value: number; by?: By | null; onChange?: ((value: number) => void) | undefined }) {
  const { c, m, locale } = useLook();
  const { w } = useTaskPage();
  const tell = useTell();
  const s = w.share;
  const [typed, setTyped] = useState<string | null>(null);
  const typedOut = () => {
    setTyped(null);
    land('share');
  };
  const figure = Number(typed?.trim().replace(/[%٪]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))));
  const good = typed !== null && typed.trim() !== '' && Number.isInteger(figure) && figure >= 0 && figure <= 100;
  const give = (next: number) => {
    onChange?.(next);
    tell(w.percent(next));
  };
  /** Nobody has said how far it is yet. What its parts add up to is a figure, however small. */
  const started = by ? null : startedText(locale, value);
  const [before, after] = started ? [] : s.figure.split('{percent}');
  const said = (part: string | undefined) =>
    part ? (
      <Words as="note" tone="mute">
        {part}
      </Words>
    ) : null;
  const words = (
    <Words as="body" style={{ flexShrink: 1 }}>
      {said(before)}
      <Words as="name" piece>
        {started ?? w.percent(value)}
      </Words>
      {said(by ? `${after}${s.by[by]}` : after)}
    </Words>
  );
  return (
    <View role="group" aria-label={s.label}>
      {typed !== null ? (
        <View style={{ gap: 10, marginBottom: 12 }}>
          <Field label={s.field} kind="number" end="%" value={typed} onChange={setTyped} focused onSubmit={() => good && (give(figure), typedOut())} error={typed.trim() && !good ? m.plan.errors.badPercent : null} />
          <Acts>
            <Go
              onPress={() => {
                if (!good) return;
                give(figure);
                typedOut();
              }}
            >
              {w.dates.save}
            </Go>
            <Act onPress={typedOut}>{m.common.cancel}</Act>
          </Acts>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: onChange ? 44 : 28, marginBottom: 6 }}>
          <View style={{ flex: 1 }}>
            {onChange ? (
              <Typable said={started ? w.fill(s.typeStarted, { started }) : w.fill(s.type, { percent: w.percent(value) })} onPress={() => setTyped(String(value))}>
                {words}
              </Typable>
            ) : (
              words
            )}
          </View>
          {onChange ? (
            <>
              <Round icon={MinusIcon} label={s.less} ringed off={value <= 0} onPress={() => give(Math.max(0, Math.ceil(value / 10) * 10 - 10))} />
              <Round icon={PlusIcon} label={s.more} ringed off={value >= 100} onPress={() => give(Math.min(100, Math.floor(value / 10) * 10 + 10))} />
            </>
          ) : null}
        </View>
      )}
      <View aria-hidden style={{ height: 8, borderRadius: 4, backgroundColor: c.fill, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: '100%', borderRadius: 4, backgroundColor: c.ink }} />
      </View>
    </View>
  );
}

/** The figure, pressed to type it; the keyboard comes back to it. */
function Typable({ said, onPress, children }: { said: string; onPress: () => void; children: ReactNode }) {
  const { c } = useLook();
  const node = usePlace<TargetNode>('share');
  const heard = heardAs(said);
  return (
    <Target ref={node} to={{ onPress }} aria-label={heard.label} style={({ hovered }) => ({ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginStart: -8, paddingHorizontal: 8, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
      {heard.words}
      <View aria-hidden={heard.hidden}>{children}</View>
    </Target>
  );
}

/**
 * The percent as it is being set: a run of presses is one change and one undo, made when they stop or when the panel closes.
 * From then on it is the task's own, drawn before the server has answered, and one that is refused shows what the task holds.
 */
function usePercent(task: PlanTask, save: (task: PlanTask, percent: number) => void): [number, (next: number) => void] {
  const [value, setValue] = useState(task.percentComplete);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ task, value, save });
  latest.current = { task, value, save };
  useEffect(() => {
    if (!timer.current) setValue(task.percentComplete);
  }, [task.percentComplete]);

  const commit = useRef(() => {
    timer.current = null;
    const { task: current, value: wanted, save: run } = latest.current;
    if (wanted !== current.percentComplete) run(current, wanted);
  });
  useEffect(() => {
    const last = commit;
    return () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      last.current();
    };
  }, []);

  const change = (next: number) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit.current(), 700);
  };
  return [value, change];
}

/** The task's own percent, for whoever may change it. */
export function Share({ can }: { can: boolean }) {
  const { task, snapshot, progress } = useTaskPage();
  // A phase says how many of its tasks are done over this, so its percent says what it counts: 8 of 10 done are seldom 80% of the work.
  const by = task.holds ? (task.holds.by === 'points' ? 'points' : null) : task.summary && snapshot.tasks.some((x) => x.parentId === task.id && !x.milestone) ? 'days' : null;
  const [percent, setPercent] = usePercent(task, (from, to) => progress('share', from, { percent: to }));
  return (
    <View>
      <Percent value={can ? percent : task.percentComplete} by={by} onChange={can ? setPercent : undefined} />
      <Said at="share" />
    </View>
  );
}
