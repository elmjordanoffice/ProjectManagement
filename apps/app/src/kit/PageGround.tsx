import { useContext, useLayoutEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pageLight } from '@almodeer/tokens';
import { ToFrameContext, useOwnHead } from './frame/room';
import { PageItself } from './Ground';
import { useLook } from './look';
import { OnTile, TileLetters, useTiled } from './tiles/look';
import { isWeb, web } from '../ui/web';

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

/** The light in the window's corners, or nothing where the ground is one plain colour. */
function useLight() {
  const { appearance, plain, rtl, window } = useLook();
  return plain ? undefined : pageLight(appearance, window, rtl);
}

function Lit({ children }: { children: ReactNode }) {
  // What the page was sent with has stood in for this ground until now (apps/server/src/first.ts).
  useLayoutEffect(() => {
    if (isWeb) document.getElementById('first')?.remove();
  }, []);
  const { dir } = useLook();
  const { under } = useTiled();
  const { framed } = useOwnHead();
  const light = useLight();
  return (
    <View style={{ flex: 1, backgroundColor: under, direction: dir }}>
      {light ? <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundImage: light }} /> : null}
      <PageItself colour={under}>{children}</PageItself>
      {framed ? null : <UnderTheClock />}
    </View>
  );
}

/** Where a phone shows the time and its signal over a page that no bar stands on: what scrolls is out of sight before it gets there. A browser keeps that line for itself. */
function UnderTheClock() {
  const { top } = useSafeAreaInsets();
  return top ? (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: top }}>
      <GroundBehind above={0} />
    </View>
  ) : null;
}

/** The last of it lets go of what passes, so no line of letters is cut through. */
const LETS_GO = 14;

/**
 * The same ground once more, behind a line that is held at the window's head while the page passes under it. It is drawn
 * where the window has it, so the line has no edge, and nothing that passes is read through its words. `above` is how much
 * of the line stands over the window's own edge once it is held.
 */
export function GroundBehind({ above }: { above: number }) {
  const { window } = useLook();
  const { under } = useTiled();
  const light = useLight();
  const mask = `linear-gradient(#000 calc(100% - ${LETS_GO}px), transparent)`;
  return (
    <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, overflow: 'hidden', backgroundColor: under }, web({ WebkitMaskImage: mask, maskImage: mask })]}>
      {light ? <View style={{ position: 'absolute', top: above, start: 0, width: window.width, height: window.height, backgroundImage: light }} /> : null}
    </View>
  );
}
