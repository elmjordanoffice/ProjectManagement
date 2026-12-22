/**
 * Exporting an approved report (docs/reports-and-sponsor.md section 12.7): PDF, Word or PowerPoint,
 * in English, Arabic or both side by side, in Almodeer's own layout or one of the organisation's
 * templates offered for the format, the language and the report's audience. The file is made on the
 * server from the report's frozen, approved content, and downloaded from a link signed for five
 * minutes. A report page mounts it with the report's id.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import type { ReportFormat, ReportLanguage } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { errorCode, useTRPC, useTRPCClient } from '../../lib/trpc';
import { Notice } from '../../plans/Bits';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, ErrorState, RadioGroup, Segmented, Sheet, Skeleton, Text, useToast } from '../../ui';
import { DownloadSimpleIcon } from '../../ui/icons';
import { deliveryErrorText } from './data';
import { templateLabel, templatesFor, titleIn } from './words';

const OWN = 'own';

export function ReportExportSheet({ reportId, onClose }: { reportId: string; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reportDelivery.export;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const options = useQuery(trpc.reportDelivery.exportOptions.queryOptions({ id: reportId }));
  const [format, setFormat] = useState<ReportFormat>('pdf');
  const [language, setLanguage] = useState<ReportLanguage | null>(null);
  const [template, setTemplate] = useState<string | null>(null);
  const data = options.data;
  const chosenLanguage: ReportLanguage = language ?? (data ? (data.languages.includes(t.locale) ? t.locale : data.languages[0]!) : t.locale);
  const offered = data ? templatesFor(data.templates, { format, language: chosenLanguage }, data.preparedWith) : [];
  // The template chosen while it is still offered; at first, the one the report was prepared with.
  const chosen = template === OWN ? null : (offered.find((o) => o.id === (template ?? data?.preparedWith))?.id ?? null);

  const download = useMutation({
    meta: asksForFile,
    mutationFn: async () => {
      const { url } = await client.reportDelivery.exportLink.mutate({ id: reportId, format, language: chosenLanguage, template: chosen });
      await openFileLink(url);
    },
    onSuccess: onClose,
    onError: (e) => toast.error(errorCode(e) ? deliveryErrorText(t, e) : w.failed),
  });

  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.title, { title: data ? titleIn(t.locale, data) : '' })}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={download.isPending ? w.preparing : w.download}
            icon={DownloadSimpleIcon}
            variant="primary"
            loading={download.isPending}
            disabled={!data?.approved}
            block={phone}
            onPress={() => download.mutate()}
          />
        </>
      }
    >
      {options.isPending ? (
        <View style={{ gap: space[3] }}>
          <Skeleton height={36} />
          <Skeleton height={36} />
        </View>
      ) : !data ? (
        <ErrorState onRetry={() => void options.refetch()} detail={options.error?.message} />
      ) : (
        <View style={{ gap: space[5] }}>
          {data.approved ? null : <Notice tone="warning">{t.m.reportDelivery.errors.notApproved}</Notice>}
          {data.audience === 'client' ? <Notice>{w.clientNote}</Notice> : null}
          <Field label={w.format}>
            <Segmented<ReportFormat>
              label={w.format}
              value={format}
              onChange={setFormat}
              segments={(['pdf', 'docx', 'pptx'] as const).map((f) => ({ value: f, label: w.formats[f] }))}
            />
          </Field>
          {data.languages.length > 1 ? (
            <Field label={w.language}>
              <Segmented<ReportLanguage> label={w.language} value={chosenLanguage} onChange={setLanguage} segments={data.languages.map((l) => ({ value: l, label: w.languages[l] }))} />
            </Field>
          ) : (
            <View style={{ gap: space[1] }}>
              <Text variant="footnote" weight="600">
                {w.language}
              </Text>
              <Text variant="body">{w.languages[chosenLanguage]}</Text>
            </View>
          )}
          {offered.length > 0 ? (
            <View style={{ gap: space[2] }}>
              <RadioGroup<string>
                label={w.template}
                value={chosen ?? OWN}
                onChange={setTemplate}
                options={[{ value: OWN, label: w.ownLayout }, ...offered.map((o) => ({ value: o.id, label: templateLabel(t.locale, t.m, o) }))]}
              />
              {format === 'pdf' && chosen ? (
                <Text variant="footnote" tone="muted">
                  {w.pdfWithTemplate}
                </Text>
              ) : null}
            </View>
          ) : (
            <View style={{ gap: space[1] }}>
              <Text variant="footnote" weight="600">
                {w.template}
              </Text>
              <Text variant="footnote" tone="muted">
                {data.templates.length > 0 ? w.noTemplate : w.ownLayout}
              </Text>
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      {children}
    </View>
  );
}
