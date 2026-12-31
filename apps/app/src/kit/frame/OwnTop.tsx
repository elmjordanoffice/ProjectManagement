import { useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { Words } from '../Words';
import { BackArrow } from './BackArrow';
import { PageInFrameContext } from './room';
import { PIECE, TopBar } from './TopBar';

/** The bar at the head of a phone's page that is `alone`: the way back, its own name where the project's stands on another, and its tools. */
export function OwnTop({ name, state, end, height, onHeight }: { name: string; state?: string | undefined; end?: ReactNode; height: number; onHeight: (height: number) => void }) {
  const back = useContext(PageInFrameContext).page?.back;
  return (
    <TopBar
      within
      back={back ? <BackArrow words={back.words} href={back.href} back /> : null}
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
