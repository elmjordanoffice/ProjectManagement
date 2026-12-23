import { View } from 'react-native';
import { Act, Acts, Done, Go } from '../kit/parts';
import { Words } from '../kit/Words';
import { usePlanActions } from '../plan/actions';
import { Said } from './parts';
import { useTaskPage } from './useTask';
import { canUpdateProgress } from './view';

/** A piece of work that is done, or one that the client accepted and nobody has marked done yet. */
export function DonePart() {
  const { w, task, snapshot, today, change, refresh } = useTaskPage();
  const actions = usePlanActions();
  const can = canUpdateProgress(snapshot, task);
  const d = w.done;
  const set = (status: 'done' | 'in_progress') => void change('done', () => actions.setProgress(task, { status })).then(() => refresh());
  if (task.recorded)
    return (
      <View style={{ gap: 12 }}>
        <Words as="note">{d.accepted}</Words>
        {can ? (
          <Acts>
            <Go onPress={() => set('done')} landing="done">
              {d.markMet}
            </Go>
          </Acts>
        ) : null}
        <Said at="done" />
      </View>
    );
  const on = task.doneOn ? w.fill(task.milestone ? d.metOn : d.on, { date: w.long(task.doneOn) }) : task.milestone ? d.met : d.plain;
  return (
    <View>
      {/* On its own day a slip of the finger is undone here; later it is a change of its own. */}
      <Done words={on} undo={can && task.doneOn === today ? () => set('in_progress') : undefined} landing="done" />
      {can && task.doneOn !== today ? (
        <Acts>
          <Act small onPress={() => set('in_progress')}>
            {d.undo}
          </Act>
        </Acts>
      ) : null}
      <Said at="done" />
    </View>
  );
}
