import { useState } from 'react';
import { View } from 'react-native';
import { formatNumber } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { Act, Acts, Go } from './Buttons';
import { Choices } from './Choosing';
import type { ShowingProps } from './contract';
import { Panel } from './Panel';

/**
 * On a phone, the one control over a list: how it is shown and which of it, in words. It opens a sheet with both, where a
 * press applies at once and the sheet stays for a second choice. `Workbench`'s `one` keeps it under the bar as the list scrolls.
 */
export function Showing({ groups, more }: ShowingProps) {
  const { c, locale, m } = useLook();
  const w = m.feel;
  const [open, setOpen] = useState(false);
  const counted = (words: string, count: number | undefined) => (count === undefined ? words : `${words} ${formatNumber(locale, count)}`);
  const said = [...groups.flatMap(({ kinds, chosen, usual }) => (chosen === usual ? [] : kinds.filter((kind) => kind.id === chosen).map(({ words, short = words, count }) => counted(short, count)))), ...(more?.on ? [`+${formatNumber(locale, more.on)}`] : [])];
  const close = () => setOpen(false);
  return (
    <>
      <Target
        to={{ onPress: () => setOpen(true) }}
        aria-label={`${w.showing}: ${said.join(locale === 'ar' ? '، ' : ', ')}`}
        aria-expanded={open}
        {...domProps({ 'aria-haspopup': 'dialog' })}
        style={({ hovered }) => [{ alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 6, borderRadius: corners.full, backgroundColor: hovered || open ? c.hover : c.raised }, edge(c.control)]}
      >
        <Words as="note" weight="600" figures style={{ flexShrink: 1 }}>
          {said.join(' · ')}
        </Words>
        <Icon icon={CaretDownIcon} weight="bold" size={12} color={c.ink} />
      </Target>
      <Panel
        open={open}
        onClose={close}
        title={w.showing}
        foot={
          <Go wide onPress={close}>
            {w.showingDone}
          </Go>
        }
      >
        <View style={{ gap: 22 }}>
          {groups.map(({ label, kinds, chosen, onChoose }) => (
            <View key={label} style={{ gap: 8 }}>
              <Words as="note" weight="600" heading={3}>
                {label}
              </Words>
              <Choices
                label={label}
                choices={kinds.filter((kind) => kind.count !== 0 || kind.id === chosen).map(({ id, words, count }) => ({ id, words: counted(words, count) }))}
                chosen={chosen}
                onChoose={onChoose}
              />
            </View>
          ))}
          {more ? (
            <Acts>
              <Act
                onPress={() => {
                  close();
                  more.onPress();
                }}
              >
                {more.words}
              </Act>
            </Acts>
          ) : null}
        </View>
      </Panel>
    </>
  );
}
