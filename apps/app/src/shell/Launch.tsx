import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Logo } from './Logo';

/** What shows while the app starts: the logo on the page colour, nothing else. */
export function Launch() {
  const t = useTheme();
  return (
    <View role="progressbar" aria-label={t.m.common.loading} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.bg }}>
      <Logo width={t.locale === 'ar' ? 140 : 200} />
    </View>
  );
}

/** A full-screen state (an error, or invitations to accept) centred on the page. */
export function Centered({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: t.c.bg }}>
      <View style={{ width: '100%', maxWidth: 520 }}>{children}</View>
    </View>
  );
}
