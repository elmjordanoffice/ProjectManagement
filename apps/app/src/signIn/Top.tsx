import { View } from 'react-native';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts/Buttons';
import { Logo } from '../shell/Logo';
import { useTurns } from '../theme/useTurns';
import { domProps } from '../ui/web';

/** Whose page it is, and the other language: nobody who isn't in yet has settings to change it in. */
export function Top() {
  const { layout, locale } = useLook();
  const { setLocale } = useTurns();
  const other = locale === 'ar' ? 'en' : 'ar';
  return (
    <View role="banner" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', gap: 20, minHeight: 44, paddingHorizontal: layout === 'phone' ? 8 : 0 }}>
      <Logo width={(locale === 'ar' ? 112 : 176) * (layout === 'phone' ? 0.8 : 1)} />
      <View {...domProps({ lang: other })}>
        <Act small ends onPress={() => setLocale(other)}>
          {other === 'ar' ? 'العربية' : 'English'}
        </Act>
      </View>
    </View>
  );
}
