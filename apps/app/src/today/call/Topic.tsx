import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { callDayWords, inMarks } from '@almodeer/i18n';
import { Act, Acts, Demo, NotSaved, useLook, Words } from '../../kit';
import { WORKING_POLL_MS, type Brief } from '../../commitments/data';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { hardOf } from './hard';

/** A meeting's brief as the project is now, asked for again while Deputy chooses its hard topic. */
export function useMeeting(briefId: string, enabled = true) {
  const trpc = useTRPC();
  return useQuery(
    trpc.briefs.get.queryOptions({ briefId }, { enabled, refetchInterval: (q) => (q.state.data?.topic?.by === 'deputy' && q.state.data.topic.state === 'working' ? WORKING_POLL_MS : false) }),
  );
}

/**
 * The one difficult topic: what it is, what is hard about it, a sentence to say aloud, and what isn't for them. It is for
 * the reader alone and is never sent to anyone. `size`: it is what the page opens on, or one part of another page.
 */
export function TopicBody({ brief, size = 'name' }: { brief: Brief; size?: 'lead' | 'name' }) {
  const { c, layout, locale, m } = useLook();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const w = m.brief;
  const { topic } = brief;
  const choose = useMutation({
    mutationFn: () => client.briefs.chooseTopic.mutate({ briefId: brief.id, version: brief.version, language: locale }),
    meta: { saysWhy: true },
    onSuccess: () => qc.invalidateQueries(trpc.briefs.pathFilter()),
  });
  if (topic === null) return <Words tone="mute">{w.noTopic}</Words>;
  if (topic.by === 'deputy' && topic.state === 'working') return <Words tone="mute">{w.topicWorking}</Words>;
  const hard = hardOf(locale, m, brief);
  const deputys = topic.by === 'deputy' ? topic : null;
  const again = brief.canChoose && (!deputys || deputys.outOfDate);
  const lead = size === 'lead';
  const room = lead && layout !== 'phone' ? 24 : 18;
  return (
    <View style={{ flexGrow: 1 }}>
      {hard ? (
        <>
          <Words as={lead ? 'lead' : 'body'} weight="600" record="whole" heading={lead ? 2 : undefined}>
            {hard.name}
          </Words>
          <Words record="whole" style={{ marginTop: lead ? 10 : 4 }}>
            {hard.what}
          </Words>
          <View style={{ marginTop: room, borderTopWidth: 1, borderColor: c.hair, paddingTop: room }}>
            <Words as="note" tone="mute">
              {callDayWords(locale, brief.today).hard.say}
            </Words>
            <Words as={lead ? 'title' : 'body'} weight="500" record="whole" style={{ marginTop: 6 }}>
              {inMarks(hard.say)}
            </Words>
            {hard.apart ? (
              <Words as="note" tone="mute" style={{ marginTop: 12 }}>
                {hard.apart}
              </Words>
            ) : null}
          </View>
        </>
      ) : null}
      {/* In the tile a page opens on, who chose it stands at the foot. */}
      <View style={{ marginTop: lead ? 'auto' : undefined, paddingTop: hard ? 18 : 0 }}>
        <Words as={hard ? 'small' : 'body'} weight="400" tone="mute">
          {hard?.by}
          {hard && deputys?.handWritten ? <> <Demo /></> : null}
          {deputys?.outOfDate ? `${hard ? ' ' : ''}${w.outOfDate}` : null}
        </Words>
        {again ? (
          <Acts>
            <Act small onPress={() => choose.mutate()} waiting={choose.isPending}>
              {deputys ? w.chooseAgain : w.askDeputy}
            </Act>
          </Acts>
        ) : null}
        {choose.error ? <NotSaved error={choose.error} /> : null}
      </View>
    </View>
  );
}
