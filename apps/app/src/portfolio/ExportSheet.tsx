/**
 * Export the portfolio «تصدير المحفظة» (docs/closure-and-portfolio.md section 6.7; decision E131):
 * Excel or PDF, in English or Arabic, one row per project with its counts, headed "Internal". It holds
 * no person's name, no entry's title and no amount of money. The file comes from a link signed a moment
 * ago, valid for five minutes.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import type { Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Segmented, Sheet, Text, useToast } from '../ui';
import { DownloadSimpleIcon } from '../ui/icons';

export function PortfolioExportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const e = t.m.portfolio.export;
  const phone = t.layout === 'phone';
  const [format, setFormat] = useState<'xlsx' | 'pdf'>('xlsx');
  const [language, setLanguage] = useState<Locale>(t.locale);
  const link = useMutation(
    trpc.portfolio.exportLink.mutationOptions({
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
      title={e.title}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={link.isPending ? e.preparing : e.go}
            icon={DownloadSimpleIcon}
            variant="primary"
            loading={link.isPending}
            block={phone}
            onPress={() => link.mutate({ format, language })}
          />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <Text variant="body" tone="muted">
          {e.body}
        </Text>
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {e.format}
          </Text>
          <Segmented
            label={e.format}
            value={format}
            segments={[
              { value: 'xlsx', label: e.excel },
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
      </View>
    </Sheet>
  );
}
