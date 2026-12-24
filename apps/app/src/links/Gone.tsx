import { View } from 'react-native';
import { interpolate, isolateName, reportPaperWords, wholeName, type Locale } from '@almodeer/i18n';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts, Go } from '../kit/parts/Buttons';
import { Words } from '../kit/Words';
import { domProps } from '../ui/web';
import { useTheme } from '../theme/ThemeProvider';

/** The page's other language, by its own name. Whoever opens a link has no settings to change it in. */
export function OtherLanguage() {
  const { locale } = useLook();
  const { setLocale } = useTheme();
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  return (
    <View {...domProps({ lang: other })}>
      <Act onPress={() => setLocale(other)}>{reportPaperWords(locale).languages[other]}</Act>
    </View>
  );
}

/** A link that opens nothing any more says whom to ask, and nothing of what it was for. One that didn't load can be asked again. */
export function Gone({ organisation, failed, onAgain }: { organisation: string | null; failed: boolean; onAgain: () => void }) {
  const { layout, locale, dir } = useLook();
  const w = reportPaperWords(locale).open;
  const phone = layout === 'phone';
  return (
    <Ground of={phone ? 'raised' : 'quiet'} role="main" style={{ flex: 1, direction: dir }}>
      <Ground of="quiet" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minHeight: phone ? 56 : 76, paddingHorizontal: phone ? 20 : 48 }}>
        <OtherLanguage />
      </Ground>
      <View style={{ width: '100%', maxWidth: 560, alignSelf: phone ? 'stretch' : 'center', paddingHorizontal: phone ? 20 : 0, paddingTop: phone ? 28 : 96 }}>
        <Words as="title" heading={1} landing>
          {failed ? w.failed : w.gone}
        </Words>
        <Words style={{ marginTop: 8 }}>{failed ? w.failedBody : organisation ? interpolate(w.goneAsk, { organisation: isolateName(locale, wholeName(organisation)) }) : w.goneAskAnyone}</Words>
        {failed ? (
          <Acts>
            <Go onPress={onAgain}>{w.again}</Go>
          </Acts>
        ) : null}
      </View>
    </Ground>
  );
}
