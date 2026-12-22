import type { ReactNode } from 'react';
import { Modal } from 'react-native';
import { OwnWords } from '../Words';

export interface LayerProps {
  /** Everything behind it is out of reach while it is open. */
  modal: boolean;
  /** Escape, or Android's way back. */
  onClose: () => void;
  children: ReactNode;
}

/** Holds what stands over the page. In the apps a window of its own is the one thing that is over everything, so there it always closes off what is behind. */
export function Layer({ onClose, children }: LayerProps) {
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <OwnWords>{children}</OwnWords>
    </Modal>
  );
}
