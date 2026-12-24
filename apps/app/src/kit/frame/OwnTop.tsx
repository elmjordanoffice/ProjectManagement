import { useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { Icon } from '../../ui/Icon';
import { CaretLeftIcon } from '../../ui/icons';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { PageInFrameContext } from './room';
import { PIECE, TopBar } from './TopBar';

/** The bar at the head of a phone's page that is `alone`: the way back, its own name where the project's stands on another, and its tools. */
export function OwnTop({ name, state, end, height, onHeight }: { name: string; state?: string | undefined; end?: ReactNode; height: number; onHeight: (height: number) => void }) {
  const { c, m } = useLook();
  const back = useContext(PageInFrameContext).page?.back;
  return (
    <TopBar
      within
      back={
        back ? (
          <Target to={{ href: back.href, back: true }} aria-label={interpolate(m.nav.back, { page: back.words })} style={{ width: 44, height: 44, marginStart: -8, alignItems: 'center', justifyContent: 'center' }}>
            <Icon icon={CaretLeftIcon} weight="bold" directional color={c.ink} />
          </Target>
        ) : null
      }
      head={
        <View style={{ minHeight: PIECE, justifyContent: 'center', paddingVertical: 4, paddingHorizontal: 18 }}>
          <Words tight weight="600" heading={1} landing balance={false} record>
            {name}
          </Words>
          {state ? (
            <Words as="small" tone="mute">
              {state}
            </Words>
          ) : null}
        </View>
      }
      end={end}
      height={height}
      onHeight={onHeight}
    />
  );
}
