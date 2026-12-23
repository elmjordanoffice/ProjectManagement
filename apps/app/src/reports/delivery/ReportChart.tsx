/**
 * A report's chart at the width the page gives it, on white as in the report's files, named by its text
 * equivalent. The page a manager approves and the live link page draw it here, so what is approved is
 * what its readers get.
 */
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { ReportChartData } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { brand, radius, space } from '@almodeer/tokens';
import { useTheme } from '../../theme/ThemeProvider';
import { Spinner } from '../../ui';
import { reportChartSvg } from './chartSvg';

export function ReportChart({ chart, lang }: { chart: ReportChartData; lang: Locale }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.floor(e.nativeEvent.layout.width));
  const drawn = width > 0 ? reportChartSvg(chart, width - 2 * space[3], lang) : null;
  return (
    <View onLayout={onLayout} role="img" aria-label={chart.alt} testID="report-chart" style={{ padding: space[3], borderRadius: radius.s, backgroundColor: brand.white, borderWidth: 1, borderColor: t.c.line, minHeight: 80 }}>
      {drawn ? (
        <View aria-hidden>
          <SvgXml xml={drawn.svg} width={drawn.width} height={drawn.height} />
        </View>
      ) : (
        <Spinner />
      )}
    </View>
  );
}
