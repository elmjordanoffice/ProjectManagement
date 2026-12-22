import { createContext, useContext } from 'react';
import { View, type ViewProps } from 'react-native';
import type { Role } from '@almodeer/tokens';
import { useLook } from './look';

export type GroundRole = Extract<Role, 'paper' | 'quiet' | 'raised'>;

const GroundContext = createContext<GroundRole>('paper');

/** The colour of what the words here stand on: the patch under a drawing's label, and the inside of an outlined diamond. */
export function useGround(): string {
  return useLook().c[useContext(GroundContext)];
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
