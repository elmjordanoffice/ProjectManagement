/** The signed copy of a paper that went out, and why there is none. Both answer the archive check. */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { MAX_DESCRIPTION } from '@almodeer/domain';
import { documentsPageWords, interpolate, isolate } from '@almodeer/i18n';
import { ARCHIVE_TYPES, uploadArchiveFile, useArchiveItems, useArchiveRefresh } from '../archive/data';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Acts, Field, Go, NotSaved, Panel, useLanding, useLook, useTell, Words } from '../kit';
import { Chosen, DropPlace } from '../kit/sheet';
import { pickDocument, type PickedFile } from '../lib/files';
import { saveErrorText, whyNotTaken } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { saidOf } from '../state/useLost';
import { untilHere } from '../ui/untilHere';
import { dropped } from './AddPanel';
import { ReaderFields, useKeptFields, WordsField } from './FileFields';
import { isWriting } from './picked';

/** What it is a copy of: "CR-2". It is found by the paper's name where nobody says more. */
export function SignedPanel({ id, name, onDone, onClose }: { id: string; name: string; onDone: () => void; onClose: () => void }) {
  const { locale, m, layout } = useLook();
  const w = documentsPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  const refresh = useArchiveRefresh();
  const { project } = useSession();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [refused, setRefused] = useState<{ words: string; again: boolean } | null>(null);
  const form = useKeptFields(`signed ${id}`, 'signed_copy');
  const atPress = useGoOn();
  const files = useArchiveItems();
  const take = (picked: PickedFile | null) => {
    if (!picked) return;
    setFile(picked);
    setRefused(null);
    if (!isWriting()) land('chosen');
  };
  const choose = () => void pickDocument(ARCHIVE_TYPES).then(take);
  const send = useMutation({
    mutationFn: async () => {
      const goOn = atPress();
      const { roles, parties: readers, description } = form.of;
      // Pressed again after an upload that was cut off: what was said of that one is over.
      setRefused(null);
      const r = await uploadArchiveFile(project!.id, file!, { tags: [], roles, parties: readers, description: description.trim() || `${w.page.signed}: ${name}`, signedCopyOf: id });
      if (r.ok) {
        form.letGo();
        return true;
      }
      const words = r.unanswered ? saveErrorText({ m }, r.unanswered) : whyNotTaken(m, m.archive.add.errors, r.error, r.refused);
      goOn(() => setRefused({ words, again: r.error === 'failed' && !r.refused }), saidOf(locale, w.page.signed, words), 'error');
      // Whether it is there after all shows in the page behind. The button doesn't wait for that: a second press is heard at once.
      if (r.error === 'duplicate' || r.unanswered) void refresh();
      return false;
    },
    onMutate: atPress,
    onSuccess: async (kept, _given, goOn) => {
      if (!kept) return;
      await refresh();
      const words = interpolate(w.go.added, { file: w.page.signed });
      goOn(() => {
        tell(words);
        onDone();
      }, words);
    },
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.add.signedTitle}
      about={name}
      foot={
        <>
          {send.error ? <NotSaved error={send.error} /> : null}
          <Acts>
            <Go waiting={send.isPending} notYet={!file ? w.add.first : refused && !refused.again ? refused.words : null} onPress={() => send.mutate()}>
              {w.add.go}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Brought of={form} />
        <Words as="note" tone="mute">
          {interpolate(w.add.signedNote, { name: isolate(name) })}
        </Words>
        {file ? (
          <Chosen name={file.name} change={w.add.change} landing="chosen" onChange={choose} />
        ) : (
          <DropPlace words={layout === 'desktop' ? w.add.drop : w.add.tap} let={w.add.let} kinds={w.add.signedKinds} onPress={choose} onDrop={(f) => take(dropped(f))} landing="chosen" />
        )}
        {refused ? (
          <View role="alert">
            <Words as="note" weight="600" tone="lateInk">
              {refused.words}
            </Words>
          </View>
        ) : null}
        <WordsField form={form} needed={false} />
        {files.data ? <ReaderFields form={form} parties={files.data.parties} /> : untilHere(files, 3)}
      </View>
    </Panel>
  );
}

export function WhyPanel({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { locale } = useLook();
  const w = documentsPageWords(locale).why;
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useArchiveRefresh();
  const { project } = useSession();
  // The same reason as on the archive's own check (`archive/check/panels.tsx`).
  const form = useForm('archiveReason', 'signed_copy_missing', { words: '' });
  const reason = form.written.words;
  const keep = useMutation(
    trpc.archive.dismissCheck.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(w.kept);
        onDone();
      },
    }),
  );
  const said = reason.trim();
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      foot={
        <>
          {keep.error ? <NotSaved error={keep.error} /> : null}
          <Acts>
            <Go waiting={keep.isPending} notYet={said ? null : w.first} onPress={() => void keep.mutateAsync({ projectId: project!.id, check: 'signed_copy_missing', reason: said }).then(form.letGo, () => undefined)}>
              {w.go}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Brought of={form} />
        <Field focused kind="lines" label={w.field} help={w.help} value={reason} onChange={(v) => form.set({ words: v.slice(0, MAX_DESCRIPTION) })} />
      </View>
    </Panel>
  );
}
