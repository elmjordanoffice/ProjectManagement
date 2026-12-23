/** How much of a task is done: the figure, a step down and a step up, and its bar. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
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

/** The figure with its bar. With no `onChange` it is only read. */
export function Percent({ value, onChange }: { value: number; onChange?: ((value: number) => void) | undefined }) {
  const { c, m } = useLook();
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
  const [before, after] = s.figure.split('{percent}');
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
        {w.percent(value)}
      </Words>
      {said(after)}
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
              <Typable said={w.fill(s.type, { percent: w.percent(value) })} onPress={() => setTyped(String(value))}>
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
 * The percent as it is being set: a run of presses is one change and one undo, saved when they stop or when the panel
 * closes. A change made while the last is on its way waits for the plan to show it, and a refused one shows what the task holds.
 */
function usePercent(task: PlanTask, save: (task: PlanTask, percent: number) => Promise<unknown>): [number, (next: number) => void] {
  const [value, setValue] = useState(task.percentComplete);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ task, value, save });
  latest.current = { task, value, save };
  const sent = useRef<{ version: number; at: number } | null>(null);
  useEffect(() => {
    if (!timer.current) setValue(task.percentComplete);
  }, [task.percentComplete]);

  const commit = useRef((now: boolean) => {
    timer.current = null;
    const { task: current, value: wanted, save: run } = latest.current;
    const waiting = sent.current && current.version <= sent.current.version && Date.now() - sent.current.at < 3000;
    if (waiting && !now) {
      timer.current = setTimeout(() => commit.current(false), 250);
      return;
    }
    if (wanted === current.percentComplete) return;
    sent.current = { version: current.version, at: Date.now() };
    void run(current, wanted).then((saved) => {
      if (saved) return;
      sent.current = null;
      setValue(latest.current.task.percentComplete);
    });
  });
  useEffect(() => {
    const last = commit;
    return () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      last.current(true);
    };
  }, []);

  const change = (next: number) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit.current(false), 700);
  };
  return [value, change];
}

/** The task's own percent, for whoever may change it. */
export function Share({ can }: { can: boolean }) {
  const { task, progress } = useTaskPage();
  const [percent, setPercent] = usePercent(task, (from, to) => progress('share', from, { percent: to }));
  return (
    <View>
      <Percent value={can ? percent : task.percentComplete} onChange={can ? setPercent : undefined} />
      <Said at="share" />
    </View>
  );
}
