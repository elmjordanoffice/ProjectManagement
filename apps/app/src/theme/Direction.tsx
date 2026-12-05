import type { ReactNode } from 'react';

/** On iOS and Android, layout direction comes from React Native's I18nManager, set when the app starts. */
export function Direction({ children }: { dir: 'ltr' | 'rtl'; locale: string; children: ReactNode }) {
  return <>{children}</>;
}
