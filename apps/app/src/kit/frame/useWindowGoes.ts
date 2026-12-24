import { useState } from 'react';
import { Platform, type ModalProps } from 'react-native';

/**
 * For a `Modal` that holds what opens. In the apps the system takes the window away, and fades it with all that was in it:
 * so what is in it is seen until it has gone, whoever let go of it. On an iPhone it fades from the moment it is up and not
 * before, because glass that is half clear shows nothing of what is behind it. In a browser what opens goes by itself.
 */
export function useWindowGoes(): Pick<ModalProps, 'animationType' | 'onShow'> {
  const [up, setUp] = useState(Platform.OS === 'android');
  return Platform.OS === 'web' ? { animationType: 'none' } : { animationType: up ? 'fade' : 'none', onShow: () => setUp(true) };
}
