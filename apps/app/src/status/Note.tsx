/**
 * The project manager's note beside the status (docs/reports-and-sponsor.md section 9.7): the newest
 * with its author, its day and the status it was written under, saying so when the status has
 * changed since; earlier notes one tap away, in order. Only the project manager writes one, 1 to 500
 * characters, and the box says who will read it. Deputy never drafts it. With no note written and
 * nothing to write, nothing is drawn.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { noteMeta } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Text, TextField, useToast } from '../ui';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import { useRefreshStatus, useStatusNotes, type StatusView } from './data';

const MAX = 500;

function Earlier({ view }: { view: StatusView }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const notes = useStatusNotes(view.projectId, open);
  const earlier = (notes.data ?? []).filter((n) => n.id !== view.note?.id);
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ alignItems: 'flex-start' }}>
        <Button
          label={open ? t.m.sponsor.note.hideEarlier : t.m.sponsor.note.earlier}
          variant="quiet"
          size="small"
          icon={open ? CaretUpIcon : CaretDownIcon}
          iconEnd
          aria-expanded={open}
          onPress={() => setOpen(!open)}
        />
      </View>
      {open
        ? earlier.map((n) => (
            <View key={n.id} style={{ gap: space[1] }}>
              <Text variant="body" autoDirection>
                {n.body}
              </Text>
              <Text variant="caption" weight="500" tone="muted">
                {n.under ? noteMeta(t.locale, { byName: n.byName, at: n.at, under: n.under }, view.timeZone) : n.byName}
              </Text>
            </View>
          ))
        : null}
    </View>
  );
}

/** The project manager's box: who will read the note, and the note itself. */
function NoteBox({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshStatus();
  const [body, setBody] = useState('');
  const n = t.m.sponsor.note;
  const write = useMutation({
    mutationFn: () => client.status.writeNote.mutate({ projectId, body: body.trim() }),
    onSuccess: async () => {
      setBody('');
      await refresh();
      toast.success(n.saved);
      onDone();
    },
    onError: (e) => toast.error(errorCode(e) === 'notAllowed' ? t.m.common.notAllowed : t.m.common.errorBody),
  });
  const tooLong = body.trim().length > MAX;
  return (
    <View style={{ gap: space[3] }}>
      <TextField label={n.label} help={n.readers} error={tooLong ? n.tooLong : null} value={body} onChangeText={setBody} multiline maxLength={MAX + 50} testID="status-note-box" />
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={n.write} variant="secondary" disabled={body.trim().length === 0 || tooLong || write.isPending} onPress={() => write.mutate()} />
      </View>
    </View>
  );
}

export function NotePanel({ view, canWrite }: { view: StatusView; canWrite: boolean }) {
  const t = useTheme();
  const [writing, setWriting] = useState(false);
  const n = t.m.sponsor.note;
  if (!view.note && !canWrite) return null;
  return (
    <View style={{ gap: space[3] }} testID="status-note">
      {view.note ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={3}>
            {n.headingNoName}
          </Text>
          <Text variant="body" autoDirection testID="status-note-body">
            {view.note.body}
          </Text>
          <Text variant="caption" weight="500" tone="muted">
            {noteMeta(t.locale, view.note, view.timeZone)}
          </Text>
          {view.note.changedSince ? (
            <Text variant="footnote" tone="muted">
              {n.changed}
            </Text>
          ) : null}
          <Earlier view={view} />
        </View>
      ) : null}
      {canWrite ? (
        writing || !view.note ? (
          <NoteBox projectId={view.projectId} onDone={() => setWriting(false)} />
        ) : (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={n.add} variant="secondary" size="small" onPress={() => setWriting(true)} />
          </View>
        )
      ) : null}
    </View>
  );
}
