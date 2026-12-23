/**
 * The archive export (docs/knowledge-and-archive.md section 12), for the managers only: one ZIP in the
 * standard folders, made as a job and kept seven days, in English, Arabic or both. It holds what only
 * the managers read, so it is internal and says so. Each ready export downloads through a five-minute
 * signed link.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { archivePhrase, formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Segmented, Text, useToast } from '../ui';
import { DownloadSimpleIcon } from '../ui/icons';
import { useExports } from './data';

export function ExportPanel() {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const { project } = useSession();
  const w = t.m.archive.export;
  const exports = useExports(true);
  const [language, setLanguage] = useState<'en' | 'ar' | 'both'>(t.locale);
  const request = useMutation(
    trpc.archive.requestExport.mutationOptions({
      onSuccess: () => {
        toast.success(w.queued);
        void exports.refetch();
      },
      onError: () => toast.error(w.failed),
    }),
  );
  if (!exports.data?.allowed || !project) return null;
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {w.title}
        </Text>
        <Text variant="body" tone="muted">
          {w.note}
        </Text>
        <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[3], alignItems: t.layout === 'phone' ? 'stretch' : 'center' }}>
          <Segmented label={w.language} value={language} segments={(['en', 'ar', 'both'] as const).map((l) => ({ value: l, label: w.languages[l] }))} onChange={setLanguage} />
          <Button label={w.confirm} onPress={() => request.mutate({ projectId: project.id, language })} loading={request.isPending} />
        </View>
        <Text variant="footnote" weight="600">
          {w.recent}
        </Text>
        {exports.data.exports.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {w.none}
          </Text>
        ) : (
          <View role="list" style={{ gap: space[2] }}>
            {exports.data.exports.map((e) => (
              <View key={e.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
                <Text variant="footnote" style={{ flex: 1, minWidth: 200 }}>
                  {e.state === 'ready' && e.madeOn && e.until
                    ? interpolate(w.ready, {
                        language: w.languages[e.language],
                        date: formatDate(t.locale, e.madeOn, 'medium'),
                        items: archivePhrase(t.locale, 'items', e.items ?? 0),
                        until: formatDate(t.locale, e.until, 'medium'),
                      })
                    : `${w.languages[e.language]} · ${e.tooLarge ? w.tooLarge : w.states[e.state]}`}
                </Text>
                {e.download ? (
                  <Button label={w.download} icon={DownloadSimpleIcon} size="small" onPress={() => void openFileLink(e.download!).catch(() => toast.error(t.m.documents.downloadFailed))} />
                ) : null}
              </View>
            ))}
          </View>
        )}
        <Text variant="caption" tone="muted">
          {w.internal}
        </Text>
      </View>
    </Card>
  );
}
