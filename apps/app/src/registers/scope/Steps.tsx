import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { formatNumber } from '@almodeer/i18n';
import { HEARD, useLook, usePage, Words } from '../../kit';
import { Icon } from '../../ui/Icon';
import { CheckIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';

export interface StepSaid {
  name: string;
  note?: ReactNode;
}

const HERE = 5;
const LINE = 2;
/** The least a column needs for words like "10 working days", which stay on one line, before letters are larger. */
const COLUMN = 170;

/**
 * What happens in order: the rules a delivery follows, the way of a request. They are numbered; the line over one is heavy
 * only where a request stands now, and what it has behind it has a tick in the place of its number. On a phone, and where the
 * letters are too large for columns, they go down a line instead.
 */
export function Steps({ of, done = 0, now = -1, label }: { of: readonly StepSaid[]; done?: number; now?: number; label: string }) {
  const { c, letters, locale, layout, m, scale } = useLook();
  const { width } = usePage();
  const across = width / scale >= 700 || of.length < 4 ? of.length : 2;
  const down = layout === 'phone' || width / scale / across < COLUMN;
  const gap = 24;
  return (
    <View role="list" aria-label={label} style={down ? null : { flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: gap }}>
      {of.map(({ name, note }, i) => {
        const here = i === now;
        const behind = i < done;
        const words = (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {down && behind ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.ink} /> : null}
              <Words weight="600" style={{ flexShrink: 1 }}>
                {behind ? <Text style={HEARD}>{`${m.task.statuses.done}: `}</Text> : null}
                {name}
              </Words>
            </View>
            {note ? (
              <Words as="note" tone="mute">
                {note}
              </Words>
            ) : null}
          </>
        );
        const line = { borderColor: here || behind ? c.ink : c.planned };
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
            {down ? null : behind ? (
              <View aria-hidden style={{ height: letters('note').lineHeight, justifyContent: 'center' }}>
                <Icon icon={CheckIcon} weight="bold" size={14} color={c.ink} />
              </View>
            ) : (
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
