import { createContext, useContext, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import type { Role } from '@almodeer/tokens';
import { useLook } from './look';

export type GroundRole = Extract<Role, 'paper' | 'quiet' | 'raised'>;

const GroundContext = createContext<GroundRole | 'glass'>('paper');

/** The colour of what the words here stand on: the patch under a drawing's label, and the inside of an outlined diamond. In glass it is no colour, so that the glass isn't covered. */
export function useGround(): string {
  const { c } = useLook();
  const ground = useContext(GroundContext);
  return ground === 'glass' ? 'transparent' : c[ground];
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
