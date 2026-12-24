import { View } from 'react-native';
import { useLook } from '../kit/look';
import { Logo } from './Logo';

/** What shows while the app starts: the logo on the page colour, nothing else. */
export function Launch() {
  const { c, locale, m } = useLook();
  return (
    <View role="progressbar" aria-label={m.common.loading} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }}>
      <Logo width={locale === 'ar' ? 140 : 200} />
    </View>
  );
}

/** What stands in the place of the whole app, under the logo: it couldn't be opened, or it waits for the person. */
export function Centered({ children }: { children: React.ReactNode }) {
  const { c, dir, locale } = useLook();
  return (
    <View role="main" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, direction: dir, backgroundColor: c.paper }}>
      <View style={{ width: '100%', maxWidth: 520, gap: 32 }}>
        <Logo width={locale === 'ar' ? 112 : 176} />
        {children}
      </View>
    </View>
  );
}
