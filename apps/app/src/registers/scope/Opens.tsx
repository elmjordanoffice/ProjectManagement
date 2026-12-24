import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Target, useLook, Words } from '../../kit';
import type { Press } from '../../kit/hand';
import { web } from '../../ui/web';

/** What a record is called, pressed to open it: underlined under a pointer, and to a finger wider than its words. */
export function Opens({ to, name, said, small = false }: { to: Press; name: string; said?: string; small?: boolean }) {
  const { touch } = useLook();
  return (
    <Target to={to} aria-label={said} style={{ alignSelf: 'flex-start', maxWidth: '100%', minHeight: 24, justifyContent: 'center', marginVertical: small ? -2 : 0 }}>
      {({ hovered }) => (
        <>
          <Words as={small ? 'note' : 'body'} record tight weight={small ? '500' : '600'} style={hovered ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : null}>
            {name}
          </Words>
          {touch ? <Reach /> : null}
        </>
      )}
    </Target>
  );
}

const Reach = (): ReactNode => <View style={{ position: 'absolute', top: -10, bottom: -10, start: 0, end: 0 }} />;
