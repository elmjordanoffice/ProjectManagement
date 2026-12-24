import { useState } from 'react';
import { View } from 'react-native';
import type { ScheduleWords } from '@almodeer/i18n';
import { KeyRows } from '../kit/frame/KeyRows';
import { Answers, Choices, Field, Go, Panel, Second } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { toChoose } from '../lib/toChoose';
import { usePlanActions } from '../plan/actions';
import type { PlanSnapshot } from '../plan/data';
import { tasksIn, topMost } from '../plan/selection';
import { useSession } from '../state/session';
import { isMac, shortcutText } from '../ui/keys';
import { Asked } from './Asked';
import { outlineKeys } from './keys';

interface Chosen {
  snapshot: PlanSnapshot;
  chosen: ReadonlySet<string>;
  w: ScheduleWords;
  onClose: () => void;
}

/** Runs one change and closes on it. A refusal says why, and what was filled in stays. */
function useOnce(onDone: () => void): [boolean, (run: () => Promise<unknown>) => void] {
  const [busy, setBusy] = useState(false);
  return [
    busy,
    (run) => {
      setBusy(true);
      void run().then((ok) => {
        setBusy(false);
        if (ok) onDone();
      });
    },
  ];
}

export function AssignPanel({ snapshot, chosen, w, onClose }: Chosen) {
  const { m } = useLook();
  const actions = usePlanActions();
  const [who, setWho] = useState<string | null>(null);
  const [how, setHow] = useState<'add' | 'replace'>('add');
  const [busy, once] = useOnce(onClose);
  const count = tasksIn(snapshot.tasks, chosen).length;
  const person = snapshot.people.find((p) => p.id === who);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.count(w.assign.title, count)}
      foot={
        <Go wide waiting={busy} notYet={person ? undefined : m.plan.bulk.assignWho} onPress={() => who && once(() => actions.assignMany(chosen, who, how))}>
          {person ? w.named(w.assign.to, person.name) : w.assign.go}
        </Go>
      }
    >
      <View style={{ gap: 22 }}>
        <Asked name={w.assign.how}>
          <Answers
            label={w.assign.how}
            answers={[
              { id: 'add', words: w.assign.add },
              { id: 'replace', words: w.assign.replace },
            ]}
            chosen={how}
            onAnswer={setHow}
          />
        </Asked>
        <Asked name={w.assign.who}>
          <Choices label={w.assign.who} choices={toChoose(snapshot.people).map((p) => ({ id: p.id, words: p.name, note: [p.roleTitle, p.partyName].filter(Boolean).join(' · ') }))} chosen={who} onChoose={setWho} />
        </Asked>
      </View>
    </Panel>
  );
}

const wholeDays = (text: string): number | null => {
  const value = text.trim().replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  const days = /^\d+$/.test(value) ? Number(value) : NaN;
  return days >= 1 && days <= 3650 ? days : null;
};

export function ShiftPanel({ snapshot, chosen, w, onClose }: Chosen) {
  const { m } = useLook();
  const actions = usePlanActions();
  const [text, setText] = useState('1');
  const [way, setWay] = useState<'later' | 'earlier'>('later');
  const [left, setLeft] = useState(false);
  const [busy, once] = useOnce(onClose);
  const count = tasksIn(snapshot.tasks, chosen).length;
  const days = wholeDays(text);
  const go = () => (days ? once(() => actions.shiftDates(chosen, way === 'later' ? days : -days)) : setLeft(true));
  return (
    <Panel
      open
      onClose={onClose}
      title={w.count(w.shift.title, count)}
      foot={
        <Go wide waiting={busy} onPress={go}>
          {days ? w.count(w.shift.go[way], days) : m.plan.bulk.shiftApply}
        </Go>
      }
    >
      <View style={{ gap: 22 }}>
        <Answers
          label={w.shift.way}
          answers={[
            { id: 'later', words: w.shift.later },
            { id: 'earlier', words: w.shift.earlier },
          ]}
          chosen={way}
          onAnswer={setWay}
        />
        <Field label={w.shift.days} kind="number" value={text} onChange={(next) => { setText(next); setLeft(false); }} onLeave={() => setLeft(true)} onSubmit={go} error={left && !days ? m.plan.bulk.badDays : null} help={w.shift.note} />
      </View>
    </Panel>
  );
}

/** Asks before anything goes. A task's own rows go with it, and it says how many. */
export function RemovePanel({ snapshot, chosen, w, onClose, onDone }: Chosen & { onDone: () => void }) {
  const actions = usePlanActions();
  const tops = topMost(snapshot.tasks, chosen);
  const [busy, once] = useOnce(onDone);
  const under = tops.reduce((n, top) => n + snapshot.tasks.filter((x) => x.wbs.startsWith(`${top.wbs}.`)).length, 0);
  const [only] = tops;
  return (
    <Panel
      open
      onClose={onClose}
      title={tops.length === 1 && only ? w.named(w.remove.one, only.name) : w.count(w.remove.title, tops.length)}
      foot={
        <>
          <Go wide waiting={busy} onPress={() => once(() => actions.deleteTasks(tops))}>
            {w.remove.go}
          </Go>
          <Second wide onPress={onClose}>
            {w.remove.keep}
          </Second>
        </>
      }
    >
      <Words>{under ? w.count(w.remove.under, under) : w.remove.body}</Words>
    </Panel>
  );
}

/** Every key of the Schedule, as this keyboard prints it. */
export function KeysPanel({ canEdit, w, onClose }: { canEdit: boolean; w: ScheduleWords; onClose: () => void }) {
  const { rtl, m } = useLook();
  const { oneKeyShortcuts } = useSession().me.user;
  const { indent, outdent } = outlineKeys(rtl);
  const k = w.keys;
  // Off, they work where the keyboard stands on a row alone.
  const note = oneKeyShortcuts ? undefined : m.keys.onRow;
  const all: { words: string; keys: string[]; note?: string }[] = [
    { words: k.rows, keys: ['ArrowUp', 'ArrowDown'] },
    { words: k.open, keys: ['Enter'] },
    ...(canEdit
      ? [
          { words: k.tick, keys: ['Space'] },
          { words: k.range, keys: ['Shift+ArrowUp', 'Shift+ArrowDown'] },
          { words: k.all, keys: ['Control+A Meta+A'] },
          { words: k.in, keys: [`Alt+Shift+${indent}`, `Alt+Shift+${outdent}`] },
          { words: k.move, keys: ['Alt+Shift+ArrowUp', 'Alt+Shift+ArrowDown'] },
          { words: m.feel.keysStart, keys: ['[', ']'], note },
          { words: m.feel.keysEnd, keys: ['Shift+[', 'Shift+]'], note },
          { words: k.edit, keys: ['F2'] },
          { words: k.add, keys: ['Insert'] },
          { words: k.paste, keys: ['Control+V Meta+V'] },
          { words: k.remove, keys: ['Delete'] },
          { words: k.undo, keys: ['Control+Z Meta+Z'] },
          { words: k.redo, keys: isMac ? ['Meta+Shift+Z'] : ['Control+Shift+Z', 'Control+Y'] },
        ]
      : []),
    { words: k.out, keys: ['Escape'] },
  ];
  return (
    <Panel open onClose={onClose} title={k.title}>
      <KeyRows label={k.title} rows={all.map((row) => ({ ...row, keys: row.keys.map((key) => shortcutText(key)) }))} />
    </Panel>
  );
}
