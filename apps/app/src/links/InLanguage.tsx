import { View } from 'react-native';
import { reportPaperWords, type Locale } from '@almodeer/i18n';
import { Act, Filter, useLook } from '../kit';

/** A paper's own language, where it is written in both. A phone has room for the other one's name alone. */
export function InLanguage({ label, language, languages, onLanguage }: { label: string; language: Locale; languages: readonly Locale[]; onLanguage: (language: Locale) => void }) {
  const { layout, locale } = useLook();
  const names = reportPaperWords(locale).languages;
  if (languages.length < 2) return null;
  const other: Locale = language === 'en' ? 'ar' : 'en';
  if (layout === 'phone')
    return (
      <View style={{ paddingHorizontal: 10 }}>
        <Act small onPress={() => onLanguage(other)}>
          {names[other]}
        </Act>
      </View>
    );
  return <Filter small label={label} kinds={(['en', 'ar'] as const).map((id) => ({ id, words: names[id] }))} chosen={language} onChoose={onLanguage} />;
}
