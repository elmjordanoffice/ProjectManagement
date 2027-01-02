import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { noteMeta } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useDraft } from '../drafts/useDraft';
import { Act, Acts, Field, NotSaved, Row, Rows, Second, Tile, Unfolds, useLanding, useLook, useTell, Words } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import { lostOf } from '../ui/untilHere';
import { useRefreshStatus, useStatusNotes } from './data';

const MAX = 500;
const FIELD = 'status-note';

/**
 * The project manager's note beside the status, which the sponsor, the team and the observers read, with those written
 * before it, in a tile of its own. A co-manager reads them; only the project manager writes one. Null where there is
 * nothing to write or to read.
 */
export function useNoteTile(projectId: string, { shown, canWrite }: { shown: boolean; canWrite: boolean }): ReactNode {
  const { m } = useLook();
  const notes = useStatusNotes(projectId, shown);
  const [open, setOpen] = useState(false);
  const w = m.sponsor.note;
  const earlier = (notes.data ?? []).slice(1);
  const lost = lostOf(notes);
  if (!shown || (!canWrite && !earlier.length && !lost)) return null;
  return (
    <Tile size="full" name={canWrite ? w.label : w.earlier}>
      <View style={{ marginTop: 10, gap: 14, maxWidth: 720 }}>
        {canWrite ? <Write projectId={projectId} /> : null}
        {canWrite && earlier.length ? (
          <Acts>
            <Act small opens={{ id: 'earlier-notes', open }} onPress={() => setOpen(!open)}>
              {w.earlier}
            </Act>
          </Acts>
        ) : null}
        {lost}
        <Unfolds open={open || !canWrite} id="earlier-notes">
          <Earlier notes={earlier} />
        </Unfolds>
      </View>
    </Tile>
  );
}

function Write({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const w = m.sponsor.note;
  const client = useTRPCClient();
  const refresh = useRefreshStatus();
  const tell = useTell();
  const land = useLanding();
  const draft = useDraft('statusNote', null, '');
  const body = draft.written;
  const write = useMutation({
    // What was sent stands in its box until the note stands on the page.
    mutationFn: () => client.status.writeNote.mutate({ projectId, body: body.trim() }).then(refresh).then(draft.letGo),
    meta: { saysWhy: true },
    onSuccess: () => tell(w.added),
  });
  const long = body.trim().length > MAX;
  return (
    <>
      <Brought of={draft} sends />
      <Field landing={FIELD} label={w.label} unlabelled help={w.readers} error={long ? w.tooLong : null} kind="lines" value={body} onChange={draft.write} />
      <Acts>
        <Second onPress={() => (long ? undefined : write.mutate())} waiting={write.isPending} notYet={body.trim() ? null : w.first} missing={() => land(FIELD)}>
          {w.write}
        </Second>
      </Acts>
      {write.error ? <NotSaved error={write.error} /> : null}
    </>
  );
}

function Earlier({ notes }: { notes: NonNullable<ReturnType<typeof useStatusNotes>['data']> }) {
  const { locale } = useLook();
  return (
    <Rows>
      {notes.map((note) => (
        <Row key={note.id} name={<Words record="whole">{note.body}</Words>} note={note.under ? noteMeta(locale, { byName: note.byName, on: note.on, under: note.under }) : note.byName} />
      ))}
    </Rows>
  );
}
