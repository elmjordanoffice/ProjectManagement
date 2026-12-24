import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Act, Acts, Loading, NotLoaded, Nothing, useLook, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import type { useKept } from './data';
import { RecordLine } from './Saying';
import { useTalk } from './talk';

/** Everything the channel's messages became, the newest first, each with the way to the words it came from. */
export function Recorded({ read }: { read: ReturnType<typeof useKept>['recorded'] }) {
  const { c, layout, scale } = useLook();
  const beside = layout !== 'phone' && scale < 1.6;
  const { w, to } = useTalk();
  const qc = useQueryClient();
  const trpc = useTRPC();
  if (read.isError) return <NotLoaded error={read.error} onRetry={() => void qc.invalidateQueries(trpc.conversationRecords.recorded.pathFilter())} />;
  if (!read.data) return <Loading blocks={[{ kind: 'rows', count: 4 }]} />;
  const { records } = read.data;
  if (!records.length) return <Nothing words={w.records.recorded.none} />;
  return (
    <View role="list" aria-label={w.views.recorded}>
      {records.map(({ kind, record, messages: [from] }, i) =>
        record.open ? (
          <View key={record.id} role="listitem" style={[{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingVertical: 14 }, beside ? { flexDirection: 'row', alignItems: 'center', gap: 24 } : null]}>
            <View style={beside ? { flex: 1, minWidth: 0 } : null}>
              <Words as="small" tone="mute" style={{ paddingStart: 28, marginBottom: 2 }}>
                {w.kindOf(kind, null)}
              </Words>
              <RecordLine plain record={record} />
            </View>
            {from ? (
              <View style={beside ? null : { paddingStart: 28 }}>
                <Acts>
                  <Act small onPress={() => to(from.id)}>
                    {w.theWords(from.on)}
                  </Act>
                </Acts>
              </View>
            ) : null}
          </View>
        ) : null,
      )}
    </View>
  );
}
