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

/** The words around a name give way only after the names have: each name shrinks ten times as fast. */
const NAME_SHRINK = 10;

function OneLine({ shown, variant }: { shown: Shown[]; variant: 'footnote' | 'caption' }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, minWidth: 0, overflow: 'hidden' }}>
      {shown.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? (
            <Text variant={variant} tone="muted" style={{ flexShrink: 0 }}>
              {' · '}
            </Text>
          ) : null}
          {splitIsolates(p.text).map((s, k) => (
            <Text
              key={k}
              variant={variant}
              tone={p.late ? 'danger' : 'muted'}
              weight={p.late ? '500' : undefined}
              autoDirection
              numberOfLines={1}
              style={{ flexShrink: s.isolated ? NAME_SHRINK : 1, minWidth: 0 }}
            >
              {s.text}
            </Text>
          ))}
        </Fragment>
      ))}
    </View>
  );
}
