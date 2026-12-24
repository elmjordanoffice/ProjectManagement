import type { ReactNode } from 'react';
import { Modal } from 'react-native';
import { SheetToasts } from '../../ui/Toast';
import { useWindowGoes } from '../frame/useWindowGoes';
import { OwnWords } from '../Words';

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
  if (here) return <OwnWords>{children}</OwnWords>;
  return (
    <Modal transparent visible {...goes} statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <OwnWords>{children}</OwnWords>
      <SheetToasts open />
    </Modal>
  );
}
