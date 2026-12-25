import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { useLook, Words } from '../kit';
import { edge } from '../kit/edge';
import type { KeyPress } from '../kit/parts/Floating';
import { moveTo } from '../kit/parts/keys';
import { Target } from '../kit/Target';
import { Icon } from '../ui/Icon';
import { CheckIcon } from '../ui/icons';
import { domProps, isWeb } from '../ui/web';

export interface PictureChoice<Id extends string> {
  id: Id;
  words: string;
  /** The words are in this language, whatever the reader's. */
  language?: Locale;
  picture: ReactNode;
}

/** A picture's height for its width, and the narrowest it is drawn. */
const TALL = '55%';
const NARROWEST = 120;
/** And the widest away from a phone, so that two stand as large as three do. */
const WIDEST = 204;
const WHOLE = { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 } as const;

/** Things that are known by how they look: each a picture with its name under it, the chosen one in an ink frame with a tick. One stop for the keyboard, and the arrows choose between them. */
export function PictureChoices<Id extends string>({ label, choices, chosen, onChoose }: { label: string; choices: readonly PictureChoice<Id>[]; chosen: Id; onChoose: (id: Id) => void }) {
  const { c, layout, rtl, scale } = useLook();
  const at = Math.max(0, choices.findIndex(({ id }) => id === chosen));
  const keys = (e: KeyPress & { currentTarget: unknown }) => {
    const next = moveTo(e.key, at, choices.length, rtl);
    if (next === null) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
    onChoose(choices[next]!.id);
  };
  // Three in a row on a phone are small pictures, and still pictures; larger words need lines of their own.
  const least = layout === 'phone' && scale < 1.3 ? 84 : NARROWEST * Math.max(1, scale / 1.3);
  return (
    <View role="radiogroup" aria-label={label} {...(isWeb ? ({ onKeyDown: keys } as object) : null)} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 18 }}>
      {choices.map(({ id, words, language, picture }, i) => {
        const on = id === chosen;
        return (
          <Target key={id} {...domProps({ lang: language })} to={{ onPress: () => onChoose(id) }} role="radio" aria-checked={on} aria-label={words} tabIndex={i === at ? 0 : -1} gives style={{ flexGrow: 1, flexShrink: 1, flexBasis: least, minWidth: 0, maxWidth: layout === 'phone' ? undefined : WIDEST * Math.max(1, scale), gap: 10, borderRadius: corners.choice }}>
            {({ hovered }) => (
              <>
                <View aria-hidden style={{ paddingTop: TALL, borderRadius: corners.choice, overflow: 'hidden' }}>
                  <View style={[WHOLE, { alignItems: 'center', justifyContent: 'center' }]}>{picture}</View>
                  <View style={[WHOLE, { borderRadius: corners.choice }, on ? edge(c.ink, 2.5) : edge(hovered ? c.control : c.hair)]} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Words weight={on ? '600' : '500'} style={{ flexShrink: 1 }}>
                    {words}
                  </Words>
                  {on ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.ink} /> : null}
                </View>
              </>
            )}
          </Target>
        );
      })}
    </View>
  );
}
