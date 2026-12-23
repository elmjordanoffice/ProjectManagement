import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTheme } from '../../theme/ThemeProvider';
import { PressLink, Tag, Text } from '../../ui';

export type Citation = AppRouterOutputs['reading']['items'][number]['citations'][number];
/** What a passage shows: a citation, or a passage a suggestion quotes or code found, which carry no citation of their own. */
type Quoted = Omit<Citation, 'citationId'>;

/** Splits a passage around the quoted span, so the quote can be marked. Falls back to finding the words when offsets drift. */
function parts(c: Quoted): [string, string, string] {
  const exact = c.passageText.slice(c.start, c.end) === c.quote;
  const at = exact ? c.start : c.passageText.indexOf(c.quote);
  if (at < 0) return [c.passageText, '', ''];
  return [c.passageText.slice(0, at), c.passageText.slice(at, at + c.quote.length), c.passageText.slice(at + c.quote.length)];
}

/**
 * A cited passage: where it is (clause, page, document) and its text, with the quoted words marked
 * by a soft band and an underline, never by colour alone. Opens the document at that passage.
 */
export function Passage({ citation }: { citation: Quoted }) {
  const t = useTheme();
  const [before, quote, after] = parts(citation);
  const lang = citation.language;
  const where = citation.clauseRef ? interpolate(t.m.documents.clause, { ref: citation.clauseRef }) : t.m.documents.opening;
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
        <Tag label={where} />
        <Text variant="caption" tone="muted" autoDirection numberOfLines={1} style={{ flexShrink: 1 }}>
          {`${citation.documentTitle} · ${interpolate(t.m.documents.page, { page: citation.page })}`}
        </Text>
      </View>
      <Text variant="body" lang={lang} selectable style={{ lineHeight: lang === 'ar' ? 30 : 25 }}>
        {before}
        {quote ? (
          <Text
            variant="body"
            lang={lang}
            weight="500"
            style={{ backgroundColor: t.c.fill, textDecorationLine: 'underline', borderRadius: radius.xs }}
          >
            {quote}
          </Text>
        ) : null}
        {after}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        <PressLink
          href={`/plan/documents/${citation.documentId}?passage=${citation.passageId}`}
          aria-label={`${t.m.review.openInDocument}: ${where}, ${citation.documentTitle}`}
          style={{ minHeight: t.touch ? 44 : 32, justifyContent: 'center' }}
        >
          <Text variant="footnote" tone="link" weight="500">
            {t.m.review.openInDocument}
          </Text>
        </PressLink>
      </View>
    </View>
  );
}

/** The passages behind a fact, an issue or a question, separated by hairlines. */
export function PassageList({ citations }: { citations: Citation[] }) {
  const t = useTheme();
  return (
    <View role="list" style={{ gap: space[4] }}>
      {citations.map((c, i) => (
        <View
          key={`${c.passageId}-${c.start}-${i}`}
          role="listitem"
          style={{ paddingTop: i === 0 ? 0 : space[4], borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.c.cardEdge }}
        >
          <Passage citation={c} />
        </View>
      ))}
    </View>
  );
}
