import { useLayoutEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { serverPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts/Buttons';
import { Words } from '../kit/Words';
import { shown } from './address';
import './awake.native';
import { passed, useSaysOpened } from './opened.native';
import { chooseAnother, useServer } from './server.native';
import { ServerPage } from './ServerPage.native';

/** Stands round every page of the phone app. Before the first of them it has to know which server to ask, as every organisation may have its own. */
export function OnPhone({ children }: { children: ReactNode }): ReactNode {
  const { server, choosing } = useServer();
  // Nothing of ours is drawn before the letters are read.
  useLayoutEffect(() => passed('the letters were read'), []);
  return server && !choosing ? children : <ServerPage now={server} />;
}

/** Which server that is, and the way to another: at sign-in, and where it doesn't answer, as it may have moved. */
export function WhichServer({ at = 'signIn' }: { at?: 'signIn' | 'trouble' }): ReactNode {
  useSaysOpened();
  const { locale } = useLook();
  const { server } = useServer();
  const w = serverPageWords(locale);
  return (
    <View style={{ marginTop: at === 'trouble' ? 20 : 28, alignItems: 'flex-start' }}>
      <Words as="note" tone="mute">
        {at === 'trouble' ? w.askedAt(shown(server)) : w.signInAt(shown(server))}
      </Words>
      <Act small onPress={chooseAnother}>
        {w.another}
      </Act>
    </View>
  );
}
