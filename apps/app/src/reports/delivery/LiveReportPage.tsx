/**
 * The live link page, /r/[token] (docs/reports-and-sponsor.md section 12.8), for readers outside the
 * organisation: no account and no session, only the approved, frozen version the link was made for,
 * headed by the organisation's logo when the report was approved with one. It opens nothing else in
 * the project. Opening counts, so the page asks once. An expired, revoked or unknown link shows one
 * sentence and nothing else. The page reads in English or Arabic, right to left in Arabic; a report
 * in both languages shows the version in the language chosen.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useMutation } from '@tanstack/react-query';
import { formatDate, interpolate, type Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { brand, radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../../lib/trpc';
import { isolate, personName } from '../../plan/format';
import { Launch } from '../../shell/Launch';
import { useTheme } from '../../theme/ThemeProvider';
import { Card, Segmented, Spinner, Text, useDocumentTitle } from '../../ui';
import { reportChartSvg } from './chartSvg';

type Opened = AppRouterOutputs['liveLink']['open'];
type Shown = Extract<Opened, { available: true }>;
type Version = Shown['versions'][number];
type Block = Version['blocks'][number];

const MAX_WIDTH = 820;

export function LiveReportPage({ token }: { token: string }) {
  const t = useTheme();
  const client = useTRPCClient();
  const open = useMutation({ mutationFn: () => client.liveLink.open.mutate({ token }) });
  // One open for one visit: the page asks once, whatever renders it again.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    open.mutate();
  }, [open]);
  const shown = open.data;
  useDocumentTitle(shown?.available ? (shown.versions.find((v) => v.language === t.locale) ?? shown.versions[0])?.title : null, shown?.organisation ?? null);
  if (open.isIdle || open.isPending) return <Launch />;
  if (!shown?.available) return <Unavailable organisation={shown?.organisation ?? null} failed={open.isError} onRetry={() => open.mutate()} />;
  return <Report shown={shown} />;
}

function Unavailable({ organisation, failed, onRetry }: { organisation: string | null; failed: boolean; onRetry: () => void }) {
  const t = useTheme();
  const w = t.m.reportDelivery.page;
  return (
    <View role="main" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space[6], backgroundColor: t.c.bg }}>
      <View style={{ width: '100%', maxWidth: 520, gap: space[4] }}>
        <LanguageSwitch />
        <Text variant="title2" level={1}>
          {failed ? t.m.common.errorTitle : organisation ? interpolate(w.unavailable, { organisation: isolate(t.locale, organisation) }) : w.unavailableUnknown}
        </Text>
        {failed ? (
          <Text variant="body" tone="link" role="button" onPress={onRetry}>
            {t.m.common.retry}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** The page's language, each named in itself: it also chooses the version of a report in both languages. */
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

function Report({ shown }: { shown: Shown }) {
  const t = useTheme();
  const w = t.m.reportDelivery.page;
  const phone = t.layout === 'phone';
  const version = shown.versions.find((v) => v.language === t.locale) ?? shown.versions[0]!;
  // The report's own language, which a report in one language keeps on a page read in the other.
  const lang = version.language;
  const sections = sectionsOf(version.blocks);
  const approved = interpolate(w.approved, { name: personName(t.locale, shown.approvedBy), date: formatDate(t.locale, shown.approvedOn, 'long') });
  const origin = [shown.project, shown.party].filter(Boolean).map((s) => isolate(t.locale, s!)).join(' · ');
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.c.bg }} contentContainerStyle={{ alignItems: 'center', padding: phone ? space[4] : space[8] }}>
      <View role="main" style={{ width: '100%', maxWidth: MAX_WIDTH, gap: space[5] }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexShrink: 1 }}>
            {shown.logo ? <LogoImage logo={shown.logo} organisation={shown.organisation} /> : null}
            {/* A logo at least twice as wide as it is tall is a wordmark that carries the name already; a mark alone, or no logo, takes the name beside it. */}
            {shown.logo && shown.logo.width >= shown.logo.height * 2 ? null : (
              <Text variant="headline" autoDirection>
                {shown.organisation}
              </Text>
            )}
          </View>
          <LanguageSwitch />
        </View>
        <Card padding={phone ? space[4] : space[6]}>
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" tone="muted">
              {origin}
            </Text>
            <Text variant={phone ? 'title2' : 'title1'} level={1} lang={lang} autoDirection>
              {version.title}
            </Text>
            {version.period ? (
              <Text variant="body" lang={lang}>
                {interpolate(t.m.reportFiles.period, { period: version.period })}
              </Text>
            ) : null}
            <Text variant="footnote" tone="muted">
              {approved}
            </Text>
          </View>
        </Card>
        {sections.map((s, i) => (
          <Card key={i} padding={phone ? space[4] : space[6]}>
            <View style={{ gap: space[4] }}>
              {s.heading ? (
                <Text variant="headline" level={2} lang={lang} autoDirection>
                  {s.heading}
                </Text>
              ) : null}
              {s.blocks.map((b, j) => (
                <BlockView key={j} block={b} lang={lang} />
              ))}
            </View>
          </Card>
        ))}
        <Text variant="footnote" tone="muted" align="center">
          {t.m.exports.preparedWith}
        </Text>
      </View>
    </ScrollView>
  );
}

/** The blocks cut at their headings, as the files are. */
function sectionsOf(blocks: readonly Block[]): { heading: string | null; blocks: Block[] }[] {
  const out: { heading: string | null; blocks: Block[] }[] = [];
  for (const b of blocks) {
    if (b.type === 'heading') out.push({ heading: b.text, blocks: [] });
    else if (out.length === 0) out.push({ heading: null, blocks: [b] });
    else out[out.length - 1]!.blocks.push(b);
  }
  return out.filter((s) => s.heading || s.blocks.length > 0);
}

function LogoImage({ logo, organisation }: { logo: NonNullable<Shown['logo']>; organisation: string }) {
  const t = useTheme();
  const scale = Math.min(40 / logo.height, 200 / logo.width, 1);
  return (
    <View style={{ padding: space[2], borderRadius: radius.s, backgroundColor: brand.white }}>
      <Image
        source={{ uri: logo.uri }}
        accessibilityLabel={interpolate(t.m.reportDelivery.page.logo, { organisation: isolate(t.locale, organisation) })}
        style={{ width: Math.round(logo.width * scale), height: Math.round(logo.height * scale) }}
      />
    </View>
  );
}

function BlockView({ block, lang }: { block: Block; lang: Locale }) {
  const t = useTheme();
  switch (block.type) {
    case 'heading':
      return null;
    case 'paragraph':
      return (
        <Text variant="body" lang={lang} autoDirection>
          {block.text}
        </Text>
      );
    case 'list':
      return (
        <View role="list" style={{ gap: space[2] }}>
          {block.items.map((item, i) => (
            <View key={i} role="listitem" style={{ flexDirection: 'row', gap: space[2] }}>
              <Text variant="body" tone="muted" aria-hidden>
                •
              </Text>
              <Text variant="body" lang={lang} autoDirection style={{ flex: 1 }}>
                {item}
              </Text>
            </View>
          ))}
        </View>
      );
    case 'figures':
      return (
        <View style={{ gap: space[3] }}>
          {block.figures.map((f, i) => (
            <View key={i} style={{ gap: 2 }}>
              <Line label={f.label} lang={lang}>
                <Text variant="body" weight="600" lang={lang} autoDirection>
                  {f.value}
                </Text>
              </Line>
              {f.edited ? (
                <Text variant="footnote" tone="muted" lang={lang}>
                  {interpolate(t.m.reportFiles.editedNote, { name: f.edited.by, value: f.edited.computed })}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View style={{ gap: space[2] }}>
          {block.rows.map((row, i) => (
            <View key={i} style={{ gap: space[1], padding: space[3], borderRadius: radius.s, backgroundColor: t.c.fill }}>
              <Text variant="body" weight="600" lang={lang} autoDirection>
                {row[0] ?? ''}
              </Text>
              {row.slice(1).map((cell, j) =>
                cell ? (
                  <Line key={j} label={block.header[j + 1] ?? ''} lang={lang}>
                    <Text variant="footnote" lang={lang} autoDirection>
                      {cell}
                    </Text>
                  </Line>
                ) : null,
              )}
            </View>
          ))}
        </View>
      );
    case 'chart':
      return <ChartView chart={block.chart} lang={lang} />;
  }
}

/** A label and its value on one line, the value in its own direction. */
function Line({ label, lang, children }: { label: string; lang: Locale; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space[2] }}>
      <Text variant="footnote" tone="muted" lang={lang}>
        {`${label}:`}
      </Text>
      {children}
    </View>
  );
}

/** The chart drawn at the width the page gives it, on white as in the report's files, named by its text equivalent. */
function ChartView({ chart, lang }: { chart: Extract<Block, { type: 'chart' }>['chart']; lang: Locale }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.floor(e.nativeEvent.layout.width));
  const drawn = width > 0 ? reportChartSvg(chart, width - 2 * space[3], lang) : null;
  return (
    <View onLayout={onLayout} style={{ gap: space[2] }}>
      <View role="img" aria-label={chart.alt} style={{ padding: space[3], borderRadius: radius.s, backgroundColor: brand.white, borderWidth: 1, borderColor: t.c.line, minHeight: 80 }}>
        {drawn ? (
          <View aria-hidden>
            <SvgXml xml={drawn.svg} width={drawn.width} height={drawn.height} />
          </View>
        ) : (
          <Spinner />
        )}
      </View>
      <Text variant="footnote" tone="muted" lang={lang} autoDirection>
        {chart.alt}
      </Text>
    </View>
  );
}
