/**
 * A comment thread on a subject (docs/reports-and-sponsor.md section 11.2): the status here, and a
 * risk, a decision or a report wherever another page puts one. Comments are internal: the server
 * gives the thread only to members of our organisation who read its subject, and an empty thread
 * with no box to anyone else. The box says exactly who can read what is written in it. Replies stay
 * in the same thread. Nothing is sent by email or notification. The thread opens from one button,
 * named by how many comments it holds, so it never pushes what follows it below the fold.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { commentMeta, commentReaders, interpolate, pluralise, type CommentSubject } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { Unfolds } from '../kit/parts';
import { saveErrorText } from '../lib/readErrorText';
import { useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Text, TextField, useToast } from '../ui';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import { useComments, useRefreshStatus } from './data';

const MAX = 2000;

export interface CommentTarget {
  projectId: string;
  subjectType: 'status_snapshot' | 'register_entry' | 'decision' | 'report';
  subjectId: string;
  /** What the box says about who reads it. */
  readers: CommentSubject;
}

/**
 * The thread's two parts: the button that opens it, named by how many comments it holds, and what it
 * shows while open, the comments and the box. Each is null where the reader has nothing to read and may not comment, and
 * the second while the thread is shut. A page may put the button in a row of its own controls.
 */
export function useCommentThread(target: CommentTarget | null): { toggle: ReactNode; panel: ReactNode } {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshStatus();
  const c = t.m.sponsor.comments;
  const subject = target ? { projectId: target.projectId, subjectType: target.subjectType, subjectId: target.subjectId } : null;
  const thread = useComments(subject);
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [open, setOpen] = useState(false);
  const add = useMutation({
    mutationFn: () => client.comments.add.mutate({ ...subject!, replyTo: replyTo?.id ?? null, body: body.trim() }),
    onSuccess: async () => {
      setBody('');
      setReplyTo(null);
      await refresh();
    },
    onError: (e) => toast.error(saveErrorText(t, e)),
  });
  if (!target || !thread.data) return { toggle: null, panel: null };
  const { canWrite, comments } = thread.data;
  if (!canWrite && !comments.length) return { toggle: null, panel: null };
  const byId = new Map(comments.map((x) => [x.id, x]));
  const toggle = (
    <Button
      label={comments.length === 0 ? c.heading : pluralise(t.locale, c.count, comments.length)}
      variant="quiet"
      size="small"
      icon={open ? CaretUpIcon : CaretDownIcon}
      iconEnd
      aria-expanded={open}
      onPress={() => setOpen(!open)}
    />
  );
  const panel = (
    <Unfolds open={open} style={{ gap: space[3] }}>
      {comments.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {c.none}
        </Text>
      ) : (
        <View role="list" aria-label={c.heading} style={{ gap: space[3] }}>
          {comments.map((x) => {
            const parent = x.replyTo ? byId.get(x.replyTo) : undefined;
            return (
              <View key={x.id} role="listitem" style={{ gap: space[1], paddingStart: parent ? space[4] : 0 }}>
                {parent ? (
                  <Text variant="caption" tone="muted">
                    {interpolate(c.replyingTo, { name: parent.authorName })}
                  </Text>
                ) : null}
                <Text variant="body" autoDirection>
                  {x.body}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
                  <Text variant="caption" weight="500" tone="muted">
                    {commentMeta(t.locale, x)}
                  </Text>
                  {canWrite && !x.mine ? (
                    <Button
                      label={c.reply}
                      aria-label={interpolate(c.replyLabel, { name: x.authorName })}
                      variant="quiet"
                      size="small"
                      onPress={() => setReplyTo({ id: x.id, name: x.authorName })}
                    />
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}
      {canWrite ? (
        <View style={{ gap: space[2] }}>
          {replyTo ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
              <Text variant="footnote" tone="muted">
                {interpolate(c.replyingTo, { name: replyTo.name })}
              </Text>
              <Button label={c.cancelReply} variant="quiet" size="small" onPress={() => setReplyTo(null)} />
            </View>
          ) : null}
          <TextField
            label={replyTo ? interpolate(c.replyLabel, { name: replyTo.name }) : c.label}
            help={commentReaders(t.locale, target.readers)}
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={MAX}
            testID="comment-box"
          />
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={replyTo ? c.reply : c.add} variant="secondary" disabled={body.trim().length === 0 || add.isPending} onPress={() => add.mutate()} />
          </View>
        </View>
      ) : null}
    </Unfolds>
  );
  return { toggle, panel };
}

/** The thread on its own: its button, and beneath it what it shows while open. */
export function CommentThread({ target }: { target: CommentTarget }) {
  const { toggle, panel } = useCommentThread(target);
  if (!toggle) return null;
  return (
    <View style={{ gap: space[3] }} testID="comment-thread">
      <View style={{ alignItems: 'flex-start' }}>{toggle}</View>
      {panel}
    </View>
  );
}
