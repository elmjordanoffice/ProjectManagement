/** A drawing of a report, at the width its sheet gives it, with its words read aloud. It stands on the sheet itself: on a light one it is the drawing the report's files hold, and a dark one has it in the dark's own colours. */
import { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { ReportChartData } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { dark, light, type ColorRoles } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { useSheet } from '../../kit/Paper';
import { reportChartSvg } from './chartSvg';

/** The colours a drawing takes: on a dark sheet, those of the words round it. */
function useChartColours(): ColorRoles {
  const { appearance, c } = useLook();
  return useMemo(() => (appearance === 'light' ? light : { ...dark, card: c.raised, ink: c.ink, inkMuted: c.mute, fill: c.fill, line: c.hair, link: c.today, red: c.lateInk, amber: c.risk, amberEdge: c.risk }), [appearance, c]);
}

export function ReportChart({ chart, language }: { chart: ReportChartData; language: Locale }) {
  const { words } = useSheet();
  const drawn = reportChartSvg(chart, Math.max(240, Math.floor(words)), language, useChartColours());
  return (
    <View role="img" aria-label={chart.alt} testID="report-chart" style={{ alignSelf: 'stretch' }}>
      <View aria-hidden>
        <SvgXml xml={drawn.svg} width={drawn.width} height={drawn.height} />
      </View>
    </View>
  );
}
