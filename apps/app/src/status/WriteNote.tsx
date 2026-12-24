import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { noteMeta } from '@almodeer/i18n';
import { Act, Acts, Field, Heading, NotSaved, Row, Rows, Second, useLook, Words } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import { useRefreshStatus, useStatusNotes } from './data';

const MAX = 500;

/** The project manager's note beside the status, which the sponsor, the team and the observers read, with those written before it. A co-manager reads them; only the project manager writes one. */
export function WriteNote({ projectId, canWrite }: { projectId: string; canWrite: boolean }) {
  const { locale, m } = useLook();
  const w = m.sponsor.note;
  const client = useTRPCClient();
  const refresh = useRefreshStatus();
  const notes = useStatusNotes(projectId, true);
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const write = useMutation({
    mutationFn: () => client.status.writeNote.mutate({ projectId, body: body.trim() }),
    meta: { saysWhy: true },
    onSuccess: () => {
      setBody('');
      return refresh();
    },
  });
  const long = body.trim().length > MAX;
  const earlier = (notes.data ?? []).slice(1);
  if (!canWrite && !earlier.length) return null;
  return (
    <View role="region" aria-label={canWrite ? w.label : w.earlier} style={{ gap: 14, maxWidth: 720 }}>
      <Heading
        size="name"
        end={
          canWrite && earlier.length ? (
            <Act small opens={{ id: 'earlier-notes', open }} onPress={() => setOpen(!open)}>
              {w.earlier}
            </Act>
          ) : undefined
        }
      >
        {canWrite ? w.label : w.earlier}
      </Heading>
      {canWrite ? (
        <>
          <Field label={w.label} unlabelled help={w.readers} error={long ? w.tooLong : null} kind="lines" value={body} onChange={setBody} />
          <Acts>
            <Second onPress={() => (body.trim() && !long ? write.mutate() : undefined)} waiting={write.isPending}>
              {w.write}
            </Second>
          </Acts>
          {write.error ? <NotSaved error={write.error} /> : null}
        </>
      ) : null}
      {open || !canWrite ? (
        <View nativeID="earlier-notes">
          <Rows>
            {earlier.map((note) => (
              <Row key={note.id} name={<Words record="whole">{note.body}</Words>} note={note.under ? noteMeta(locale, { byName: note.byName, on: note.on, under: note.under }) : note.byName} />
            ))}
          </Rows>
        </View>
      ) : null}
    </View>
  );
}
