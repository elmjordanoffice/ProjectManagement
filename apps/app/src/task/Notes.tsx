import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Act, Acts, Field, Loading, NotLoaded, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { usePlanActions, type Saved } from '../plan/actions';
import { File } from './Comment';
import { useDraft } from './drafts';
import { Fold, Heading, Said } from './parts';
import { useTaskPage } from './useTask';

/** What is written about it for whoever opens it, and every file sent with a comment. */
export function NotesFold({ first = false }: { first?: boolean }) {
  const { w, task, activity } = useTaskPage();
  return (
    <Fold id="notes" title={w.notes.title} note={w.notesLine(!!task.notes, activity.data ? activity.data.files.length : activity.error ? 'failed' : null)} first={first}>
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
  // What the note held, and the task's version, when this edit began: a teammate's note written meanwhile is never overwritten unseen.
  const [began, setBegan] = useState({ value: saved, version: task.version });
  const [refused, setRefused] = useState(false);
  // It stands under one's own words once those were refused, so keeping them is a choice made over it.
  const theirs = touched && refused && saved !== began.value ? saved : null;
  const latest = useRef(draft);
  // The field was left while its last save was on its way.
  const left = useRef(false);
  const write = (words: string) => {
    latest.current = words;
    if (!touched) setBegan({ value: saved, version: task.version });
    setTouched(true);
    setDraft(words);
  };
  const [busy, setBusy] = useState(false);
  const keep = async () => {
    if (busy) left.current = true;
    if (!touched || busy) return;
    if (draft.trim() === saved.trim()) {
      setTouched(false);
      setDraft('');
      return;
    }
    const version = theirs !== null || saved === began.value ? task.version : began.version;
    setBusy(true);
    let sent: string;
    let kept: Saved | null;
    do {
      sent = latest.current;
      left.current = false;
      kept = await change('notes', () => actions.updateTask({ ...task, version }, { notes: sent.trim() || null }));
    } while (kept && left.current && latest.current !== sent);
    setBusy(false);
    setRefused(!kept);
    if (!kept) return;
    if (latest.current === sent) {
      setTouched(false);
      setDraft('');
    } else setBegan({ value: sent.trim(), version });
    say('notes', { tone: 'success', words: w.dates.saved, undo: kept.undo });
  };
  const files = activity.data?.files ?? [];
  return (
    <View style={{ gap: 16 }}>
      {canEdit ? (
        <View>
          <Field kind="lines" label={w.notes.label} placeholder={w.notes.hint} value={touched ? draft : saved} onChange={write} onLeave={() => void (theirs === null && keep())} />
          <Said at="notes" />
          {theirs === null ? null : (
            <View style={{ marginTop: 10, gap: 8 }}>
              <Words as="note" record="whole">
                <Words tone="mute">{`${theirs ? w.notes.theirs : w.notes.emptied} `}</Words>
                {theirs}
              </Words>
              <Acts>
                <Act small waiting={busy} onPress={() => void keep()}>
                  {w.notes.mine}
                </Act>
                <Act
                  small
                  onPress={() => {
                    setTouched(false);
                    setRefused(false);
                    setDraft('');
                  }}
                >
                  {w.notes.keepTheirs}
                </Act>
              </Acts>
            </View>
          )}
        </View>
      ) : saved ? (
        <Words record="whole" weight="400" balance={false}>
          {saved}
        </Words>
      ) : files.length || !activity.data ? null : (
        <Words tone="mute">{w.notes.none}</Words>
      )}
      {activity.data ? null : activity.error ? <NotLoaded error={activity.error} onRetry={activity.retry} /> : <Loading blocks={[{ kind: 'rows', count: 1 }]} />}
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
