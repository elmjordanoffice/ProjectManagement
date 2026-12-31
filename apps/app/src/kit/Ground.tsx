import { createContext, useContext, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import type { Role } from '@almodeer/tokens';
import { useLook } from './look';
import { useInTile } from './tiles/look';

export type GroundRole = Extract<Role, 'paper' | 'quiet' | 'raised'>;

const GroundContext = createContext<GroundRole | 'glass' | 'under'>('paper');

/** The colour of what the words here stand on: the patch under a drawing's label, and the inside of an outlined diamond. In glass it is no colour, so that the glass isn't covered. */
export function useGround(): string {
  const { c } = useLook();
  const ground = useContext(GroundContext);
  const under = useInTile()?.under;
  return ground === 'glass' ? 'transparent' : ground === 'under' ? (under ?? c.paper) : c[ground];
}

/** Tells what stands on the page itself, between its tiles, that it does. */
export function PageItself({ children }: { children: ReactNode }) {
  return <GroundContext.Provider value="under">{children}</GroundContext.Provider>;
}

/** Tells the drawings in a pane that they stand on glass. */
export function GlassGround({ children }: { children: ReactNode }) {
  return <GroundContext.Provider value="glass">{children}</GroundContext.Provider>;
}

/** A view that lays a ground, and tells the drawings on it. */
export function Ground({ of, style, ...rest }: ViewProps & { of: GroundRole }) {
  const { c } = useLook();
  return (
    <GroundContext.Provider value={of}>
      <View {...rest} style={[{ backgroundColor: c[of] }, style]} />
    </GroundContext.Provider>
  );
}
