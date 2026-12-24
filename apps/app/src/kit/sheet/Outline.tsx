import { Fragment } from 'react';
import { View } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { Menu } from '../parts/Menu';

export interface OutlinePart {
  id: string;
  /** The part's own name, in the document's language. */
  words: string;
  /** What waits in it, each in words that stay on one line: "5 to check", "1 to settle". */
  waits?: readonly string[];
}

const between = (locale: Locale) => (locale === 'ar' ? '، ' : ', ');

interface OutlineProps {
  /** What the parts are: "Clauses". */
  label: string;
  parts: readonly OutlinePart[];
  onGo: (id: string) => void;
}

/** A document's parts beside its sheet, with a stone and its words under each that something waits in. */
export function Outline({ label, parts, here, onGo }: OutlineProps & { here: string | null }) {
  const { c, locale } = useLook();
  return (
    <View role="navigation" aria-label={label} style={{ marginStart: -10 }}>
      <View role="list">
        {parts.map((p) => {
          const on = p.id === here;
          return (
            <View key={p.id} role="listitem">
              <Target
                to={{ onPress: () => onGo(p.id) }}
                ring="inside"
                {...domProps({ 'aria-current': on ? 'true' : undefined })}
                style={({ hovered }) => ({ minHeight: 36, paddingVertical: locale === 'ar' ? 6 : 8, paddingHorizontal: 10, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}
              >
                <Words as="note" weight={on ? '600' : '500'} tone={on ? 'ink' : 'mute'} record="whole">
                  {p.words}
                </Words>
                {p.waits?.length ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Stone state="open" size={0.72} />
                    <Words as="small" weight="500" style={{ flexShrink: 1 }}>
                      {p.waits.map((said, i) => (
                        <Fragment key={said}>
                          {i ? between(locale) : null}
                          <Words piece>{said}</Words>
                        </Fragment>
                      ))}
                    </Words>
                  </View>
                ) : null}
              </Target>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** The same where a sheet has no room beside it: words that open the list. */
export function OutlineChip({ label, words, parts, onGo }: OutlineProps & { /** How many there are: "15 clauses". */ words: string }) {
  const { c, locale } = useLook();
  return (
    <Menu
      label={label}
      button={({ opens, onPress }) => (
        <Target to={{ onPress }} aria-expanded={opens.open} {...domProps({ 'aria-haspopup': 'menu' })} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: corners.field }}>
          <Words as="note" weight="600" piece>
            {words}
          </Words>
          <Icon icon={CaretDownIcon} weight="bold" size={12} color={c.ink} />
        </Target>
      )}
      groups={[parts.map((p) => ({ words: p.words, ...(p.waits?.length ? { note: p.waits.join(between(locale)) } : {}), onPress: () => onGo(p.id) }))]}
    />
  );
}
