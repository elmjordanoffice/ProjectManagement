import type { ReactNode } from 'react';
import { View } from 'react-native';
import { formatNumber } from '@almodeer/i18n';
import { useLook, usePage, Words } from '../../kit';
import { domProps } from '../../ui/web';

export interface StepSaid {
  name: string;
  note?: ReactNode;
}

const HERE = 5;
const LINE = 2;

/**
 * What happens in order: the rules a delivery follows, the way of a request. They are numbered, because nothing here is
 * anyone's state; the line over one is heavy only where a request stands now. On a phone they go down a line instead.
 */
export function Steps({ of, now = -1, label }: { of: readonly StepSaid[]; now?: number; label: string }) {
  const { c, locale, layout, scale } = useLook();
  const { width } = usePage();
  const down = layout === 'phone';
  const across = width / scale >= 700 || of.length < 4 ? of.length : 2;
  const gap = 24;
  return (
    <View role="list" aria-label={label} style={down ? null : { flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: gap }}>
      {of.map(({ name, note }, i) => {
        const here = i === now;
        const words = (
          <>
            <Words weight="600">{name}</Words>
            {note ? (
              <Words as="note" tone="mute">
                {note}
              </Words>
            ) : null}
          </>
        );
        const line = { borderColor: here ? c.ink : c.planned };
        const thick = here ? HERE : LINE;
        return (
          <View
            key={name}
            role="listitem"
            {...domProps({ 'aria-current': here ? 'step' : undefined })}
            style={
              down
                ? [line, { borderStartWidth: thick, paddingStart: 18 - thick, paddingBottom: i === of.length - 1 ? 0 : 18, gap: 2 }]
                : [line, { borderTopWidth: thick, marginTop: LINE - thick, paddingTop: 12, gap: 2, minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: `${100 / across - 4}%`, maxWidth: across < of.length ? '50%' : undefined }]
            }
          >
            {down ? null : (
              <Words as="note" tone="mute" figures hidden>
                {formatNumber(locale, i + 1)}
              </Words>
            )}
            {words}
          </View>
        );
      })}
    </View>
  );
}
