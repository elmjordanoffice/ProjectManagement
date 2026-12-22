/**
 * The risk map (docs/design-system.md section 14.4): likelihood by impact, likelihood rising upward
 * and impact growing in the reading direction, each cell counting its risks in ink on the neutral
 * fill. A cell holding a risk with no owner or response has the amber inner edge and "Incomplete";
 * one past its review date the red inner edge and "Overdue", and red wins. 3 by 3 on a phone, 5 by 5
 * wider, and 3 by 3 again in a frame too narrow for five cells (section 14.3). On desktop the top
 * three risks are numbered in their cells, as ink dots, and named beside the map, or under it when
 * too little of the frame is left to read a name in; there the counts step back to a muted figure in
 * each cell's top corner, "+{n}" beside the dots for a cell's other risks, so a count never reads as
 * one of the numbered risks.
 */
import { View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { formatNumber, interpolate } from '@almodeer/i18n';
import { layoutRiskMap, listBeside, MARK, riskGridFor, SIZES, STROKE, type Dir, type RiskCell, type RiskScale } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from './Frame';
import { MarkTargets } from './Marks';
import { riskCellName, riskStep, riskSummary } from './names';

export interface MapRisk {
  id: string;
  title: string;
  /** 1 (lowest) to the register's top step. */
  likelihood: number;
  impact: number;
  /** No owner or no response. */
  incomplete?: boolean;
  /** Past its review date. */
  overdue?: boolean;
}

const MARKER = 20;

/** The inner edge of a cell that needs attention. */
function Edges({ cell }: { cell: RiskCell }) {
  const t = useTheme();
  const { x, y, size } = cell;
  if (cell.attention === 'overdue') {
    return <Rect x={x + 1} y={y + 1} width={size - 2} height={size - 2} rx={MARK.cellRadius - 1} fill="none" stroke={t.c.red} strokeWidth={STROKE.attention} />;
  }
  if (cell.attention === 'incomplete') {
    // Amber carries the stone's darker 1 px line outside it, so its edge reaches 3:1 on the card.
    return (
      <>
        <Rect x={x + 0.5} y={y + 0.5} width={size - 1} height={size - 1} rx={MARK.cellRadius} fill="none" stroke={t.c.amberEdge} strokeWidth={1} />
        <Rect x={x + 2} y={y + 2} width={size - 4} height={size - 4} rx={MARK.cellRadius - 2} fill="none" stroke={t.c.amber} strokeWidth={STROKE.attention} />
      </>
    );
  }
  return null;
}

/** The five steps of each scale as words, from the lowest: the register's likelihood and impact words. */
export interface ScaleWords {
  likelihood: readonly string[];
  impact: readonly string[];
}

function Drawn({
  risks,
  scale,
  top,
  width,
  dir,
  words,
  onCellPress,
}: {
  risks: readonly MapRisk[];
  scale: RiskScale;
  top: readonly string[];
  width: number;
  dir: Dir;
  words?: ScaleWords;
  onCellPress?: (cell: { likelihood: number; impact: number; riskIds: string[] }) => void;
}) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const screen = t.layout;
  // On the 5 by 5 map the steps read as the register's words where it gives them; folded, as bands.
  const stepOf = (axis: 'likelihood' | 'impact', n: number, of: RiskScale) => (of === 5 && words ? (words[axis][n - 1] ?? String(n)) : riskStep({ m: t.m, locale: t.locale }, n, of));
  // The widths are estimates: a little slack keeps a step's name on one line.
  const axisFor = (n: RiskScale) => Math.max(...Array.from({ length: n }, (_, i) => labelWidth(stepOf('likelihood', i + 1, n), 'caption'))) + space[1] + MARK.labelLine;
  // A phone folds the scale; anywhere else the map's own frame decides, since a card may hold half a row.
  const grid: RiskScale = scale === 3 || screen === 'phone' ? 3 : riskGridFor(width, axisFor(5));
  const axis = axisFor(grid);
  const numbered = screen === 'desktop' ? top.slice(0, 3) : [];
  const options = { risks, scale, grid, cellMax: SIZES.riskCell[grid < scale ? 'phone' : screen], axis, numbered, marker: MARKER, dir };
  // The map takes the room its cells need and starts at the reading start; any room left holds the named risks.
  const mapWidth = axis + layoutRiskMap({ ...options, width }).width;
  const layout = layoutRiskMap({ ...options, width: mapWidth });
  const cap = t.text('caption').lineHeight;
  const title = cap + MARK.labelGap;
  const height = title + layout.height + MARK.labelGap + cap + MARK.labelGap + cap;
  const step = (n: number) => stepOf('likelihood', n, layout.grid);
  const impactStep = (n: number) => stepOf('impact', n, layout.grid);
  const name = (c: RiskCell) => riskCellName({ m: t.m, locale: t.locale }, { likelihood: step(c.likelihood), impact: impactStep(c.impact), count: c.riskIds.length, attention: c.attention });
  const axisX = dir === 'rtl' ? mapWidth - axis + MARK.labelLine : 0;
  const byId = new Map(risks.map((r) => [r.id, r]));
  // Reading order: the top row first, each row from the reading start.
  const ordered = [...layout.cells].sort((a, b) => b.likelihood - a.likelihood || a.impact - b.impact);
  const map = (
    <View {...LTR} style={[ltrStyle, { width: mapWidth, height }]}>
      <Svg width={mapWidth} height={height} style={{ position: 'absolute' }}>
        {layout.cells.map((c) => (
          <Rect key={`${c.likelihood}-${c.impact}`} x={c.x} y={title + c.y} width={c.size} height={c.size} rx={MARK.cellRadius} fill={t.c.fill} />
        ))}
        {layout.cells.map((c) => (
          <Edges key={`e${c.likelihood}-${c.impact}`} cell={{ ...c, y: title + c.y }} />
        ))}
        {layout.cells.flatMap((c) => c.markers.map((m) => <Circle key={m.id} cx={m.cx} cy={title + m.cy} r={MARKER / 2} fill={t.c.ink} />))}
      </Svg>
      <Place style={{ top: 0, ...(dir === 'rtl' ? { end: 0 } : { start: 0 }) }}>
        <Text variant="caption" tone="muted">
          {t.m.visuals.riskMap.likelihood}
        </Text>
      </Place>
      {Array.from({ length: layout.grid }, (_, row) => (
        <Place key={`l${row}`} style={{ start: axisX, width: axis - MARK.labelLine, top: title + row * (layout.size + layout.gap) + (layout.size - cap) / 2 }}>
          <Text variant="caption" tone="muted" tabular style={{ textAlign: dir === 'rtl' ? 'left' : 'right' }}>
            {step(layout.grid - row)}
          </Text>
        </Place>
      ))}
      {Array.from({ length: layout.grid }, (_, col) => {
        const cell = layout.cells.find((c) => c.impact === col + 1)!;
        return (
          <Place key={`i${col}`} style={{ start: cell.x, width: cell.size, top: title + layout.height + MARK.labelGap }}>
            <Text variant="caption" tone="muted" tabular align="center">
              {impactStep(col + 1)}
            </Text>
          </Place>
        );
      })}
      <Place style={{ start: layout.x, width: layout.width, top: title + layout.height + MARK.labelGap + cap + MARK.labelGap }}>
        <Text variant="caption" tone="muted" align="center">
          {t.m.visuals.riskMap.impact}
        </Text>
      </Place>
      {layout.cells.map((c) => {
        if (c.riskIds.length === 0) return null;
        const word = c.attention && c.wordFits && c.markers.length === 0 ? t.m.visuals.riskMap[c.attention] : null;
        if (numbered.length === 0) {
          return (
            <View
              key={`c${c.likelihood}-${c.impact}`}
              pointerEvents="none"
              accessible={!onCellPress}
              role={onCellPress ? undefined : 'img'}
              aria-label={onCellPress ? undefined : name(c)}
              style={{ position: 'absolute', start: c.x, top: title + c.y, width: c.size, height: c.size, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text variant="footnote" weight="600" tabular>
                {formatNumber(t.locale, c.riskIds.length)}
              </Text>
              {word ? (
                <Text variant="caption" tone="mutedOnFill" align="center" numberOfLines={1}>
                  {word}
                </Text>
              ) : null}
            </View>
          );
        }
        // Beside numbered risks, a count is a muted figure in the cell's top corner: the cell's other risks beside its dots, or all of them.
        const others = c.riskIds.length - c.markers.length;
        return (
          <View
            key={`c${c.likelihood}-${c.impact}`}
            pointerEvents="none"
            accessible={!onCellPress}
            role={onCellPress ? undefined : 'img'}
            aria-label={onCellPress ? undefined : name(c)}
            style={{ position: 'absolute', start: c.x, top: title + c.y, width: c.size, height: c.size, padding: space[1], justifyContent: 'space-between' }}
          >
            <Text variant="caption" weight="500" tone="mutedOnFill" tabular style={{ alignSelf: dir === 'rtl' ? 'flex-end' : 'flex-start' }}>
              {others === 0 ? '' : c.markers.length > 0 ? interpolate(t.m.visuals.riskMap.others, { count: formatNumber(t.locale, others) }) : formatNumber(t.locale, others)}
            </Text>
            {word ? (
              <Text variant="caption" tone="mutedOnFill" align="center" numberOfLines={1}>
                {word}
              </Text>
            ) : null}
          </View>
        );
      })}
      {layout.cells.flatMap((c) =>
        c.markers.map((m) => (
          <Place key={`n${m.id}`} style={{ start: m.cx - MARKER / 2, width: MARKER, top: title + m.cy - cap / 2 }}>
            <Text variant="caption" weight="600" tone="onButton" align="center" tabular>
              {formatNumber(t.locale, m.number)}
            </Text>
          </Place>
        )),
      )}
      {onCellPress ? (
        <MarkTargets
          marks={ordered.map((c) => ({
            key: `${c.likelihood}-${c.impact}`,
            label: name(c),
            x: c.x,
            y: title + c.y,
            width: c.size,
            height: c.size,
            onPress: () => onCellPress({ likelihood: c.likelihood, impact: c.impact, riskIds: c.riskIds }),
          }))}
        />
      ) : null}
    </View>
  );
  if (numbered.length === 0) return map;
  const beside = listBeside(width, mapWidth, space[6]);
  return (
    <View style={beside ? { flexDirection: 'row', gap: space[6], alignItems: 'flex-start' } : { gap: space[4], alignItems: 'flex-start' }}>
      {map}
      <View role="list" style={beside ? { flex: 1, gap: space[2], paddingTop: title } : { alignSelf: 'stretch', gap: space[2] }}>
        {numbered.map((id, i) => (
          <Text key={id} role="listitem" variant="footnote" autoDirection>
            {interpolate(t.m.visuals.riskMap.numbered, { number: formatNumber(t.locale, i + 1), title: byId.get(id)?.title ?? '' })}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function RiskMap({
  risks,
  scale,
  top = [],
  title,
  words,
  onCellPress,
}: {
  risks: readonly MapRisk[];
  /** How many steps the register rates likelihood and impact on. */
  scale: RiskScale;
  /** The scales' steps in words, for the 5 by 5 map. */
  words?: ScaleWords;
  /** The most serious risks, numbered in their cells and named beside the map on desktop. */
  top?: readonly string[];
  /** The visual's title, which states the answer; read before the summary. */
  title: string;
  /** Opens a cell's risks. */
  onCellPress?: (cell: { likelihood: number; impact: number; riskIds: string[] }) => void;
}) {
  const t = useTheme();
  const summary = riskSummary({ m: t.m, locale: t.locale }, risks.length);
  return (
    <Frame name={`${title} ${summary}`} group>
      {(f) => <Drawn risks={risks} scale={scale} top={top} width={f.width} dir={f.dir} words={words} onCellPress={onCellPress} />}
    </Frame>
  );
}
