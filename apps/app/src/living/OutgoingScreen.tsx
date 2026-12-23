import { Platform, View } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Text, domProps } from '../ui';
import type { OutgoingPage } from './data';

type Doc = OutgoingPage['doc'];
type Block = Doc['sections'][number]['blocks'][number];

/** The document as code laid it out for export, in its own language and direction. Composed by code, so in ink. */
export function DocumentBody({ doc }: { doc: Doc }) {
  const t = useTheme();
  const lang = doc.language;
  return (
    <Card padding={t.layout === 'phone' ? space[5] : space[8]}>
      <View style={{ gap: space[5] }} {...domProps({ lang, dir: lang === 'ar' ? 'rtl' : 'ltr' })}>
        <View style={{ gap: space[2] }}>
          <Text variant="title1" level={2} lang={lang}>
            {doc.title}
          </Text>
          {doc.meta.map((line, i) => (
            <Text key={`${line}-${i}`} variant="footnote" tone="muted" lang={lang}>
              {line}
            </Text>
          ))}
        </View>
        {doc.sections.map((s, i) => (
          <View key={`${s.heading}-${i}`} style={{ gap: space[3] }}>
            {s.heading ? (
              <Text variant="headline" level={3} lang={lang}>
                {s.heading}
              </Text>
            ) : null}
            {s.blocks.map((b, j) => (
              <BlockView key={j} block={b} lang={lang} />
            ))}
          </View>
        ))}
        {doc.footer ? (
          <Text variant="caption" tone="muted" lang={lang} style={{ paddingTop: space[3], borderTopWidth: 1, borderTopColor: t.c.line }}>
            {doc.footer}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

function BlockView({ block: b, lang }: { block: Block; lang: Locale }) {
  const t = useTheme();
  // The document keeps its own language's alignment: an English request read in the Arabic interface
  // still starts on the left. On the web each line still finds its own direction, for a quote in the
  // other language, so the start side is named outright there. Native text swaps left and right in a
  // right-to-left interface, so there the document's writing direction sets its start instead.
  const start = Platform.OS === 'web' ? ({ textAlign: lang === 'ar' ? 'right' : 'left' } as const) : ({ writingDirection: lang === 'ar' ? 'rtl' : 'ltr' } as const);
  switch (b.type) {
    case 'paragraph':
      return (
        <View style={{ gap: 2 }}>
          <Text variant="body" autoDirection selectable style={start}>
            {b.text}
          </Text>
          {b.sources ? (
            <Text variant="caption" tone="muted" autoDirection style={start}>
              {b.sources}
            </Text>
          ) : null}
        </View>
      );
    case 'list':
      return (
        <View role="list" style={{ gap: space[1] }}>
          {b.items.map((item, i) => (
            <View key={i} role="listitem" style={{ flexDirection: 'row', gap: space[2] }}>
              <Text variant="body" aria-hidden>
                •
              </Text>
              <View style={{ flex: 1 }}>
                <Text variant="body" autoDirection style={start}>
                  {item.text}
                </Text>
                {item.sources ? (
                  <Text variant="caption" tone="muted" autoDirection style={start}>
                    {item.sources}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      );
    case 'note':
      return (
        <View style={{ padding: space[3], borderRadius: radius.s, backgroundColor: t.c.surface }}>
          <Text variant="footnote" lang={lang} autoDirection style={start}>
            {b.text}
          </Text>
        </View>
      );
    case 'fields':
      return (
        <View style={{ borderTopWidth: 1, borderTopColor: t.c.line }}>
          {b.rows.map((r, i) => (
            <View key={`${r.label}-${i}`} style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: t.layout === 'phone' ? 2 : space[4], paddingVertical: space[2], borderBottomWidth: 1, borderBottomColor: t.c.line }}>
              {/* Shares of the row rather than a fixed label width: an amount cannot wrap, so the value needs the larger share in a narrow card. */}
              <Text variant="footnote" tone="muted" lang={lang} style={t.layout === 'phone' ? undefined : { flex: 2 }}>
                {r.label}
              </Text>
              <Text variant="body" weight="500" autoDirection tabular style={[{ flex: t.layout === 'phone' ? undefined : 3 }, start]}>
                {r.value}
              </Text>
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View role="table" style={{ borderWidth: 1, borderColor: t.c.line, borderRadius: radius.s, overflow: 'hidden' }}>
          <View role="row" style={{ flexDirection: 'row', backgroundColor: t.c.surface }}>
            {b.header.map((h, i) => (
              <Text key={i} role="columnheader" variant="footnote" weight="600" lang={lang} style={{ flex: 1, padding: space[2] }}>
                {h}
              </Text>
            ))}
          </View>
          {b.rows.map((row, i) => (
            <View key={i} role="row" style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: t.c.line }}>
              {row.map((cell, j) => (
                <Text key={j} role="cell" variant="footnote" autoDirection style={[{ flex: 1, padding: space[2] }, start]}>
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );
    case 'visual':
      return (
        <Text variant="footnote" tone="muted" lang={lang} autoDirection style={start}>
          {b.alt}
        </Text>
      );
    case 'signatures':
      return (
        <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[5] }}>
          {b.parties.map((p, i) => (
            <View key={`${p.heading}-${i}`} style={{ flex: 1, gap: space[3] }}>
              <Text variant="footnote" weight="600" lang={lang}>
                {p.heading}
              </Text>
              {p.lines.map((line, j) => (
                <View key={j} style={{ gap: space[1] }}>
                  <View style={{ height: space[6], borderBottomWidth: 1, borderBottomColor: t.c.controlLine }} />
                  <Text variant="caption" tone="muted" lang={lang}>
                    {line}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
  }
}
