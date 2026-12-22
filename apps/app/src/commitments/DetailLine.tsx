/**
 * A muted line of details joined with a middle dot. A part marked late is the one thing in red,
 * so a line about an overdue commitment says which fact is the problem rather than turning red whole.
 * The line runs in the interface's direction and each part keeps its own, so an English name in
 * an Arabic line stays in its place.
 *
 * On one line, each part, and each name isolated inside a part, is a box of its own that ends in its
 * own ellipsis, in its own direction: an English name cut short at the end of an Arabic line loses
 * its end, "«Set up hypercare and…»", never its start.
 */
import { Fragment } from 'react';
import { View } from 'react-native';
import { splitIsolates } from '@almodeer/i18n';
import { Text } from '../ui';
import { web } from '../ui/web';
import { useLabelWidth } from '../visuals/Frame';

export type DetailPart = string | { text: string; late: boolean } | null | false | undefined;

type Shown = { text: string; late: boolean };

export function DetailLine({ parts, variant = 'footnote', numberOfLines }: { parts: DetailPart[]; variant?: 'footnote' | 'caption'; numberOfLines?: number }) {
  const shown: Shown[] = parts.filter((p): p is string | Shown => !!p).map((p) => (typeof p === 'string' ? { text: p, late: false } : p));
  if (numberOfLines === 1) return <OneLine shown={shown} variant={variant} />;
  return (
    <Text variant={variant} tone="muted" numberOfLines={numberOfLines}>
      {shown.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? ' · ' : ''}
          <Text variant={variant} tone={p.late ? 'danger' : 'muted'} weight={p.late ? '500' : undefined} autoDirection>
            {p.text}
          </Text>
        </Fragment>
      ))}
    </Text>
  );
}

/**
 * How fast each box gives way when the line is too long: the last part first, as a line cut at its end
 * would lose it; inside a part, the names isolated in it, the later ones first, while the words around
 * them keep their room. So "Waits for «Production environment ready» and «Train 60…»" keeps its first
 * name whole as long as it can.
 */
const LAST_PART = 100;
const NAME = 10;
const shrinkOf = (weight: number, nth: number) => weight * NAME * 10 ** Math.min(nth, 4);
/** The narrowest a name is cut to: a few of its letters and the ellipsis, so it can still be told from another. A shorter name keeps its own width. */
const NAME_MIN = 56;

function OneLine({ shown, variant }: { shown: Shown[]; variant: 'footnote' | 'caption' }) {
  const widthOf = useLabelWidth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, minWidth: 0, overflow: 'hidden' }}>
      {shown.map((p, i) => {
        const weight = i === shown.length - 1 ? LAST_PART : 1;
        const segments = splitIsolates(p.text);
        const mixed = segments.some((x) => x.isolated) && segments.length > 1;
        const box = (text: string, shrink: number, key: number, name = false) => (
          <Text
            key={key}
            variant={variant}
            tone={p.late ? 'danger' : 'muted'}
            weight={p.late ? '500' : undefined}
            autoDirection
            numberOfLines={1}
            // Each box keeps the space at its edge, which a one-line box would drop, so «من» stands apart from the name after it.
            style={[{ flexShrink: shrink, minWidth: name ? Math.min(NAME_MIN, Math.floor(widthOf(text, variant) * 0.85)) : shrink > 0 ? 0 : undefined }, web({ whiteSpace: 'pre' })]}
          >
            {text}
          </Text>
        );
        return (
          <Fragment key={i}>
            {i > 0 ? (
              <Text variant={variant} tone="muted" style={[{ flexShrink: 0 }, web({ whiteSpace: 'pre' })]}>
                {' · '}
              </Text>
            ) : null}
            {mixed
              ? // A name isolated in the part is a box of its own, in its own direction, so it is cut at its own end;
                // its box isolates it, so the marks are left off and the box reads the name's own direction.
                segments.map((x, k) => (x.isolated ? box(x.text.slice(1, -1), shrinkOf(weight, segments.slice(0, k).filter((y) => y.isolated).length), k, true) : box(x.text, 0, k)))
              : box(segments.length === 1 && segments[0]!.isolated ? p.text.slice(1, -1) : p.text, weight, 0)}
          </Fragment>
        );
      })}
    </View>
  );
}
