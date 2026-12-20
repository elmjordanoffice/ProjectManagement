/**
 * A benefit's values over time «قيم المنفعة عبر الزمن» (docs/closure-and-portfolio.md section 5.6;
 * docs/design-system.md section 14.4): one time axis from the starting value's period to the later of
 * its target date and today; the starting value as an ink ring labelled "Before · {value}"; when
 * measuring started, a 1 muted line labelled "Go-live · {date}" (or the milestone's name, or the date);
 * each value as an 8 px ink dot, joined by a 2 ink line from three values, labelled at the latest; the
 * target as a 1.5 muted reference line labelled "Target {target} by {date}", ending at its date; today
 * marked in the link colour. Upward stays upward. With fewer than three values no line is drawn. Phone:
 * full width by 120; tablet 140; desktop 160. Time runs right to left in Arabic. Each value is a mark that
 * names its value and period. Marks are drawn in place, so reduced motion draws the same.
 */
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { isoOfDay, labelAt, layoutBenefitValues, MARK, STROKE, VALUE_DOT, type Dir, type Drawing } from '@almodeer/charts';
import { periodStart } from '@almodeer/domain';
import { formatDate, interpolate } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { Frame, LTR, ltrStyle, Place, useLabelWidth } from '../visuals/Frame';
import { MarkTargets } from '../visuals/Marks';
import type { BenefitItem } from './data';
import { periodOf, valueOf } from './words';

const MONTH_WIDTH = 44;

function Drawn({ b, today, width, drawing, dir, onPoint }: { b: BenefitItem; today: string; width: number; drawing: Drawing; dir: Dir; onPoint?: (id: string) => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const c = t.m.benefits.chart;
  const labelWidth = useLabelWidth();
  const caption = t.text('caption').lineHeight;
  const top = caption * 2 + MARK.labelGap * 2;
  const bottom = caption + MARK.labelGap;
  // A month's or a quarter's value sits in the middle of its period, over its month's name, so November's never reads as December's.
  const every = b.measure.every;
  const at = (end: string) => {
    if (!every || every === 'recorded') return end;
    const from = Date.parse(`${periodStart(every, end)}T00:00:00Z`);
    return new Date(from + (Date.parse(`${end}T00:00:00Z`) - from) / 2).toISOString().slice(0, 10);
  };
  const layout = layoutBenefitValues({
    input: {
      starting: b.baseline ? { id: 'starting', on: at(b.baseline.for), value: Number(b.baseline.value) } : null,
      values: b.measured.map((v) => ({ id: v.id, on: at(v.for), value: Number(v.value) })),
      target: b.measure.targetValue ?? null,
      targetDate: b.targetDate,
      startedOn: b.startedOn,
      today,
    },
    width,
    drawing,
    dir,
    top,
    bottom,
    tickWidth: MONTH_WIDTH,
  });
  const date = (iso: string) => formatDate(t.locale, iso, 'medium');
  const v = (n: number | string) => valueOf(w, b, n);
  const labels: { key: string; text: string; x: number; top: number; tone: 'muted' | 'link' | undefined; weight: '500' | '600' }[] = [];
  const put = (key: string, text: string, x: number, at: number, tone: 'muted' | 'link' | undefined = 'muted', weight: '500' | '600' = '500') => {
    const lw = labelWidth(text, 'caption') + MARK.labelGap;
    labels.push({ key, text, x: labelAt(x, lw, width), top: at, tone, weight });
    return lw;
  };
  // The top band: when measuring started on the first line, today on the second, so the two never cover each other.
  const startLabel =
    b.start && b.startedOn
      ? b.start.kind === 'go_live'
        ? interpolate(c.startGoLive, { date: date(b.startedOn) })
        : b.start.kind === 'milestone'
          ? interpolate(c.startMilestone, { milestone: b.start.name, date: date(b.startedOn) })
          : interpolate(c.startDate, { date: date(b.startedOn) })
      : null;
  if (layout.start && startLabel) put('start', startLabel, layout.start.x, 0);
  put('today', t.m.visuals.today, layout.today.x, caption + MARK.labelGap, 'link');
  if (layout.target && b.measure.targetValue !== undefined) {
    const text = b.targetDate ? interpolate(c.target, { target: v(b.measure.targetValue), date: date(b.targetDate) }) : interpolate(c.targetNoDate, { target: v(b.measure.targetValue) });
    const end = dir === 'rtl' ? layout.target.x1 : layout.target.x2;
    const lw = labelWidth(text, 'caption') + MARK.labelGap;
    const above = layout.target.y - caption - MARK.labelGap;
    labels.push({ key: 'target', text, x: Math.max(0, Math.min(width - lw, dir === 'rtl' ? end : end - lw)), top: above < top ? layout.target.y + MARK.labelGap : above, tone: 'muted', weight: '500' });
  }
  if (layout.starting && b.baseline) put('before', interpolate(c.before, { value: v(b.baseline.value) }), layout.starting.cx, layout.starting.cy + VALUE_DOT);
  const latest = layout.points.find((p) => p.latest);
  const endOf = new Map(b.measured.map((x) => [x.id, x.for]));
  if (latest) put('latest', `${v(latest.value)} · ${periodOf(w, b, endOf.get(latest.id) ?? latest.on, 'short')}`, latest.cx, Math.max(top, latest.cy - caption - VALUE_DOT), undefined, '600');
  const muted = t.c.inkMuted;
  return (
    <View {...LTR} style={[ltrStyle, { width, height: layout.height }]}>
      <Svg width={width} height={layout.height} style={{ position: 'absolute' }}>
        {layout.ticks.map((tick) => (
          <Line key={tick.day} x1={tick.x} x2={tick.x} y1={layout.plot.top} y2={layout.plot.bottom + VALUE_DOT} stroke={t.c.line} strokeWidth={STROKE.grid} />
        ))}
        {layout.target ? <Line x1={layout.target.x1} x2={layout.target.x2} y1={layout.target.y} y2={layout.target.y} stroke={muted} strokeWidth={STROKE.reference} /> : null}
        {layout.start ? <Line x1={layout.start.x} x2={layout.start.x} y1={caption} y2={layout.plot.bottom + VALUE_DOT} stroke={muted} strokeWidth={1} /> : null}
        <Line x1={layout.today.x} x2={layout.today.x} y1={caption * 2 + MARK.labelGap} y2={layout.plot.bottom + VALUE_DOT} stroke={t.c.link} strokeWidth={STROKE.today} />
        {layout.line ? <Path d={layout.line} stroke={t.c.ink} strokeWidth={2} fill="none" /> : null}
        {layout.starting ? <Circle cx={layout.starting.cx} cy={layout.starting.cy} r={VALUE_DOT / 2 + 0.5} fill={t.c.card} stroke={t.c.ink} strokeWidth={1.5} /> : null}
        {layout.points.map((p) => (
          <Circle key={p.id} cx={p.cx} cy={p.cy} r={VALUE_DOT / 2} fill={t.c.ink} />
        ))}
      </Svg>
      {labels.map((l) => (
        <Place key={l.key} style={{ start: l.x, top: l.top }}>
          {/* The card's colour behind a label, so one that crosses a line stays whole (section 14.4). */}
          <Text variant="caption" weight={l.weight} tone={l.tone} tabular numberOfLines={1} style={{ backgroundColor: t.c.card }}>
            {l.text}
          </Text>
        </Place>
      ))}
      {layout.ticks.map((tick) => (
        <Place key={`m${tick.day}`} style={{ start: dir === 'rtl' ? tick.x - MARK.labelGap - MONTH_WIDTH : tick.x + MARK.labelGap, width: MONTH_WIDTH, top: layout.plot.bottom + VALUE_DOT + MARK.labelGap }}>
          <Text variant="caption" weight="500" tone="muted" style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}>
            {formatDate(t.locale, isoOfDay(tick.day), 'month')}
          </Text>
        </Place>
      ))}
      <MarkTargets
        marks={[
          ...(layout.starting && b.baseline ? [{ key: 'starting', label: interpolate(c.before, { value: v(b.baseline.value) }), x: layout.starting.cx - VALUE_DOT, y: layout.starting.cy - VALUE_DOT, width: VALUE_DOT * 2, height: VALUE_DOT * 2, onPress: () => onPoint?.('starting') }] : []),
          ...layout.points.map((p) => ({
            key: p.id,
            label: interpolate(c.value, { value: v(p.value), period: periodOf(w, b, endOf.get(p.id) ?? p.on) }),
            x: p.cx - VALUE_DOT,
            y: p.cy - VALUE_DOT,
            width: VALUE_DOT * 2,
            height: VALUE_DOT * 2,
            onPress: () => onPoint?.(p.id),
          })),
        ]}
      />
    </View>
  );
}

/** The visual, named by its answer and a sentence of its values; each value a mark that names itself. */
export function ValuesChart({ b, today, title, summary, onPoint }: { b: BenefitItem; today: string; title: string; summary: string; onPoint?: (id: string) => void }) {
  return (
    <Frame name={`${title} ${summary}`} group>
      {(f) => <Drawn b={b} today={today} width={f.width} drawing={f.drawing} dir={f.dir} onPoint={onPoint} />}
    </Frame>
  );
}
