import { View } from 'react-native';
import { interpolate, isolateName, reportPaperWords, wholeName, type Locale } from '@almodeer/i18n';
import { Alone, OnGround } from '../invited/Alone';
import { useLook } from '../kit/look';
import { Act, Acts, Go } from '../kit/parts/Buttons';
import { Words } from '../kit/Words';
import { domProps } from '../ui/web';
import { useTurns } from '../theme/useTurns';

/** The page's other language, by its own name. Whoever opens a link has no settings to change it in. */
export function OtherLanguage() {
  const { locale } = useLook();
  const { setLocale } = useTurns();
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  return (
    <View {...domProps({ lang: other })}>
      <Act onPress={() => setLocale(other)}>{reportPaperWords(locale).languages[other]}</Act>
    </View>
  );
}

/** As wide as its words are read across. */
const COLUMN = 560;

/**
 * A link that opens nothing any more says whom to ask, and nothing of what it was for. One that didn't load can be asked again.
 * It stands on the app's own ground under the logo, so whoever was sent it sees whose page this is.
 */
export function Gone({ organisation, failed, onAgain }: { organisation: string | null; failed: boolean; onAgain: () => void }) {
  const { layout, locale } = useLook();
  const w = reportPaperWords(locale).open;
  return (
    <Alone who={null}>
      <OnGround>
        <View style={{ maxWidth: COLUMN, paddingVertical: layout === 'phone' ? 20 : 64 }}>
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
      </OnGround>
    </Alone>
  );
}
