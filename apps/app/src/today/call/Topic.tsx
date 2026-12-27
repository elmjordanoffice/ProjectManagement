import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Act, Acts, Col, Cols, Demo, NotSaved, useLook, Words } from '../../kit';
import { WORKING_POLL_MS, type Brief } from '../../commitments/data';
import { itemName } from '../../commitments/briefText';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { Aloud } from './Aloud';

/** A meeting's brief as the project is now, asked for again while Deputy chooses its hard topic. */
export function useMeeting(briefId: string, enabled = true) {
  const trpc = useTRPC();
  return useQuery(
    trpc.briefs.get.queryOptions({ briefId }, { enabled, refetchInterval: (q) => (q.state.data?.topic?.by === 'deputy' && q.state.data.topic.state === 'working' ? WORKING_POLL_MS : false) }),
  );
}

const label = { as: 'note', weight: '600' } as const;

/** The one difficult topic: what it is, why it is hard, and a way to open it. It is coaching for the reader and is never sent to anyone. */
export function TopicBody({ brief, size = 'name' }: { brief: Brief; size?: 'title' | 'name' }) {
  const { locale, m } = useLook();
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
  if (topic === null) return size === 'name' ? <Words tone="mute">{w.noTopic}</Words> : null;
  if (topic.by === 'deputy' && topic.state === 'working') return size === 'name' ? <Words tone="mute">{w.topicWorking}</Words> : null;
  const item = 'ref' in topic ? Object.values(brief.sections).flat().find((i) => i.ref === topic.ref) : undefined;
  const notes = (topic.by === 'deputy' ? [w.topicByDeputy, topic.outOfDate ? w.outOfDate : null] : [topic.deputyFailed ? w.byRuleFailed : brief.canChoose ? null : w.byRule]).filter((words) => words !== null);
  const again = brief.canChoose && (topic.by === 'rule' || topic.outOfDate);
  return (
    <View style={{ marginTop: size === 'title' ? 0 : 4 }}>
      {item ? (
        <Words as={size === 'title' ? 'title' : 'body'} weight="600" record="whole" heading={size === 'title' ? 2 : undefined}>
          {itemName(item)}
        </Words>
      ) : null}
      {topic.by === 'deputy' ? (
        <View style={{ marginTop: 12 }}>
          <Cols apart={16}>
            <Col of={6}>
              <Words {...label}>{w.why}</Words>
              <Words record="whole" style={{ marginTop: 8 }}>
                {topic.why}
              </Words>
            </Col>
            <Col of={6}>
              <Words {...label}>{w.opening}</Words>
              <Aloud record>{topic.opening}</Aloud>
            </Col>
          </Cols>
        </View>
      ) : (
        <Words style={{ marginTop: 4 }}>{w.rules[topic.rule]}</Words>
      )}
      {notes.length ? (
        <Words as="note" tone="mute" style={{ marginTop: 14 }}>
          {notes[0]} {topic.by === 'deputy' && topic.handWritten ? <Demo /> : null} {notes.slice(1).join(' ')}
        </Words>
      ) : null}
      {again ? (
        <Acts>
          <Act small onPress={() => choose.mutate()} waiting={choose.isPending}>
            {topic.by === 'rule' ? w.askDeputy : w.chooseAgain}
          </Act>
        </Acts>
      ) : null}
      {choose.error ? <NotSaved error={choose.error} /> : null}
    </View>
  );
}
