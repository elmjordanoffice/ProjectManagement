import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, estimateTextWidth, isoOfDay, layWaiting, type WaitingData } from '@almodeer/charts';
import { formatDate, interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import { Drawing, Shapes } from '../../drawings';
import { Target, useLook, usePage, Words, type Day } from '../../kit';
import { heardAs } from '../../kit/Heard';
import { web } from '../../ui/web';
import { Say } from './Say';
import { landsLate, standing, type Bit, type Piece } from './view';

export interface WaitBarsProps {
  w: CommitmentPageWords;
  label: string;
  today: Day;
  /** The day the contract gives the project. */
  contract: Day | null;
  rows: readonly Piece[];
  /** What comes from outside the rows: a line enters from the top for each. */
  from: readonly string[];
  links: readonly { from: string; to: string; ends: 'FS' | 'SS' | 'FF' | 'SF' }[];
  onOpen: (id: string) => void;
}

interface Drawn extends WaitBarsProps {
  /** The same rows as a list, for where the days have too little room for what is said beside their bars, as in large letters. */
  list: ReactNode;
}

/** What waits behind a late piece, a row for each on one line of days, with an elbow from each to what can't start without it. */
export function WaitBars({ w, label, today, contract, rows, from, links, onOpen, list }: Drawn) {
  const { c, layout, locale, scale } = useLook();
  const page = usePage();
  const tablet = layout === 'tablet';
  const [head, row, pane] = [48 * scale, (tablet ? 48 : 36) * scale, (tablet ? 262 : 340) * Math.min(scale, 1.4)];
  const told = useMemo(
    () =>
      rows.map((r) => {
        const past = landsLate(w, r);
        // Where it is planned is drawn, so a piece that keeps its date says only that.
        const state = r.state === 'open' && !r.delivered && !past ? [{ words: interpolate(w.dueLine, { due: w.due(r.due, r.otherDue) }), tone: 'mute' as const }] : standing(w, r, { brief: true });
        const who = r.owners.length ? w.names(r.owners.map((p) => p.name)) : '';
        const whole: Bit[] = who ? [...state, { words: ` · ${who}`, tone: 'mute' }] : [...state];
        const least = r.state === 'late' ? state.slice(0, 1) : past ? state.slice(-1) : state;
        // How it stands is drawn beside its bar, as far as it has room, and heard whole with its name.
        return { says: tablet ? [state, least] : [whole, state, least], heard: [r.name, state.map((bit) => bit.words).join(''), who].filter(Boolean).join('. ') };
      }),
    [rows, w, tablet],
  );
  const inside = new Set(rows.map((r) => r.id));
  const wide = (bits: readonly Bit[]) => Math.ceil(estimateTextWidth(bits.map((b) => b.words).join(''), 13.2 * scale)) + 4;
  const data = {
    today: dayNumber(today),
    contract: contract ? dayNumber(contract) : null,
    rows: rows.map((r, i) => ({
      id: r.id,
      from: dayNumber(r.start),
      to: dayNumber(r.finish),
      milestone: r.milestone,
      done: r.percent,
      late: r.state === 'late',
      due: r.owesNoDay ? [] : [r.due, r.otherDue].filter((d): d is string => !!d).map(dayNumber),
      says: told[i]!.says.map(wide),
    })),
    links: links.flatMap((l): WaitingData['links'][number][] => (!inside.has(l.to) ? [] : inside.has(l.from) ? [l] : from.includes(l.from) ? [{ ...l, from: null }] : [])),
    monthWidth: (day: number) => estimateTextWidth(formatDate(locale, isoOfDay(day), 'month'), 13 * scale),
  };
  if (layWaiting({ width: page.width - pane, head, row }, data).crowded) return list;
  const contractSaid = contract ? interpolate(w.inContract, { date: w.day(contract) }) : '';
  return (
    <View role="group" aria-label={label} style={{ flexDirection: 'row' }}>
      <View style={{ width: pane, paddingEnd: 14 }}>
        <View style={{ height: head, justifyContent: 'flex-end', paddingBottom: 4, borderBottomWidth: 1, borderColor: c.planned, marginEnd: -14 }}>
          <Words as="small" tone="mute">
            {w.list.name}
          </Words>
        </View>
        <View role="list" aria-label={label}>
          {rows.map((r, i) => {
            const heard = heardAs(told[i]!.heard);
            return (
              <View key={r.id} role="listitem" style={{ height: row, justifyContent: 'center' }}>
                <Target to={{ onPress: () => onOpen(r.id) }} aria-label={heard.label} ring="inside" style={{ height: '100%', justifyContent: 'center' }}>
                  {({ hovered }) => (
                    <>
                      {heard.words}
                      <View aria-hidden={heard.hidden}>
                        <Words as="note" weight="500" record={tablet ? 2 : 1} balance={false} tight style={hovered ? web({ textDecorationLine: 'underline', textUnderlineOffset: '4px' }) : undefined}>
                          {r.name}
                        </Words>
                      </View>
                    </>
                  )}
                </Target>
              </View>
            );
          })}
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Drawing
          said={interpolate(w.barsSaid, { label })}
          draw={({ width }) => {
            const laid = layWaiting({ width, head, row }, data);
            const small = 13 * scale;
            const todayWide = estimateTextWidth(w.today, small);
            const contractWide = estimateTextWidth(contractSaid, small) + 8;
            const held = (x: number, wide: number) => (x + wide / 2 > width ? { s: width, a: 'end' as const } : x < wide / 2 ? { s: 0, a: 'start' as const } : { s: x, a: 'mid' as const });
            return {
              height: laid.height,
              under: <Shapes of={laid.under} />,
              over: <Shapes of={laid.over} />,
              labels: [
                ...laid.months.map(({ day, s, w: wide }) => ({
                  key: `month:${day}`,
                  s,
                  y: head - 21 * scale,
                  w: wide + 24,
                  bare: true,
                  silent: true,
                  words: (
                    <Words as="small" tone="mute" piece>
                      {formatDate(locale, isoOfDay(day), 'month')}
                    </Words>
                  ),
                })),
                {
                  key: 'today',
                  ...held(laid.todayAt, todayWide),
                  y: 3 * scale,
                  w: todayWide + 24,
                  silent: true,
                  words: (
                    <Words as="small" weight="600" tone="today" piece>
                      {w.today}
                    </Words>
                  ),
                },
                ...(laid.contractAt === null || Math.abs(laid.contractAt - laid.todayAt) < (todayWide + contractWide) / 2 + 8
                  ? []
                  : [{ key: 'contract', ...held(laid.contractAt, contractWide), y: 3 * scale, w: contractWide + 24, silent: true, words: <Words as="small" weight="600" piece>{contractSaid}</Words> }]),
                ...laid.rows.flatMap(({ id, y, words }, i) =>
                  words
                    ? [
                        {
                          key: `say:${id}:${words.say}`,
                          s: words.s,
                          y,
                          w: words.w + 24,
                          a: words.a,
                          mid: true,
                          silent: true,
                          words: (
                            <Words as="small" piece>
                              <Say of={told[i]!.says[words.say]!} />
                            </Words>
                          ),
                        },
                      ]
                    : [],
                ),
              ],
            };
          }}
        />
      </View>
    </View>
  );
}
