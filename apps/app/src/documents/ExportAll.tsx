/** Every file of the project in one, for the managers. It is prepared by the server and kept for seven days. */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { documentsPageWords, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { useExports } from '../archive/data';
import { Act, Choices, Loading, NotLoaded, NotSaved, Panel, Row, Rows, Second, useLook, useTell, Words } from '../kit';
import { openFileLink } from '../lib/files';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { Named } from './FileFields';

export function ExportAll({ onClose }: { onClose: () => void }) {
  const { locale } = useLook();
  const page = documentsPageWords(locale);
  const w = page.export;
  const trpc = useTRPC();
  const tell = useTell();
  const { project } = useSession();
  const exports = useExports(true);
  const [language, setLanguage] = useState<'en' | 'ar' | 'both'>(locale);
  const [lost, setLost] = useState(false);
  const ask = useMutation(
    trpc.archive.requestExport.mutationOptions({
      onSuccess: async () => {
        await exports.refetch();
        tell(w.states.queued);
      },
    }),
  );
  const rows = exports.data?.exports ?? [];
  const day = (on: string) => formatDate(locale, on, 'medium');
  return (
    <Panel open onClose={onClose} title={page.go.export}>
      <View style={{ gap: 24 }}>
        <Words>{w.note}</Words>
        <View style={{ gap: 8 }}>
          <Words as="note" weight="600">
            {w.language}
          </Words>
          <Choices label={w.language} choices={(['en', 'ar', 'both'] as const).map((id) => ({ id, words: w.languages[id] }))} chosen={language} onChoose={setLanguage} />
        </View>
        <View style={{ alignItems: 'flex-start' }}>
          <Second waiting={ask.isPending} onPress={() => ask.mutate({ projectId: project!.id, language })}>
            {w.go}
          </Second>
        </View>
        {ask.error ? <NotSaved asked="file" error={ask.error} /> : null}
        <Named title={w.earlier} note={exports.data && !rows.length ? w.none : undefined}>
          {exports.isPending ? <Loading blocks={[{ kind: 'rows', count: 2 }]} /> : null}
          {exports.isError && !exports.data ? <NotLoaded error={exports.error} onRetry={() => void exports.refetch()} /> : null}
          {rows.length ? (
            <Rows label={w.earlier}>
              {rows.map((e) => (
                <Row
                  key={e.id}
                  plain
                  name={<>{w.languages[e.language]}</>}
                  note={e.state === 'ready' && e.until ? pluralise(locale, w.ready, e.items ?? 0, { until: day(e.until) }) : e.tooLarge ? w.tooLarge : w.states[e.state]}
                  end={
                    e.download ? (
                      <Act small said={e.madeOn ? interpolate(w.downloads, { date: day(e.madeOn) }) : w.download} onPress={() => (setLost(false), void openFileLink(e.download!).catch(() => setLost(true)))}>
                        {w.download}
                      </Act>
                    ) : undefined
                  }
                />
              ))}
            </Rows>
          ) : null}
          {lost ? (
            <View role="alert">
              <Words as="note" weight="600" tone="lateInk">
                {w.lost}
              </Words>
            </View>
          ) : null}
        </Named>
      </View>
    </Panel>
  );
}
