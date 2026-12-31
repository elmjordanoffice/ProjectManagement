import type { ReactNode } from 'react';
import { Modal, View } from 'react-native';
import { SheetToasts } from '../../ui/Toast';
import { useWindowGoes } from '../frame/useWindowGoes';
import { usePageOpen } from '../../lib/here.native';
import { OwnWords } from '../Words';
import { useWindowBack } from './wayBack.native';

export interface LayerProps {
  /** Everything behind it is out of reach while it is open. */
  modal: boolean;
  /** It stands where it is written, beside a page that stays in use, and not over everything. */
  here?: boolean;
  /** Escape while the keyboard is in it or nowhere, or Android's way back. */
  onClose: () => void;
  children: ReactNode;
}

/** Holds what stands over the page. In the apps a window of its own is the one thing that is over everything, so there it always closes off what is behind. */
export function Layer({ here = false, onClose, children }: LayerProps) {
  const goes = useWindowGoes();
  const back = useWindowBack(onClose);
  // It goes with its page while another lies over that, and is there again when the page is.
  const shown = usePageOpen();
  if (here) return <OwnWords>{children}</OwnWords>;
  if (!shown) return null;
  return (
    <Modal transparent visible {...goes} statusBarTranslucent navigationBarTranslucent onRequestClose={back}>
      {/* An iPhone's screen reader has a way back of its own, two fingers drawn to and fro. */}
      <View onAccessibilityEscape={back} style={{ flex: 1 }}>
        <OwnWords>{children}</OwnWords>
        <SheetToasts open />
      </View>
    </Modal>
  );
}
