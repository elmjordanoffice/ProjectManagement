/**
 * Exporting a register (docs/spaces-and-registers.md section 14): Excel, Word or PDF, in English or
 * Arabic, downloaded from a link the server signs for five minutes after checking who may read it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Segmented, Sheet, Text, useToast } from '../ui';
import { DownloadSimpleIcon } from '../ui/icons';

export type ExportFormat = 'xlsx' | 'docx' | 'pdf';

export function ExportSheet({ open, onClose, title, link }: { open: boolean; onClose: () => void; title: string; link: (format: ExportFormat, language: Locale) => Promise<{ url: string }> }) {
  const t = useTheme();
  const toast = useToast();
  const e = t.m.money.exports;
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const [language, setLanguage] = useState<Locale>(t.locale);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      await openFileLink((await link(format, language)).url);
      onClose();
    } catch {
      toast.error(e.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      detent="medium"
      footer={<Button label={busy ? e.downloading : e.download} icon={DownloadSimpleIcon} variant="primary" loading={busy} onPress={() => void download()} />}
    >
      <View style={{ gap: space[4] }}>
        <Segmented<ExportFormat>
          label={title}
          value={format}
          onChange={setFormat}
          segments={(['xlsx', 'docx', 'pdf'] as const).map((f) => ({ value: f, label: e.formats[f] }))}
        />
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {e.language}
          </Text>
          <Segmented<Locale>
            label={e.language}
            value={language}
            onChange={setLanguage}
            segments={[
              { value: 'en', label: t.m.plans.english },
              { value: 'ar', label: t.m.plans.arabic },
            ]}
          />
        </View>
      </View>
    </Sheet>
  );
}
