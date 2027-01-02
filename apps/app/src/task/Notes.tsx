import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Field, Loading, NotLoaded, NotSaved } from '../kit/parts';
import { afterPress } from '../kit/afterPress';
import { Words } from '../kit/Words';
import { usePlanActions, type Saved } from '../plan/actions';
import { useCorrection } from '../registers/useCorrection';
import { File } from './Comment';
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
  const { w, m, task, canEdit, activity, change, say } = useTaskPage();
  const actions = usePlanActions();
  const [why, setWhy] = useState<string | null>(null);
  const saved = task.notes ?? '';
  const own = useCorrection('taskNote', task.id, task.version, { words: saved });
  const { words } = own.draft;
  const latest = useRef(words);
  latest.current = words;
  // Whether a save is on its way at this very moment, which what is drawn says a little later; and the field was left meanwhile.
  const going = useRef(false);
  const left = useRef(false);
  const [busy, setBusy] = useState(false);
  // A teammate's note, written since this one was begun: it stands under one's own, and only a press puts one's own in its place.
  const theirs = !busy && own.clashes.length ? saved : null;
  const keep = async (version: number) => {
    going.current = true;
    setBusy(true);
    let sent: string;
    let kept: Saved | null;
    do {
      sent = latest.current;
      left.current = false;
      kept = await change('notes', () => actions.updateTask({ ...task, version }, { notes: sent.trim() || null }));
      if (kept) own.saved({ words: sent.trim() });
    } while (kept && left.current && latest.current !== sent);
    going.current = false;
    setBusy(false);
    if (kept) say('notes', { tone: 'success', words: w.dates.saved, undo: kept.undo });
  };
  const leave = () => {
    if (going.current) left.current = true;
    else if (theirs !== null) say('notes', { tone: 'error', words: m.plan.errors.changedElsewhere });
    else if (own.changed.words !== undefined) void keep(own.version);
    else own.done();
  };
  // Left by a press on what stands under it, the field moves nothing until that press has landed.
  const leaving = useRef(leave);
  leaving.current = leave;
  const files = activity.data?.files ?? [];
  return (
    <View style={{ gap: 16 }}>
      {canEdit ? (
        <View>
          <Brought of={own} changed={theirs !== null} />
          <Field kind="lines" label={w.notes.label} placeholder={w.notes.hint} value={words} onChange={(next) => own.set({ words: next })} onLeave={() => afterPress(() => leaving.current())} />
          <Said at="notes" />
          {theirs === null ? null : (
            <View style={{ marginTop: 10, gap: 8 }}>
              <Words as="note" record="whole">
                <Words tone="mute">{`${theirs ? w.notes.theirs : w.notes.emptied} `}</Words>
                {theirs}
              </Words>
              <Acts>
                <Act small waiting={busy} onPress={() => void keep(task.version)}>
                  {w.notes.mine}
                </Act>
                <Act small onPress={own.done}>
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
