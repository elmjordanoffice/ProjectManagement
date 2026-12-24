/** A drawing of a report, as the report's files hold it: on white, at the width its sheet gives it, with its words read aloud. */
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { ReportChartData } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { brand, corners } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { useSheet } from '../../kit/Paper';
import { reportChartSvg } from './chartSvg';

const INSIDE = 16;

export function ReportChart({ chart, language }: { chart: ReportChartData; language: Locale }) {
  const { appearance } = useLook();
  const { words } = useSheet();
  // On a light sheet the drawing stands on the sheet itself. A dark one gives it the white that its colours are made for.
  const inside = appearance === 'dark' ? INSIDE : 0;
  const drawn = reportChartSvg(chart, Math.max(240, Math.floor(words) - inside * 2), language);
  return (
    <View role="img" aria-label={chart.alt} testID="report-chart" style={{ alignSelf: 'stretch', padding: inside, borderRadius: corners.choice, backgroundColor: appearance === 'dark' ? brand.white : undefined }}>
      <View aria-hidden>
        <SvgXml xml={drawn.svg} width={drawn.width} height={drawn.height} />
      </View>
    </View>
  );
}
