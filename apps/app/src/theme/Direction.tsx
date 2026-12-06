import type { ReactNode } from 'react';

/**
 * On iOS and Android, layout does not follow the language yet: it stays left to right. Switching it
 * needs React Native's I18nManager.forceRTL, an app reload, and a native store that remembers the
 * language across that reload. They come with the native builds at the store release gate
 * (docs/status.md, known gaps), where they can be run on a device.
 */
export function Direction({ children }: { dir: 'ltr' | 'rtl'; locale: string; children: ReactNode }) {
  return <>{children}</>;
}
