/**
 * Organisation settings «إعدادات المؤسسة» (docs/reports-and-sponsor.md sections 3 and 12.6): a sheet
 * from the account menu for the organisation's owners and admins, who need no project role. It holds
 * the report templates (Word and PowerPoint files with named fields, checked when uploaded, each
 * listed with the fields it fills, replaced or removed) and the organisation's logo. A refused file is
 * named with every reason, in words. Project managers pick a template when they export a report.
 */
import { useState, type ReactNode } from 'react';
import { Image, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { formatDate, interpolate } from '@almodeer/i18n';
import { brand, radius, space } from '@almodeer/tokens';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { API_URL } from '../lib/config';
import { pickDocument } from '../lib/files';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { isolate, personName } from '../plan/format';
import { LOGO_FILE_TYPES, TEMPLATE_FILE_TYPES, deliveryErrorText, uploadOrganisationFile, useRefreshDelivery, type UploadOutcome } from '../reports/delivery/data';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, Divider, ErrorState, MoreActions, Segmented, Sheet, Skeleton, Tag, Text, useToast } from '../ui';
import { ArrowsClockwiseIcon, FileArrowUpIcon, TrashIcon } from '../ui/icons';

type Refusal = { file: string; reasons: string[] } | null;

export function OrganisationSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const o = t.m.reportDelivery.organisation;
  const trpc = useTRPC();
  const settings = useQuery(trpc.organisation.settings.queryOptions(undefined, { enabled: open }));
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={o.title}
      description={settings.data ? interpolate(o.body, { organisation: isolate(t.locale, settings.data.organisation) }) : undefined}
      width={720}
      detent="full"
    >
      {settings.isPending ? (
        <View style={{ gap: space[3] }}>
          <Skeleton height={120} />
          <Skeleton height={80} />
        </View>
      ) : !settings.data ? (
        <ErrorState message={deliveryErrorText(t, settings.error)} onRetry={() => void settings.refetch()} />
      ) : (
        <View style={{ gap: space[5] }}>
          <Templates templates={settings.data.templates} />
          {t.layout === 'phone' ? <Divider /> : null}
          <Logo logo={settings.data.logo} organisation={settings.data.organisation} />
        </View>
      )}
    </Sheet>
  );
}

/**
 * One section of the sheet: a card of its own on wider screens; on a phone, where the sheet is itself
 * the card, the section sits on it with no card of its own (docs/redesign.md section 4.4).
 */
function Section({ children }: { children: ReactNode }) {
  const t = useTheme();
  if (t.layout === 'phone') return <View>{children}</View>;
  return <Card padding={space[5]}>{children}</Card>;
}

type Settings = AppRouterOutputs['organisation']['settings'];
type Template = Settings['templates'][number];

/** Why an upload failed, in the person's language, or null when it was saved. */
function refusalOf(t: ReturnType<typeof useTheme>, file: string, outcome: UploadOutcome, failed: string): Refusal {
  if (outcome.ok) return null;
  if (outcome.reasons) return { file, reasons: outcome.reasons[t.locale] };
  return { file, reasons: [outcome.error === 'too_large' ? t.m.reportFiles.templates.tooLarge : outcome.error === 'not_allowed' ? t.m.reportDelivery.organisation.adminsOnly : failed] };
}

function RefusedFile({ title, reasons }: { title: string; reasons: string[] }) {
  const t = useTheme();
  return (
    <View role="alert" style={{ gap: space[1], padding: space[3], borderRadius: radius.s, borderWidth: 1, borderColor: t.c.red, backgroundColor: t.c.surface }}>
      <Text variant="footnote" weight="600" tone="danger">
        {title}
      </Text>
      {reasons.map((r) => (
        <Text key={r} variant="footnote" tone="primary">
          {r}
        </Text>
      ))}
    </View>
  );
}

function Templates({ templates }: { templates: Template[] }) {
  const t = useTheme();
  const w = t.m.reportDelivery.organisation.templates;
  const toast = useToast();
  const refresh = useRefreshDelivery();
  const [language, setLanguage] = useState<'en' | 'ar'>(t.locale);
  const [busy, setBusy] = useState<string | null>(null);
  const [refused, setRefused] = useState<Refusal>(null);
  const [removing, setRemoving] = useState<Template | null>(null);

  /** Uploads a template, in place of `replaces` when given. */
  const upload = async (replaces: Template | null) => {
    const picked = await pickDocument(TEMPLATE_FILE_TYPES);
    if (!picked) return;
    setBusy(replaces?.id ?? 'new');
    setRefused(null);
    const own = replaces && replaces.language !== 'both' ? replaces.language : language;
    const outcome = await uploadOrganisationFile('templates', picked, { language: own, ...(replaces ? { replaces: replaces.id } : {}) });
    setBusy(null);
    const refusal = refusalOf(t, picked.name, outcome, w.failed);
    if (refusal) {
      setRefused(refusal);
      return;
    }
    toast.success(replaces ? interpolate(w.replaced, { name: replaces.name }) : interpolate(w.uploaded, { name: outcome.ok && outcome.name ? outcome.name : picked.name }));
    await refresh();
  };

  return (
    <Section>
      <View style={{ gap: space[4] }} testID="report-templates">
        <View style={{ gap: space[1] }}>
          <Text variant="title2" level={2}>
            {w.title}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.body}
          </Text>
        </View>
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {w.language}
          </Text>
          <Segmented<'en' | 'ar'>
            label={w.language}
            value={language}
            onChange={setLanguage}
            segments={[
              { value: 'en', label: w.languages.en },
              { value: 'ar', label: w.languages.ar },
            ]}
          />
          <Text variant="footnote" tone="muted">
            {w.languageHelp}
          </Text>
        </View>
        <Button label={busy === 'new' ? w.checking : w.upload} icon={FileArrowUpIcon} variant="primary" loading={busy === 'new'} onPress={() => void upload(null)} />
        {refused ? <RefusedFile title={interpolate(w.refusedTitle, { file: refused.file })} reasons={refused.reasons} /> : null}
        {templates.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {w.none}
          </Text>
        ) : (
          <View role="list" aria-label={w.title} style={{ gap: space[3] }}>
            {templates.map((tpl, i) => (
              <View key={tpl.id} role="listitem" style={{ gap: space[3] }}>
                {i > 0 ? <Divider /> : null}
                <View style={{ gap: space[1] }}>
                  <Text variant="headline" level={3} autoDirection>
                    {tpl.name}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {`${w.kind[tpl.type]} · ${w.languages[tpl.language]}`}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {interpolate(w.uploadedBy, { name: personName(t.locale, tpl.uploadedBy), date: formatDate(t.locale, tpl.uploadedOn, 'long') })}
                  </Text>
                </View>
                <View style={{ gap: space[2] }}>
                  <Text variant="footnote" weight="600">
                    {w.fields}
                  </Text>
                  <View role="list" aria-label={`${w.fields}: ${tpl.name}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
                    {tpl.fields.map((f) => (
                      <View key={f} role="listitem">
                        <Tag label={`{{${f}}}`} lang="en" outline />
                      </View>
                    ))}
                  </View>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                  <Button
                    label={busy === tpl.id ? w.checking : w.replace}
                    aria-label={interpolate(w.replaceLabel, { name: tpl.name })}
                    icon={ArrowsClockwiseIcon}
                    size="small"
                    loading={busy === tpl.id}
                    onPress={() => void upload(tpl)}
                  />
                  {/* Removing is destructive: it sits in the template's "⋯" menu, in red, and asks to be confirmed. */}
                  <MoreActions label={interpolate(w.more, { name: tpl.name })} actions={[{ key: 'remove', label: interpolate(w.removeLabel, { name: tpl.name }), icon: TrashIcon, destructive: true, onPress: () => setRemoving(tpl) }]} />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
      {removing ? <RemoveTemplate template={removing} onClose={() => setRemoving(null)} /> : null}
    </Section>
  );
}

function RemoveTemplate({ template, onClose }: { template: Template; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reportDelivery.organisation.templates;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshDelivery();
  const phone = t.layout === 'phone';
  const remove = useMutation({
    mutationFn: () => client.organisation.removeTemplate.mutate({ id: template.id, version: template.version }),
    onSuccess: async () => {
      toast.success(interpolate(w.removed, { name: template.name }));
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(deliveryErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.removeTitle, { name: template.name })}
      description={w.removeBody}
      width={440}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.remove} variant="destructive" loading={remove.isPending} block={phone} onPress={() => remove.mutate()} />
        </>
      }
    />
  );
}

function Logo({ logo, organisation }: { logo: Settings['logo']; organisation: string }) {
  const t = useTheme();
  const w = t.m.reportDelivery.organisation.logo;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshDelivery();
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<Refusal>(null);
  const [removing, setRemoving] = useState(false);
  const upload = async () => {
    const picked = await pickDocument(LOGO_FILE_TYPES);
    if (!picked) return;
    setBusy(true);
    setRefused(null);
    const outcome = await uploadOrganisationFile('logo', picked);
    setBusy(false);
    const refusal = refusalOf(t, picked.name, outcome, w.failed);
    if (refusal) {
      setRefused(refusal);
      return;
    }
    toast.success(w.uploaded);
    await refresh();
  };
  const remove = useMutation({
    mutationFn: () => client.organisation.removeLogo.mutate(),
    onSuccess: async () => {
      toast.success(w.removed);
      await refresh();
    },
    onError: (e) => toast.error(deliveryErrorText(t, e)),
  });
  // Shown at most 48 high and 240 wide, in its own proportions.
  const scale = logo ? Math.min(48 / logo.height, 240 / logo.width, 1) : 1;
  return (
    <Section>
      <View style={{ gap: space[4] }} testID="organisation-logo">
        <View style={{ gap: space[1] }}>
          <Text variant="title2" level={2}>
            {w.title}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.body}
          </Text>
        </View>
        {logo ? (
          <View style={{ alignSelf: 'flex-start', padding: space[3], borderRadius: radius.s, backgroundColor: brand.white, borderWidth: 1, borderColor: t.c.line }}>
            <Image
              source={{ uri: `${API_URL}${logo.url}` }}
              accessibilityLabel={interpolate(w.alt, { organisation: isolate(t.locale, organisation) })}
              style={{ width: Math.round(logo.width * scale), height: Math.round(logo.height * scale) }}
            />
          </View>
        ) : (
          <Text variant="footnote" tone="muted">
            {w.none}
          </Text>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={logo ? w.replace : w.upload} icon={FileArrowUpIcon} loading={busy} onPress={() => void upload()} />
          {logo ? <MoreActions label={w.more} actions={[{ key: 'remove', label: w.remove, icon: TrashIcon, destructive: true, onPress: () => setRemoving(true) }]} /> : null}
        </View>
        <ConfirmDialog
          open={removing}
          title={w.removeTitle}
          body={w.removeBody}
          confirmLabel={w.remove}
          destructive
          busy={remove.isPending}
          onConfirm={() => remove.mutate(undefined, { onSettled: () => setRemoving(false) })}
          onCancel={() => setRemoving(false)}
        />
        {refused ? <RefusedFile title={interpolate(w.refusedTitle, { file: refused.file })} reasons={refused.reasons} /> : null}
      </View>
    </Section>
  );
}
