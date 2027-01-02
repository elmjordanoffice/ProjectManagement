import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { interpolate, isolate } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { NotSaved } from '../kit/parts';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { openFileLink, pickDocument } from '../lib/files';
import { whyNotTaken } from '../lib/readErrorText';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { fileSize, MAX_COMMENT_FILES, uploadAttachment } from '../plan/attachments';
import { useGoOn } from '../state/goOn';
import { saidOf } from '../state/useLost';
import { Icon } from '../ui/Icon';
import { ArrowUpIcon, FileIcon, PaperclipIcon, XIcon } from '../ui/icons';
import { MentionInput } from './MentionInput';
import { useTaskPage } from './useTask';

export interface Sent {
  id: string;
  fileName: string;
  fileSize: number;
}

/** One file: pressed, it opens; while its comment is being written it can be taken off again. */
export function File({ file, onRemove, onFail }: { file: Sent; onRemove?: () => void; onFail: (why: string) => void }) {
  const { c, locale, m } = useLook();
  const client = useTRPCClient();
  const a = m.task.activity;
  const size = fileSize(locale, file.fileSize, a.size);
  const inside = (hovered: boolean) => (
    <>
      <Icon icon={FileIcon} size={18} color={c.mute} />
      <Words as="note" weight="500" record={1} style={[{ flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
        {file.fileName}
      </Words>
      <Words as="small" tone="mute" piece>
        {size}
      </Words>
    </>
  );
  const shape = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, minHeight: 44, maxWidth: '100%' as const };
  if (onRemove)
    return (
      <View style={shape}>
        {inside(false)}
        <Target to={{ onPress: onRemove }} aria-label={interpolate(a.removeFile, { name: isolate(file.fileName) })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon icon={XIcon} size={14} color={c.ink} />
        </Target>
      </View>
    );
  const open = () =>
    client.tasks.attachmentLink.mutate({ attachmentId: file.id }).then(
      ({ url }) => openFileLink(url),
      () => onFail(a.fileGone),
    );
  return (
    <Target to={{ onPress: () => void open() }} role="link" aria-label={interpolate(a.download, { name: isolate(file.fileName), size })} style={shape}>
      {({ hovered }) => inside(hovered)}
    </Target>
  );
}

const NOTHING: { words: string; files: Sent[] } = { words: '', files: [] };

/** Where a comment is written, at the panel's foot. Sending it opens what was said. */
export function CommentFoot() {
  const { c, locale, m, scale } = useLook();
  const { w, task, projectId, mine, toggle } = useTaskPage();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const form = useForm('comment', task.id, NOTHING);
  const { words, files } = form.written;
  const [attaching, setAttaching] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const atPress = useGoOn();
  const a = m.task.activity;
  const send = useMutation({
    // What was sent stands here until it stands among what was said, and what is typed meanwhile stays.
    mutationFn: async (body: string) => {
      await client.tasks.addComment.mutate({ taskId: task.id, body, files: files.map((f) => f.id) });
      void qc.invalidateQueries(trpc.plan.pathFilter());
      await qc.invalidateQueries(trpc.tasks.activity.pathFilter());
      form.letGo();
    },
    meta: { saysWhy: true },
    onSuccess: (_, body) => {
      toggle('said', true);
      // A comment is evidence of progress: Deputy drafts an update from it for the owner to confirm.
      if (!body || !mine) return;
      void client.commitments.prepareDrafts
        .mutate({ projectId })
        .then(() => qc.invalidateQueries(trpc.commitments.drafts.pathFilter()))
        .catch(() => undefined);
    },
  });
  const ready = (words.trim().length > 0 || files.length > 0) && !attaching;
  const go = () => {
    if (ready && !send.isPending) send.mutate(words.trim());
  };
  const attach = async () => {
    setWhy(null);
    if (files.length >= MAX_COMMENT_FILES) return setWhy(interpolate(a.tooMany, { max: String(MAX_COMMENT_FILES) }));
    const picked = await pickDocument(['*/*']);
    if (!picked) return;
    const goOn = atPress();
    setAttaching(true);
    const sent = await uploadAttachment(task.id, picked);
    setAttaching(false);
    if (sent.ok) form.change((now) => ({ ...now, files: [...now.files, { id: sent.id, fileName: sent.fileName, fileSize: sent.fileSize }] }));
    else {
      // Also where no answer came: a file that the server has kept is with no comment, so nobody is shown it, and it goes after a week.
      const said = saidOf(locale, picked.name, whyNotTaken(m, { tooLarge: a.tooLarge, failed: a.notAttached }, sent.error, sent.refused));
      goOn(() => setWhy(said), said, 'error');
    }
  };
  const across = 44 * Math.min(scale, 1.2);
  return (
    <View style={{ gap: 6 }}>
      {send.error ? (
        <NotSaved error={send.error} />
      ) : why ? (
        <View role="alert">
          <Words as="note" tone="lateInk">
            {why}
          </Words>
        </View>
      ) : null}
      <Brought of={form} sends />
      {files.length ? (
        <View role="list" aria-label={a.attached}>
          {files.map((file) => (
            <View key={file.id} role="listitem">
              <File
                file={file}
                onFail={setWhy}
                onRemove={() => {
                  form.change((now) => ({ ...now, files: now.files.filter((f) => f.id !== file.id) }));
                  void client.tasks.removeAttachment.mutate({ attachmentId: file.id }).catch(() => undefined);
                }}
              />
            </View>
          ))}
        </View>
      ) : null}
      <MentionInput
        label={w.said.write}
        value={words}
        onChange={(next) => {
          if (send.error) send.reset();
          form.set({ words: next });
        }}
        onSend={go}
        end={
          <>
            <Target to={{ onPress: () => void attach() }} off={attaching} aria-label={w.said.attach} style={({ hovered }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field - 4, backgroundColor: hovered ? c.hover : undefined })}>
              <Icon icon={PaperclipIcon} size={18} color={c.ink} />
            </Target>
            <Target to={{ onPress: go }} off={!ready} aria-label={w.said.send} style={{ width: across, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field - 4, backgroundColor: ready ? c.ink : c.fill }}>
              <Icon icon={ArrowUpIcon} weight="bold" size={18} color={ready ? c.paper : c.mute} />
            </Target>
          </>
        }
      />
    </View>
  );
}
