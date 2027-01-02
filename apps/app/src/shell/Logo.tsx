import { Picture } from '../kit/Picture';
import { useTheme } from '../theme/ThemeProvider';
import logoAr from '../../assets/brand/logo-ar.png';
import logoArReverse from '../../assets/brand/logo-ar-reverse.png';
import logoEn from '../../assets/brand/logo.png';
import logoEnReverse from '../../assets/brand/logo-reverse.png';

const SOURCES = {
  en: { light: logoEn, dark: logoEnReverse, ratio: 1600 / 254 },
  ar: { light: logoAr, dark: logoArReverse, ratio: 1600 / 588 },
} as const;

/** The Almodeer logo from the brand files, unchanged. Used only at launch, sign-in and About. */
export function Logo({ width }: { width: number }) {
  const t = useTheme();
  const s = SOURCES[t.locale];
  return <Picture said={t.m.common.appName} source={s[t.appearance]} resizeMode="contain" style={{ width, height: width / s.ratio }} />;
}
