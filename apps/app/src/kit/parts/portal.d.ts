/** Where react-native-web's own Modal puts itself: a place of its own at the end of the document. */
declare module 'react-native-web/dist/exports/Modal/ModalPortal' {
  import type { ReactNode } from 'react';
  export default function ModalPortal(props: { children: ReactNode }): ReactNode;
}
