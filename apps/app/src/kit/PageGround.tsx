import { useContext, useLayoutEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { pageLight } from '@almodeer/tokens';
import { ToFrameContext } from './frame/room';
import { PageItself } from './Ground';
import { useLook } from './look';
import { OnTile, TileLetters, useTiled } from './tiles/look';

/**
 * What every page stands on: the pale grey under its tiles, with its light in the corners, still while the page scrolls over
 * it. It lies behind the bars too, so the frame puts its own light out. In dark it is one plain grey.
 */
export function PageGround({ children }: { children: ReactNode }) {
  const { lights } = useContext(ToFrameContext);
  useLayoutEffect(lights, [lights]);
  return (
    <TileLetters>
      <OnTile tone="plain" within="ground">
        <Lit>{children}</Lit>
      </OnTile>
    </TileLetters>
  );
}

function Lit({ children }: { children: ReactNode }) {
  const { appearance, dir, plain, rtl, window } = useLook();
  const { under } = useTiled();
  const light = plain ? undefined : pageLight(appearance, window, rtl);
  return (
    <View style={{ flex: 1, backgroundColor: under, direction: dir }}>
      {light ? <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundImage: light }} /> : null}
      <PageItself colour={under}>{children}</PageItself>
    </View>
  );
}
