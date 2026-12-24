import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { commentMeta, commentReaders, interpolate } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Field, Loading, NotLoaded, NotSaved, Second, useLook, Words } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import type { CommentTarget } from './Comments';
import { NOTHING_SAID, useComments, useRefreshStatus } from './data';

const MAX = 2000;

/** What was said about a status or a decision, oldest first, and a place to say more. The box names who can read it, and nothing is sent anywhere. */
export function Talk({ target }: { target: CommentTarget }) {
  const { locale, m } = useLook();
  const w = m.sponsor.comments;
  const client = useTRPCClient();
  const refresh = useRefreshStatus();
  const subject = { projectId: target.projectId, subjectType: target.subjectType, subjectId: target.subjectId };
  const thread = useComments(subject);
  const form = useForm('thread', target.subjectId, NOTHING_SAID);
  const { body } = form.written;
  const over = thread.data?.comments.find((x) => x.id === form.written.to);
  const replyTo = over ? { id: over.id, name: over.authorName } : null;
  const add = useMutation({
    mutationFn: () => client.comments.add.mutate({ ...subject, replyTo: replyTo?.id ?? null, body: body.trim() }),
    meta: { saysWhy: true },
    onSuccess: () => {
      form.letGo();
      return refresh();
    },
  });
  if (thread.isError && !thread.data) return <NotLoaded error={thread.error} onRetry={() => void thread.refetch()} />;
  if (!thread.data) return <Loading blocks={[{ kind: 'rows', count: 2 }]} />;
  const { canWrite, comments } = thread.data;
  const byId = new Map(comments.map((x) => [x.id, x]));
  return (
    <View style={{ gap: 20 }}>
      {comments.length ? (
        <View role="list" aria-label={w.heading} style={{ gap: 18 }}>
          {comments.map((x) => {
            const parent = x.replyTo ? byId.get(x.replyTo) : undefined;
            return (
              <View key={x.id} role="listitem" style={{ paddingStart: parent ? 20 : 0 }}>
                <Words record="whole">{x.body}</Words>
                <Words as="note" tone="mute">
                  {[commentMeta(locale, x), parent ? interpolate(w.replyingTo, { name: parent.authorName }) : null].filter(Boolean).join(' · ')}
                </Words>
                {canWrite && !x.mine ? (
                  <Act small onPress={() => form.set({ to: x.id })} said={interpolate(w.replyLabel, { name: x.authorName })}>
                    {w.reply}
                  </Act>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : canWrite ? null : (
        <Words tone="mute">{w.none}</Words>
      )}
      {canWrite ? (
        <View style={{ gap: 12 }}>
          <Brought of={form} sends />
          <Field label={replyTo ? interpolate(w.replyLabel, { name: replyTo.name }) : w.label} help={commentReaders(locale, target.readers)} kind="lines" value={body} onChange={(words) => form.set({ body: words.slice(0, MAX) })} />
          <Acts>
            <Second onPress={() => (body.trim() ? add.mutate() : undefined)} waiting={add.isPending}>
              {replyTo ? w.reply : w.add}
            </Second>
            {replyTo ? (
              <Act small onPress={() => form.set({ to: null })}>
                {w.cancelReply}
              </Act>
            ) : null}
          </Acts>
          {add.error ? <NotSaved error={add.error} /> : null}
        </View>
      ) : null}
    </View>
  );
}
