/** react-native-web's direction context, which resolves start and end in styles on the web. */
declare module 'react-native-web/dist/modules/useLocale' {
  import type { ReactNode } from 'react';
  export function LocaleProvider(props: { direction?: 'ltr' | 'rtl'; locale?: string; children: ReactNode }): ReactNode;
}
