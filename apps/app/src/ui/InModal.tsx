import { useEffect, useState, type ComponentProps } from 'react';
import { Modal } from 'react-native';
import { Grown, type GrownProps } from '../kit/frame/Grown';
import { useWindowGoes } from '../kit/frame/useWindowGoes';
import { isWeb } from './web';

/** The window that a sheet or a menu of the older pages stands in. In a browser it is taken away at once, and what stood in it (`InModal`) is seen until it has left. */
export function Window({ visible, onDismiss, ...rest }: ComponentProps<typeof Modal> & { visible: boolean }) {
  const goes = useWindowGoes();
  const [was, setWas] = useState(visible);
  useEffect(() => {
    if (was === visible) return;
    setWas(visible);
    // By now the keyboard is back on what opened it.
    if (isWeb && !visible) onDismiss?.();
  }, [was, visible, onDismiss]);
  if (isWeb && !visible) return null;
  return <Modal {...rest} visible={visible} {...goes} onDismiss={isWeb ? undefined : onDismiss} />;
}

/** What stands in it opens and goes as everything else does. In a browser the window has its place only once it has been drawn. */
export function InModal(props: Omit<GrownProps, 'ready' | 'solid'>) {
  const [up, setUp] = useState(!isWeb);
  useEffect(() => setUp(true), []);
  return <Grown {...props} solid ready={up} />;
}
