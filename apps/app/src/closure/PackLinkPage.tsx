/**
 * The pack link, /p/[token] (docs/closure-and-portfolio.md section 4.6), for whoever holds it, with no account
 * and no session: "What was handed over to us?" answered first ("Handover and acceptance from Sarab Systems to
 * Qamar Health Cluster."), who approved it and that this is the version that was sent and does not change, the
 * pack as PDF, each item to download through a link signed for five minutes, and the document itself. Opening
 * counts, so the page asks once. An expired, revoked or unknown link keeps the live page's header (the
 * organisation and the language) over an icon tile and one sentence naming the organisation. The pack's PDF is
 * one download, its language chosen beside it. The page reads in English or Arabic, right to left in Arabic.
 */
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { formatDate, interpolate, isolate, packItemShownKind, packItemShownName, setApart, wholeName, type Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { corner, radius, space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { useTRPCClient } from '../lib/trpc';
import { personName } from '../plan/format';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Icon, Segmented, Skeleton, Text, useDocumentTitle, useToast } from '../ui';
import { DownloadSimpleIcon, LinkBreakIcon } from '../ui/icons';
import { DocumentView } from './DocumentView';

type Opened = AppRouterOutputs['closurePack']['openLink'];
type Shown = Extract<Opened, { available: true }>;

const MAX_WIDTH = 820;

export function PackLinkPage({ token }: { token: string }) {
  const t = useTheme();
  const client = useTRPCClient();
  const open = useMutation({ mutationFn: () => client.closurePack.openLink.mutate({ token }) });
  // One opening for one visit: the page asks once, whatever renders it again.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    open.mutate();
  }, [open]);
  const shown = open.data;
  useDocumentTitle(shown?.available ? t.m.closure.document.heading : null, shown?.organisation ?? null);
  if (open.isIdle || open.isPending) return <Loading />;
  if (!shown?.available) return <Unavailable organisation={shown?.organisation ?? null} failed={open.isError} onRetry={() => open.mutate()} />;
  return <Pack shown={shown} />;
}

function Loading() {
  const t = useTheme();
  return (
    <View role="main" aria-label={t.m.closure.linkPage.loading} style={{ flex: 1, alignItems: 'center', padding: space[6], backgroundColor: t.c.bg }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, gap: space[4] }}>
        <Skeleton height={32} width="60%" />
        <Skeleton height={18} width="80%" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={56} />
        ))}
      </View>
    </View>
  );
}

function LanguageSwitch() {
  const t = useTheme();
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <Segmented<Locale>
        label={t.m.reportDelivery.page.version}
        value={t.locale}
        onChange={t.setLocale}
        segments={[
          { value: 'en', label: 'English', lang: 'en' },
          { value: 'ar', label: 'العربية', lang: 'ar' },
        ]}
      />
    </View>
  );
}

/** The live page's header: the organisation that handed the pack over, and the page's language. */
function Header({ organisation }: { organisation: string | null }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[3] }}>
      {organisation ? (
        <Text variant="headline" autoDirection>
          {organisation}
        </Text>
      ) : (
        <View />
      )}
      <LanguageSwitch />
    </View>
  );
}

function Unavailable({ organisation, failed, onRetry }: { organisation: string | null; failed: boolean; onRetry: () => void }) {
  const t = useTheme();
  const w = t.m.reportDelivery.page;
  const phone = t.layout === 'phone';
  // The organisation's name stays whole on one line, set apart in an Arabic sentence.
  const org = organisation ? (t.locale === 'ar' ? isolate(wholeName(organisation)) : wholeName(organisation)) : null;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.c.bg }} contentContainerStyle={{ alignItems: 'center', padding: phone ? space[4] : space[8] }}>
      <View role="main" style={{ width: '100%', maxWidth: MAX_WIDTH, gap: space[5] }}>
        <Header organisation={organisation} />
        <Card padding={phone ? space[5] : space[8]}>
          <View style={{ alignItems: 'center', gap: space[4] }}>
            <View style={{ width: 72, height: 72, borderRadius: radius.l, ...corner, backgroundColor: t.c.card, borderWidth: 1, borderColor: t.c.cardEdge, alignItems: 'center', justifyContent: 'center' }}>
              <Icon icon={LinkBreakIcon} size={32} color={t.c.inkMuted} />
            </View>
            <Text variant="title2" level={1} align="center" testID="pack-link-unavailable">
              {failed ? t.m.common.errorTitle : org ? interpolate(w.unavailable, { organisation: org }) : w.unavailableUnknown}
            </Text>
            {failed ? <Button label={t.m.common.retry} variant="primary" onPress={onRetry} /> : null}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

/**
 * The pack's PDF as one download, with its language chosen beside it when it was approved in more than one:
 * English, Arabic, or both side by side.
 */
export function PackPdf({ files, onDownload }: { files: readonly { language: 'en' | 'ar' | 'both'; url: string }[]; onDownload: (url: string) => void }) {
  const t = useTheme();
  const w = t.m.closure;
  const first = files.find((f) => f.language === t.locale) ?? files[0];
  const [language, setLanguage] = useState<'en' | 'ar' | 'both'>(first?.language ?? 'en');
  const file = files.find((f) => f.language === language) ?? first;
  if (!file) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
      {files.length > 1 ? (
        <Segmented<'en' | 'ar' | 'both'> label={w.export.language} value={language} onChange={setLanguage} segments={files.map((f) => ({ value: f.language, label: w.export.languages[f.language] }))} />
      ) : null}
      <Button label={w.linkPage.pdfOne} icon={DownloadSimpleIcon} size="small" onPress={() => onDownload(file.url)} />
    </View>
  );
}

function Pack({ shown }: { shown: Shown }) {
  const t = useTheme();
  const w = t.m.closure.linkPage;
  const toast = useToast();
  const phone = t.layout === 'phone';
  const own = (s: string) => (t.locale === 'ar' ? setApart(s) : s);
  const [language, setLanguage] = useState<'en' | 'ar'>(shown.documents.some((d) => d.language === t.locale) ? t.locale : (shown.documents[0]!.language as 'en' | 'ar'));
  // The pack's own language follows the page's where it has both.
  const doc = shown.documents.find((d) => d.language === (shown.documents.length > 1 ? t.locale : language)) ?? shown.documents[0]!;
  const download = (url: string) => void openFileLink(url).catch(() => toast.error(t.m.closure.errors.generic));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.c.bg }} contentContainerStyle={{ alignItems: 'center', padding: phone ? space[4] : space[8] }}>
      <View role="main" style={{ width: '100%', maxWidth: MAX_WIDTH, gap: space[5] }}>
        <Header organisation={shown.organisation} />
        <Card padding={phone ? space[4] : space[6]}>
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" tone="muted">
              {w.question}
            </Text>
            <Text variant={phone ? 'title2' : 'title1'} level={1}>
              {interpolate(w.title, { org: own(shown.organisation), party: own(shown.party) })}
            </Text>
            <Text variant="body">{interpolate(w.approved, { name: personName(t.locale, shown.approvedBy), date: formatDate(t.locale, shown.approvedOn, 'long') })}</Text>
            <Text variant="footnote" tone="muted">
              {interpolate(w.expires, { date: formatDate(t.locale, shown.expiresOn, 'long') })}
            </Text>
            <View style={{ marginTop: space[2] }}>
              <PackPdf files={shown.files} onDownload={download} />
            </View>
          </View>
        </Card>
        <Card padding={phone ? space[4] : space[6]}>
          <View style={{ gap: space[3] }}>
            <Text variant="headline" level={2}>
              {w.items}
            </Text>
            <View role="list" style={{ gap: space[2] }}>
              {shown.items.map((i) => {
                const name = i.description && (i.contentType ?? '').startsWith('image/') ? i.description : packItemShownName(t.locale, { type: i.type, title: i.title, kind: i.kind, label: i.label });
                return (
                  <View key={i.id} role="listitem" style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', minHeight: 44 }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body" autoDirection>
                        {name}
                      </Text>
                      <Text variant="footnote" tone="muted">
                        {`${packItemShownKind(t.locale, { type: i.type, kind: i.kind })} · ${formatDate(t.locale, i.datedOn, 'medium')}`}
                      </Text>
                    </View>
                    <Button label={w.downloadShort} aria-label={interpolate(w.download, { title: name })} icon={DownloadSimpleIcon} size="small" onPress={() => download(i.url)} />
                  </View>
                );
              })}
            </View>
          </View>
        </Card>
        {shown.documents.length > 1 ? null : (
          <View style={{ alignSelf: 'flex-start' }}>
            <Segmented<'en' | 'ar'> label={t.m.closure.export.language} value={language} onChange={setLanguage} segments={shown.documents.map((d) => ({ value: d.language as 'en' | 'ar', label: d.language === 'ar' ? 'العربية' : 'English', lang: d.language as 'en' | 'ar' }))} />
          </View>
        )}
        <DocumentView doc={doc} pack={null} />
        <Text variant="footnote" tone="muted" align="center">
          {t.m.exports.preparedWith}
        </Text>
      </View>
    </ScrollView>
  );
}
