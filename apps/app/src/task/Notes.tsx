import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Field, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { usePlanActions } from '../plan/actions';
import { File } from './Comment';
import { useDraft } from './drafts';
import { Fold, Heading, Said } from './parts';
import { useTaskPage } from './useTask';

/** What is written about it for whoever opens it, and every file sent with a comment. */
export function NotesFold({ first = false }: { first?: boolean }) {
  const { w, task, activity } = useTaskPage();
  return (
    <Fold id="notes" title={w.notes.title} note={w.notesLine(!!task.notes, activity.data?.files.length ?? 0)} first={first}>
      <Inside key={task.id} />
    </Fold>
  );
}

function Inside() {
  const { w, task, canEdit, activity, change, say } = useTaskPage();
  const actions = usePlanActions();
  const [draft, setDraft] = useDraft(`${task.id} note`);
  const [touched, setTouched] = useState(draft !== '');
  const [why, setWhy] = useState<string | null>(null);
  const saved = task.notes ?? '';
  // What the note held, and the task's version, when this edit began: a teammate's note written meanwhile is never overwritten.
  const began = useRef({ value: saved, version: task.version });
  const write = (words: string) => {
    if (!touched) began.current = { value: saved, version: task.version };
    setTouched(true);
    setDraft(words);
  };
  const keep = async () => {
    if (!touched) return;
    const words = draft.trim();
    if (words === saved.trim()) {
      setTouched(false);
      setDraft('');
      return;
    }
    const version = saved === began.current.value ? task.version : began.current.version;
    const kept = await change('notes', () => actions.updateTask({ ...task, version }, { notes: words || null }));
    if (!kept) return;
    setTouched(false);
    setDraft('');
    say('notes', { tone: 'success', words: w.dates.saved, undo: kept.undo });
  };
  const files = activity.data?.files ?? [];
  return (
    <View style={{ gap: 16 }}>
      {canEdit ? (
        <View>
          <Field kind="lines" label={w.notes.label} placeholder={w.notes.hint} value={touched ? draft : saved} onChange={write} onLeave={() => void keep()} />
          <Said at="notes" />
        </View>
      ) : saved ? (
        <Words record="whole" weight="400" balance={false}>
          {saved}
        </Words>
      ) : files.length ? null : (
        <Words tone="mute">{w.notes.none}</Words>
      )}
      {files.length ? (
        <View>
          <Heading>{w.notes.filesTitle}</Heading>
          {why ? <NotSaved why={why} /> : null}
          <View role="list" aria-label={w.notes.filesTitle}>
            {files.map((file) => (
              <View key={file.id} role="listitem">
                <File file={file} onFail={setWhy} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
