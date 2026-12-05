import type { ReactNode } from 'react';
// react-native-web resolves start and end (positions, margins, borders) from this context, not from
// the document's dir attribute, so the interface direction is provided here as well.
import { LocaleProvider } from 'react-native-web/dist/modules/useLocale';

export function Direction({ dir, locale, children }: { dir: 'ltr' | 'rtl'; locale: string; children: ReactNode }) {
  return (
    <LocaleProvider direction={dir} locale={locale}>
      {children}
    </LocaleProvider>
  );
}
