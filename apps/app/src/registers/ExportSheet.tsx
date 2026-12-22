/**
 * Exports a register (docs/spaces-and-registers.md section 14): Excel, Word or PDF, in English or
 * Arabic, with what the person may read. The project manager may choose "Only entries safe to share
 * outside"; the stakeholder register, the responsibility matrix and the quality checklist never offer
 * it, because their rows are always internal (INTERNAL_ONLY_EXPORTS). The file comes from a link
 * signed a moment ago, valid for five minutes.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { INTERNAL_ONLY_EXPORTS } from '@almodeer/domain';
import { interpolate, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Segmented, Sheet, Switch, Text, useToast } from '../ui';
import { DownloadSimpleIcon } from '../ui/icons';

export type RegisterExport = 'risks' | 'raid' | 'issues' | 'assumptions' | 'dependencies' | 'lessons' | 'benefits' | 'stakeholders' | 'communication' | 'responsibilities' | 'quality';

export function ExportSheet({ open, register, onClose }: { open: boolean; register: RegisterExport; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const { project, projectRole } = useSession();
  const e = t.m.registerPages.exports;
  const phone = t.layout === 'phone';
  const [format, setFormat] = useState<'xlsx' | 'docx' | 'pdf'>('xlsx');
  const [language, setLanguage] = useState<Locale>(t.locale);
  const [externalOnly, setExternalOnly] = useState(false);
  const offersExternal = projectRole === 'manager' && !(INTERNAL_ONLY_EXPORTS as readonly string[]).includes(register);
  const link = useMutation(
    trpc.registerPages.exportLink.mutationOptions({
      meta: asksForFile,
      onSuccess: async ({ url }) => {
        await openFileLink(url);
        onClose();
      },
      onError: () => toast.error(e.failed),
    }),
  );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={interpolate(e.title, { name: t.m.registerPages.names[register] })}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={link.isPending ? e.preparing : e.download}
            icon={DownloadSimpleIcon}
            variant="primary"
            loading={link.isPending}
            block={phone}
            onPress={() => project && link.mutate({ projectId: project.id, register, format, language, externalOnly: offersExternal && externalOnly })}
          />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {e.format}
          </Text>
          <Segmented
            label={e.format}
            value={format}
            segments={[
              { value: 'xlsx', label: e.excel },
              { value: 'docx', label: e.word },
              { value: 'pdf', label: e.pdf },
            ]}
            onChange={setFormat}
          />
        </View>
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {e.language}
          </Text>
          <Segmented
            label={e.language}
            value={language}
            segments={[
              { value: 'en', label: e.english, lang: 'en' },
              { value: 'ar', label: e.arabic, lang: 'ar' },
            ]}
            onChange={setLanguage}
          />
        </View>
        {offersExternal ? (
          <View style={{ gap: space[1] }}>
            <Switch label={e.externalOnly} value={externalOnly} onChange={setExternalOnly} />
            <Text variant="footnote" tone="muted">
              {e.externalHint}
            </Text>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}
