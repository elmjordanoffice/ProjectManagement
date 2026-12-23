/**
 * Finish against the contract date «الانتهاء مقابل موعد العقد» (docs/closure-and-portfolio.md
 * section 6.2; docs/design-system.md section 14.4), the portfolio's one visual, drawn from
 * `layoutFinishRows` and `layoutFinishBars`: one row per project, worst first. Each row names its
 * project, its status word with its stone, and its dates in words, "Likely 8 Dec 2027 · contract 31 Aug
 * 2027", with "After its contract date" in red beside a red mark, so colour is never the only signal.
 *
 * - Tablet and desktop: one time axis shared by every row, today marked, months named under the rows.
 *   The contract date is a 1.5 `ink-muted` tick; the likely finish an ink dot; the day a project's key
 *   date's milestone was done a diamond; the stretch between them red past the contract date and a thin
 *   `ink-muted` line before it. On a desktop the counts of each project sit in columns beside it.
 * - Phone: no shared axis. One block per project with its words and a short 8-thick bar from its
 *   contract date to its finish, on one scale of days for every block.
 *
 * Every row opens the project in the portfolio, named by its own words: what is read is what is seen. The
 * drawing under the words repeats them and is hidden from screen readers.
 */
import { View } from 'react-native';
import Svg, { Circle, Line, Polygon, Rect } from 'react-native-svg';
import { datedCommitments } from '@almodeer/domain';
import { columnCount, finishRowWords, formatDate, intlTag, projectStatusWord } from '@almodeer/i18n';
import { isoOfDay, layoutFinishBars, layoutFinishRows, MARK, STROKE, type Dir, type Drawing } from '@almodeer/charts';
import { projectIdentity, space } from '@almodeer/tokens';
import { rowFinish, statusTone } from '../status/words';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Divider, Dot, Icon, Press, Status, Text } from '../ui';
import { CaretRightIcon } from '../ui/icons';
import { Anchored, Frame, LTR, ltrStyle, useLabelWidth } from '../visuals/Frame';
import type { PortfolioRow } from './data';

/** The desktop's three columns beside each row: open commitments late by their dates, risks needing attention, open decisions. */
const COLUMN = 104;
const TRACK = 20;
const DOT = 5;

/** A diamond centred on x, as a milestone is drawn: a square turned 45 degrees. */
function diamond(x: number, y: number, size = MARK.diamond): string {
  const r = size / 2;
  return `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`;
}

/** The row as its bar is drawn: delivered and waiting for its party (E168), on the day it was delivered, as its words say; with no manager, no finish. */
const asDrawn = (r: PortfolioRow) => (r.needsManager ? { ...r, likely: null, doneOn: null } : r.deliveredOn && !r.doneOn ? { ...r, likely: r.deliveredOn } : r);

/** The row's words: its finish, its contract date and, past it, "After its contract date" in red. */
function Words({ row }: { row: PortfolioRow }) {
  const t = useTheme();
  const p = t.m.portfolio.finish;
  if (row.needsManager) {
    return (
      <Text variant="caption" tone="muted">
        {p.waits}
      </Text>
    );
  }
  const w = finishRowWords(t.locale, row);
  const nb = (s: string) => s.replace(/ /g, '\u00a0');
  const finish = (
    <Text variant="caption" tone="muted" tabular>
      {nb(w.finish.replace(/\.$/, ''))}
      {' · '}
      {nb(w.contract)}
      {w.after ? (
        <Text variant="caption" tone="danger" weight="600">
          {` · ${nb(w.after)}`}
        </Text>
      ) : null}
    </Text>
  );
  if (!row.figuresFailed) return finish;
  // Its figures could not be worked out this time: said in words, the rest of the row as it stands.
  return (
    <View style={{ gap: 2 }}>
      {finish}
      <Text variant="caption" tone="muted" testID={`portfolio-failed-${row.code}`}>
        {p.failed}
      </Text>
    </View>
  );
}

/** The project's name with its identity dot, its status word with its stone, and the chevron that says the row opens. */
function Heading({ row }: { row: PortfolioRow }) {
  const t = useTheme();
  const { shown } = rowFinish(row);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space[2], rowGap: 2 }}>
        <Dot color={projectIdentity(row.identity)} size={8} />
        <Text variant="footnote" weight="600" autoDirection style={{ flexShrink: 1 }}>
          {row.name}
        </Text>
        {shown ? (
          <Status tone={statusTone(shown)} label={projectStatusWord(t.locale, shown)} />
        ) : (
          <Text variant="caption" tone="muted">
            {t.m.portfolio.finish.noStatus}
          </Text>
        )}
      </View>
      <Icon icon={CaretRightIcon} size={14} weight="bold" directional color={t.c.inkMuted} />
    </View>
  );
}

function Wide({ rows, today, width, drawing, dir, onOpen }: { rows: readonly PortfolioRow[]; today: string; width: number; drawing: Drawing; dir: Dir; onOpen: (id: string) => void }) {
  const t = useTheme();
  const labelWidth = useLabelWidth();
  const p = t.m.portfolio;
  const columns = drawing === 'desktop';
  const trackWidth = columns ? width - COLUMN * 3 : width;
  const yearOf = new Intl.NumberFormat(intlTag(t.locale), { useGrouping: false });
  const monthName = (day: number, withYear: boolean) => {
    const iso = isoOfDay(day);
    const name = formatDate(t.locale, iso, 'month');
    return withYear ? `${name} ${yearOf.format(Number(iso.slice(0, 4)))}` : name;
  };
  const layout = layoutFinishRows({ rows: rows.map(asDrawn), today, width: trackWidth, dir, monthWidth: (day, y) => labelWidth(monthName(day, y), 'caption') });
  const cap = t.text('caption').lineHeight;
  const months = layout.ticks.flatMap((tick) => (tick.label ? [{ day: tick.day, name: monthName(tick.day, !!tick.year), ...tick.label }] : []));
  const todayWidth = labelWidth(p.finish.today, 'caption');
  const todayBox = { x: Math.min(Math.max(0, layout.today - todayWidth / 2), trackWidth - todayWidth), width: todayWidth };
  const counts = (r: PortfolioRow) => (r.counts ? [datedCommitments(r.counts).late, r.counts.risksNeedAttention, r.counts.decisionsOpen] : null);
  return (
    <View style={{ gap: space[1] }}>
      {/* Today, named above the rows; on a desktop, the columns' headings beside it. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <View {...LTR} style={[ltrStyle, { width: trackWidth, height: cap + MARK.labelGap }]}>
          <Anchored box={todayBox} top={0} width={trackWidth} dir="ltr">
            <Text variant="caption" tone="link">
              {p.finish.today}
            </Text>
          </Anchored>
        </View>
        {columns
          ? [p.columns.late, p.columns.attention, p.columns.decisions].map((h) => (
              <Text key={h} variant="caption" weight="600" tone="muted" style={{ width: COLUMN, textAlign: 'center', paddingHorizontal: space[1] }}>
                {h}
              </Text>
            ))
          : null}
      </View>
      <View role="list" aria-label={p.finish.name}>
        {rows.map((row, i) => {
          const placed = layout.rows[i]!;
          const red = placed.state === 'after';
          const mid = TRACK / 2;
          const c = counts(row);
          const heads = [p.columns.late, p.columns.attention, p.columns.decisions];
          return (
            <View key={row.id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center' }}>
              {/* The row is named by what it shows, its words and dates, so what is read is what is seen. */}
              <Press
                role="link"
                onPress={() => onOpen(row.id)}
                ring="inner"
                testID="finish-row"
                style={({ hovered, pressed }) => ({
                  width: trackWidth,
                  minHeight: t.touch ? MARK.rowTouch : MARK.rowPointer,
                  paddingVertical: space[2],
                  borderRadius: 8,
                  gap: 2,
                  backgroundColor: hovered || pressed ? t.c.fill : 'transparent',
                })}
              >
                <View style={{ paddingHorizontal: space[1], gap: 2 }}>
                  <Heading row={row} />
                  <Words row={row} />
                </View>
                <View {...LTR} aria-hidden style={[ltrStyle, { width: trackWidth, height: TRACK }]}>
                  <Svg width={trackWidth} height={TRACK}>
                    {layout.ticks.map((tick) => (
                      <Line key={tick.day} x1={tick.x} x2={tick.x} y1={0} y2={TRACK} stroke={t.c.line} strokeWidth={STROKE.grid} />
                    ))}
                    <Line x1={layout.today} x2={layout.today} y1={0} y2={TRACK} stroke={t.c.link} strokeWidth={STROKE.today} />
                    {placed.stretch ? (
                      placed.stretch.after ? (
                        <Rect x={placed.stretch.x} y={mid - 3} width={Math.max(1, placed.stretch.width)} height={6} rx={1} fill={t.c.red} />
                      ) : (
                        <Line x1={placed.stretch.x} x2={placed.stretch.x + placed.stretch.width} y1={mid} y2={mid} stroke={t.c.inkMuted} strokeWidth={STROKE.baseline} />
                      )
                    ) : null}
                    {placed.contract !== null ? <Line x1={placed.contract} x2={placed.contract} y1={mid - 7} y2={mid + 7} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
                    {placed.mark?.kind === 'likely' ? <Circle cx={placed.mark.x} cy={mid} r={DOT} fill={red ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1.5} /> : null}
                    {placed.mark?.kind === 'done' ? <Polygon points={diamond(placed.mark.x, mid)} fill={red ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1} /> : null}
                  </Svg>
                </View>
              </Press>
              {/* On a desktop the columns beside it, each named with its heading for a screen reader. */}
              {columns
                ? [0, 1, 2].map((k) => (
                    <View key={k} role="group" aria-label={`${heads[k]}: ${c ? columnCount(t.locale, c[k]) : p.columns.unknown}`} style={{ width: COLUMN, alignItems: 'center' }} testID="finish-count">
                      <Text variant={c && !c[k] ? 'footnote' : 'body'} weight={c && !c[k] ? '500' : '600'} tabular aria-hidden tone={c?.[k] ? 'primary' : 'muted'} style={{ textAlign: 'center' }}>
                        {c ? columnCount(t.locale, c[k]) : '–'}
                      </Text>
                    </View>
                  ))
                : null}
            </View>
          );
        })}
      </View>
      {/* The months, under the rows. */}
      <View {...LTR} style={[ltrStyle, { width: trackWidth, height: cap + MARK.labelGap }]}>
        {months.map((m) => (
          <Anchored key={m.day} box={m} top={0} width={trackWidth} dir={dir}>
            <Text variant="caption" tone="muted">
              {m.name}
            </Text>
          </Anchored>
        ))}
      </View>
    </View>
  );
}

/** The phone: one block per project, its words and a short bar from its contract date to its finish. */
function Cards({ rows, width, dir, onOpen }: { rows: readonly PortfolioRow[]; width: number; dir: Dir; onOpen: (id: string) => void }) {
  const t = useTheme();
  const inner = width;
  const bars = layoutFinishBars({ rows: rows.map(asDrawn), width: inner, dir });
  const thickness = 8;
  const height = MARK.diamond + 4;
  const mid = height / 2;
  return (
    <View role="list" aria-label={t.m.portfolio.finish.name}>
      {rows.map((row, i) => {
        const b = bars[i]!;
        const red = b.state === 'after';
        return (
          <View key={row.id} role="listitem">
            {i > 0 ? <Divider /> : null}
            <Press
              role="link"
              onPress={() => onOpen(row.id)}
              ring="inner"
              testID="finish-row"
              style={({ pressed }) => ({ borderRadius: 8, paddingVertical: space[3], gap: space[2], backgroundColor: pressed ? t.c.fill : 'transparent' })}
            >
              <Heading row={row} />
              <Words row={row} />
              <View {...LTR} aria-hidden style={[ltrStyle, { width: inner, height }]}>
                <Svg width={inner} height={height}>
                  {b.bar ? <Rect x={b.bar.x} y={mid - thickness / 2} width={Math.max(1, b.bar.width)} height={thickness} rx={thickness / 2} fill={b.bar.after ? t.c.red : t.c.inkMuted} /> : null}
                  {row.contract ? <Line x1={b.contract} x2={b.contract} y1={1} y2={height - 1} stroke={t.c.inkMuted} strokeWidth={STROKE.reference} /> : null}
                  {b.mark?.kind === 'likely' ? <Circle cx={b.mark.x} cy={mid} r={DOT} fill={red ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1.5} /> : null}
                  {b.mark?.kind === 'done' ? <Polygon points={diamond(b.mark.x, mid)} fill={red ? t.c.red : t.c.ink} stroke={t.c.card} strokeWidth={1} /> : null}
                </Svg>
              </View>
            </Press>
          </View>
        );
      })}
    </View>
  );
}

/**
 * The visual in its card, titled with its answer: "2 of 3 projects are likely to finish, or finished,
 * after their contract date." `summary` is the page's sentence, which its accessible name carries too.
 */
export function FinishRows({ rows, today, title, onOpen }: { rows: readonly PortfolioRow[]; today: string; title: string; onOpen: (id: string) => void }) {
  const t = useTheme();
  return (
    <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID="finish-rows">
        <Text variant="headline" level={2} testID="finish-title">
          {title}
        </Text>
        <Frame name={`${t.m.portfolio.finish.name}. ${title}`} group>
          {(f) =>
            f.drawing === 'phone' ? (
              <Cards rows={rows} width={f.width} dir={f.dir} onOpen={onOpen} />
            ) : (
              <Wide rows={rows} today={today} width={f.width} drawing={f.drawing} dir={f.dir} onOpen={onOpen} />
            )
          }
        </Frame>
      </View>
    </Card>
  );
}
