/**
 * A muted line of details joined with a middle dot. A part marked late is the one thing in red,
 * so a line about an overdue commitment says which fact is the problem rather than turning red whole.
 * The line runs in the interface's direction and each part keeps its own, so an English name in
 * an Arabic line stays in its place.
 */
import { Fragment } from 'react';
import { Text } from '../ui';

export type DetailPart = string | { text: string; late: boolean } | null | false | undefined;

export function DetailLine({ parts, variant = 'footnote', numberOfLines }: { parts: DetailPart[]; variant?: 'footnote' | 'caption'; numberOfLines?: number }) {
  const shown = parts.filter((p): p is string | { text: string; late: boolean } => !!p);
  return (
    <Text variant={variant} tone="muted" numberOfLines={numberOfLines}>
      {shown.map((p, i) => {
        const late = typeof p !== 'string' && p.late;
        return (
          <Fragment key={i}>
            {i > 0 ? ' · ' : ''}
            <Text variant={variant} tone={late ? 'danger' : 'muted'} weight={late ? '500' : undefined} autoDirection>
              {typeof p === 'string' ? p : p.text}
            </Text>
          </Fragment>
        );
      })}
    </Text>
  );
}
