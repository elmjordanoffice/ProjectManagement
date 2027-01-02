import { View } from 'react-native';
import { Act, Acts, Done, Go } from '../kit/parts';
import { Words } from '../kit/Words';
import { Said } from './parts';
import { useTaskPage } from './useTask';
import { canUpdateProgress, doneWords } from './view';

/** A piece of work that is done, or one that the client accepted and nobody has marked done yet. */
export function DonePart() {
  const { w, task, c, snapshot, readOnly, progress, notDone } = useTaskPage();
  const can = canUpdateProgress(snapshot, task) && !readOnly;
  const d = w.done;
  const set = (status: 'done' | 'in_progress') => progress('done', task, { status });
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
  return (
    <View>
      {/* What was just pressed here is put back as it was; later it is a change of its own. */}
      <Done words={doneWords(task, c, w)} undo={can && notDone ? notDone : undefined} landing="done" />
      {can && !notDone ? (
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
